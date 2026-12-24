import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  ArenaTickPayload,
  BestOfOption,
  BulletSnapshot,
  ClientMessage,
  GunId,
  HitEvent,
  PlayerSlot,
  RoomPhase,
  RoomSnapshot,
  RoundRecord,
  ServerMessage,
} from './shared/types.ts';
import {
  ARENA_H,
  ARENA_PAD_BOTTOM,
  ARENA_PAD_TOP,
  ARENA_PAD_X,
  ARENA_W,
  GUN_HIT_RADIUS,
  MAX_PLAYER_HP,
  ROUND_OVER_DURATION_MS,
  getGunDef,
} from './shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface PlayerState {
  slot: PlayerSlot;
  sessionId: string;
  name: string;
  gunId: GunId;
  ws: WebSocket | null;
  connected: boolean;
  ready: boolean;
  score: number;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadUntil: number;
  lastFirePerf: number;
  x: number;
  y: number;
  angle: number;
  eliminations: number;
  shotsFired: number;
  shotsHit: number;
  firstShotMs: number | null;
  fastestShotMs: number | null;
  lastShotMs: number | null;
}

interface BulletState extends BulletSnapshot {
  damage: number;
}

interface RoomState {
  code: string;
  phase: RoomPhase;
  bestOf: BestOfOption;
  roundNumber: number;
  roundId: number;
  hostSlot: PlayerSlot;
  players: [PlayerState | null, PlayerState | null];
  roundWinnerSlot: PlayerSlot | null;
  roundDurationMs: number;
  matchWinnerSlot: PlayerSlot | null;
  history: RoundRecord[];
  countdownLeft: number;
  duelStartedPerf: number | null;
  bullets: BulletState[];
  pendingHits: HitEvent[];
  nextBulletId: number;
  nextHitId: number;
  pausedForDisconnect: boolean;
  notice: string | null;
  timers: ReturnType<typeof setTimeout>[];
  loopTimer: ReturnType<typeof setInterval> | null;
  lastTickPerf: number;
  createdAt: number;
  lastActivityAt: number;
}

interface ClientConn {
  ws: WebSocket;
  sessionId: string;
  roomCode: string | null;
  slot: PlayerSlot | null;
}

const rooms = new Map<string, RoomState>();
const clients = new Map<WebSocket, ClientConn>();
const sessionToRoom = new Map<string, { code: string; slot: PlayerSlot }>();

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 18);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeGun(raw: unknown): GunId {
  if (raw === 'revolver' || raw === 'flintlock' || raw === 'magnum') return raw;
  return 'revolver';
}

function normalizeBestOf(raw: unknown): BestOfOption {
  if (raw === 3 || raw === 5 || raw === 7) return raw;
  return 5;
}

function getTargetWins(bestOf: BestOfOption): number {
  return Math.ceil(bestOf / 2);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 250; attempt++) {
    const code = String(crypto.randomInt(0, 10000)).padStart(4, '0');
    if (!rooms.has(code)) return code;
  }
  for (let i = 1000; i < 10000; i++) {
    const code = String(i);
    if (!rooms.has(code)) return code;
  }
  throw new Error('No available room codes');
}

function createPlayerState(
  slot: PlayerSlot,
  sessionId: string,
  name: string,
  gunId: GunId,
  ws: WebSocket
): PlayerState {
  const gun = getGunDef(gunId);
  return {
    slot,
    sessionId,
    name: sanitizeName(name, slot === 0 ? 'Player 1' : 'Player 2'),
    gunId,
    ws,
    connected: true,
    ready: false,
    score: 0,
    hp: MAX_PLAYER_HP,
    maxHp: MAX_PLAYER_HP,
    ammo: gun.maxAmmo,
    maxAmmo: gun.maxAmmo,
    reloading: false,
    reloadUntil: 0,
    lastFirePerf: 0,
    x: slot === 0 ? 190 : ARENA_W - 190,
    y: ARENA_H / 2 + 20,
    angle: slot === 0 ? 0 : Math.PI,
    eliminations: 0,
    shotsFired: 0,
    shotsHit: 0,
    firstShotMs: null,
    fastestShotMs: null,
    lastShotMs: null,
  };
}

function toRoomSnapshot(room: RoomState): RoomSnapshot {
  const mapPlayer = (p: PlayerState | null) =>
    p
      ? {
          slot: p.slot,
          name: p.name,
          gunId: p.gunId,
          connected: p.connected,
          ready: p.ready,
          score: p.score,
          hp: p.hp,
          maxHp: p.maxHp,
          ammo: p.ammo,
          maxAmmo: p.maxAmmo,
          reloading: p.reloading,
          x: Math.round(p.x),
          y: Math.round(p.y),
          angle: Number(p.angle.toFixed(3)),
          eliminations: p.eliminations,
          shotsFired: p.shotsFired,
          shotsHit: p.shotsHit,
          firstShotMs: p.firstShotMs,
          fastestShotMs: p.fastestShotMs,
          lastShotMs: p.lastShotMs,
        }
      : null;

  return {
    code: room.code,
    phase: room.phase,
    bestOf: room.bestOf,
    targetWins: getTargetWins(room.bestOf),
    roundNumber: room.roundNumber,
    hostSlot: room.hostSlot,
    players: [mapPlayer(room.players[0]), mapPlayer(room.players[1])],
    roundWinnerSlot: room.roundWinnerSlot,
    roundDurationMs: room.roundDurationMs,
    matchWinnerSlot: room.matchWinnerSlot,
    history: room.history,
    countdownLeft: room.countdownLeft,
    roundId: room.roundId,
    pausedForDisconnect: room.pausedForDisconnect,
    notice: room.notice,
  };
}

function sendJson(ws: WebSocket | null, payload: ServerMessage) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore closed socket errors
  }
}

function broadcastRoom(room: RoomState, payload?: ServerMessage) {
  const msg = payload ?? { type: 'room_update', room: toRoomSnapshot(room) };
  for (const player of room.players) {
    if (player && player.ws) {
      sendJson(player.ws, msg);
    }
  }
}

function clearRoomTimers(room: RoomState) {
  for (const t of room.timers) clearTimeout(t);
  room.timers = [];
  if (room.loopTimer) {
    clearInterval(room.loopTimer);
    room.loopTimer = null;
  }
}

function resetPlayerForRound(p: PlayerState | null) {
  if (!p) return;
  const gun = getGunDef(p.gunId);
  p.hp = p.maxHp;
  p.ammo = gun.maxAmmo;
  p.maxAmmo = gun.maxAmmo;
  p.reloading = false;
  p.reloadUntil = 0;
  p.lastFirePerf = 0;
  p.x = p.slot === 0 ? 190 : ARENA_W - 190;
  p.y = ARENA_H / 2 + 20;
  p.angle = p.slot === 0 ? 0 : Math.PI;
  p.firstShotMs = null;
  p.lastShotMs = null;
}

function resetMatchStats(room: RoomState) {
  room.roundNumber = 0;
  room.roundWinnerSlot = null;
  room.roundDurationMs = 0;
  room.matchWinnerSlot = null;
  room.history = [];
  room.bullets = [];
  room.pendingHits = [];
  room.notice = null;
  for (const p of room.players) {
    if (!p) continue;
    p.score = 0;
    p.eliminations = 0;
    p.shotsFired = 0;
    p.shotsHit = 0;
    p.fastestShotMs = null;
    resetPlayerForRound(p);
  }
}

function startReload(player: PlayerState, nowPerf: number) {
  if (player.reloading || player.ammo >= player.maxAmmo) return;
  const gun = getGunDef(player.gunId);
  player.reloading = true;
  player.reloadUntil = nowPerf + gun.reloadMs;
}

function finalizeRound(room: RoomState, winnerSlot: PlayerSlot | null) {
  if (room.phase !== 'DUEL') return;
  clearRoomTimers(room);

  const p0 = room.players[0];
  const p1 = room.players[1];
  if (!p0 || !p1) return;

  const durationMs =
    room.duelStartedPerf !== null ? Math.round(performance.now() - room.duelStartedPerf) : 0;

  if (winnerSlot === 0) {
    p0.score += 1;
    p0.eliminations += 1;
  } else if (winnerSlot === 1) {
    p1.score += 1;
    p1.eliminations += 1;
  }

  room.history.push({
    roundNumber: room.roundNumber,
    winnerSlot,
    durationMs,
    p0HpLeft: Math.max(0, Math.round(p0.hp)),
    p1HpLeft: Math.max(0, Math.round(p1.hp)),
    p0FirstShotMs: p0.firstShotMs,
    p1FirstShotMs: p1.firstShotMs,
  });

  room.roundWinnerSlot = winnerSlot;
  room.roundDurationMs = durationMs;
  room.bullets = [];
  room.pendingHits = [];
  room.lastActivityAt = Date.now();

  const targetWins = getTargetWins(room.bestOf);
  const matchWinner = p0.score >= targetWins ? 0 : p1.score >= targetWins ? 1 : null;

  room.phase = 'ROUND_OVER';
  broadcastRoom(room);

  const expectedRoundId = room.roundId;
  if (matchWinner !== null) {
    const tEnd = setTimeout(() => {
      if (room.roundId !== expectedRoundId) return;
      room.phase = 'MATCH_OVER';
      room.matchWinnerSlot = matchWinner;
      p0.ready = false;
      p1.ready = false;
      broadcastRoom(room);
    }, 2000);
    room.timers.push(tEnd);
  } else {
    const tNext = setTimeout(() => {
      if (room.roundId !== expectedRoundId || room.phase !== 'ROUND_OVER') return;
      startNextRound(room);
    }, ROUND_OVER_DURATION_MS);
    room.timers.push(tNext);
  }
}

function stepDuelLoop(room: RoomState) {
  if (room.phase !== 'DUEL') return;
  const p0 = room.players[0];
  const p1 = room.players[1];
  if (!p0 || !p1) return;

  const nowPerf = performance.now();
  const dt = Math.min(0.05, Math.max(0.005, (nowPerf - room.lastTickPerf) / 1000));
  room.lastTickPerf = nowPerf;

  // Complete reloads
  for (const p of [p0, p1]) {
    if (p.reloading && nowPerf >= p.reloadUntil) {
      p.reloading = false;
      p.ammo = p.maxAmmo;
    }
  }

  // Advance bullets & check elimination hits
  const surviving: BulletState[] = [];
  let winnerSlot: PlayerSlot | null = null;

  for (const b of room.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x < -30 || b.x > ARENA_W + 30 || b.y < -30 || b.y > ARENA_H + 30) {
      continue;
    }

    const target = b.owner === 0 ? p1 : p0;
    const dx = b.x - target.x;
    const dy = b.y - target.y;
    if (dx * dx + dy * dy <= GUN_HIT_RADIUS * GUN_HIT_RADIUS) {
      const shooter = b.owner === 0 ? p0 : p1;
      shooter.shotsHit += 1;
      target.hp = Math.max(0, target.hp - b.damage);

      // Subtle knockback impulse
      const len = Math.hypot(b.vx, b.vy) || 1;
      target.x = clamp(target.x + (b.vx / len) * 16, ARENA_PAD_X, ARENA_W - ARENA_PAD_X);
      target.y = clamp(target.y + (b.vy / len) * 10, ARENA_PAD_TOP, ARENA_H - ARENA_PAD_BOTTOM);

      room.pendingHits.push({
        id: room.nextHitId++,
        targetSlot: target.slot,
        x: Math.round(b.x),
        y: Math.round(b.y),
        damage: b.damage,
      });

      if (target.hp <= 0 && winnerSlot === null) {
        winnerSlot = b.owner;
      }
      continue;
    }

    surviving.push(b);
  }

  room.bullets = surviving;

  const elapsedMs =
    room.duelStartedPerf !== null ? Math.max(0, Math.round(nowPerf - room.duelStartedPerf)) : 0;

  const packPlayer = (p: PlayerState) => ({
    slot: p.slot,
    x: Math.round(p.x),
    y: Math.round(p.y),
    angle: Number(p.angle.toFixed(3)),
    hp: Math.round(p.hp),
    maxHp: p.maxHp,
    ammo: p.ammo,
    maxAmmo: p.maxAmmo,
    reloading: p.reloading,
    gunId: p.gunId,
    firstShotMs: p.firstShotMs,
    lastShotMs: p.lastShotMs,
  });

  const payload: ArenaTickPayload = {
    roundId: room.roundId,
    elapsedMs,
    players: [packPlayer(p0), packPlayer(p1)],
    bullets: room.bullets.map((b) => ({
      id: b.id,
      owner: b.owner,
      gunId: b.gunId,
      x: Math.round(b.x),
      y: Math.round(b.y),
      vx: Math.round(b.vx),
      vy: Math.round(b.vy),
    })),
    hits: room.pendingHits,
  };
  room.pendingHits = [];

  broadcastRoom(room, { type: 'arena_tick', data: payload });

  if (winnerSlot !== null) {
    finalizeRound(room, winnerSlot);
  }
}

function startNextRound(room: RoomState) {
  const p0 = room.players[0];
  const p1 = room.players[1];
  if (!p0 || !p1 || !p0.connected || !p1.connected) {
    room.phase = 'LOBBY';
    broadcastRoom(room);
    return;
  }

  clearRoomTimers(room);
  room.roundId += 1;
  room.roundNumber += 1;
  room.phase = 'COUNTDOWN';
  room.countdownLeft = 3;
  room.roundWinnerSlot = null;
  room.roundDurationMs = 0;
  room.bullets = [];
  room.pendingHits = [];
  room.duelStartedPerf = null;
  resetPlayerForRound(p0);
  resetPlayerForRound(p1);
  room.lastActivityAt = Date.now();
  broadcastRoom(room);

  const expectedRoundId = room.roundId;
  const t2 = setTimeout(() => {
    if (room.roundId !== expectedRoundId || room.phase !== 'COUNTDOWN') return;
    room.countdownLeft = 2;
    broadcastRoom(room);
  }, 650);
  const t1 = setTimeout(() => {
    if (room.roundId !== expectedRoundId || room.phase !== 'COUNTDOWN') return;
    room.countdownLeft = 1;
    broadcastRoom(room);
  }, 1300);
  const tGo = setTimeout(() => {
    if (room.roundId !== expectedRoundId || room.phase !== 'COUNTDOWN') return;
    room.countdownLeft = 0;
    room.phase = 'DUEL';
    room.duelStartedPerf = performance.now();
    room.lastTickPerf = room.duelStartedPerf;
    broadcastRoom(room);
    room.loopTimer = setInterval(() => stepDuelLoop(room), 25); // 40 Hz authoritative combat loop
  }, 1950);

  room.timers.push(t2, t1, tGo);
}

function handleFire(room: RoomState, player: PlayerState, msgRoundId: number, angle: number) {
  if (room.phase !== 'DUEL' || msgRoundId !== room.roundId) return;
  if (player.hp <= 0) return;

  const nowPerf = performance.now();
  const gun = getGunDef(player.gunId);

  if (player.reloading) return;
  if (player.ammo <= 0) {
    startReload(player, nowPerf);
    return;
  }
  if (nowPerf - player.lastFirePerf < gun.cooldownMs * 0.85) return;

  const safeAngle = Number.isFinite(angle) ? angle : player.angle;
  player.angle = safeAngle;
  player.lastFirePerf = nowPerf;
  player.ammo -= 1;
  player.shotsFired += 1;

  const elapsedMs =
    room.duelStartedPerf !== null ? Math.max(1, Math.round(nowPerf - room.duelStartedPerf)) : null;
  if (elapsedMs !== null) {
    player.lastShotMs = elapsedMs;
    if (player.firstShotMs === null) {
      player.firstShotMs = elapsedMs;
    }
    if (player.fastestShotMs === null || elapsedMs < player.fastestShotMs) {
      player.fastestShotMs = elapsedMs;
    }
  }

  // Spawn projectile at muzzle tip
  const muzzleDist = 42;
  const bx = player.x + Math.cos(safeAngle) * muzzleDist;
  const by = player.y + Math.sin(safeAngle) * muzzleDist;
  room.bullets.push({
    id: room.nextBulletId++,
    owner: player.slot,
    gunId: player.gunId,
    x: bx,
    y: by,
    vx: Math.cos(safeAngle) * gun.bulletSpeed,
    vy: Math.sin(safeAngle) * gun.bulletSpeed,
    damage: gun.damage,
  });

  if (player.ammo === 0) {
    startReload(player, nowPerf);
  }

  room.lastActivityAt = Date.now();

  broadcastRoom(room, {
    type: 'shot_fired',
    slot: player.slot,
    gunId: player.gunId,
    shotTimeMs: elapsedMs,
    x: Math.round(bx),
    y: Math.round(by),
    angle: Number(safeAngle.toFixed(3)),
    roundId: room.roundId,
  });
}

function detachPlayerFromRoom(conn: ClientConn, explicitLeave: boolean) {
  const { roomCode, slot } = conn;
  if (!roomCode || slot === null) return;

  const room = rooms.get(roomCode);
  conn.roomCode = null;
  conn.slot = null;

  if (!room) return;
  const player = room.players[slot];
  if (!player) return;

  if (player.ws === conn.ws) player.ws = null;

  if (explicitLeave) {
    sessionToRoom.delete(player.sessionId);
    clearRoomTimers(room);
    room.players[slot] = null;

    const remainingSlot: PlayerSlot = slot === 0 ? 1 : 0;
    const remaining = room.players[remainingSlot];
    if (!remaining) {
      rooms.delete(room.code);
      return;
    }

    room.hostSlot = remainingSlot;
    room.phase = 'LOBBY';
    room.pausedForDisconnect = false;
    room.notice = `${player.name} left the room.`;
    remaining.ready = false;
    resetMatchStats(room);
    broadcastRoom(room);
    return;
  }

  player.connected = false;
  player.ready = false;
  const other = room.players[slot === 0 ? 1 : 0];
  if (!other || !other.connected) {
    const cleanupTimer = setTimeout(() => {
      const latest = rooms.get(room.code);
      if (!latest) return;
      if (!latest.players.some((p) => p && p.connected)) {
        clearRoomTimers(latest);
        for (const p of latest.players) {
          if (p) sessionToRoom.delete(p.sessionId);
        }
        rooms.delete(latest.code);
      }
    }, 60_000);
    room.timers.push(cleanupTimer);
    return;
  }

  if (room.phase === 'COUNTDOWN' || room.phase === 'DUEL' || room.phase === 'ROUND_OVER') {
    clearRoomTimers(room);
    room.phase = 'LOBBY';
    room.pausedForDisconnect = true;
    room.notice = `${player.name} disconnected. Waiting for reconnection...`;
    other.ready = false;
  } else {
    room.notice = `${player.name} disconnected.`;
  }
  broadcastRoom(room);
}

setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const anyConnected = room.players.some((p) => p && p.connected);
    const maxIdle = anyConnected ? 45 * 60_000 : 2 * 60_000;
    if (now - room.lastActivityAt > maxIdle) {
      clearRoomTimers(room);
      for (const p of room.players) {
        if (p) sessionToRoom.delete(p.sessionId);
      }
      rooms.delete(code);
    }
  }
}, 60_000);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/room/:code', (req, res) => {
    const code = String(req.params.code || '').replace(/\D/g, '').slice(0, 4);
    if (code.length !== 4) {
      res.status(400).json({ exists: false, message: 'Room code must be 4 digits.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.json({ exists: false, message: 'Room not found.' });
      return;
    }
    const openSlots = room.players.filter((p) => !p || !p.connected).length;
    res.json({ exists: true, full: openSlots === 0, phase: room.phase });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const conn: ClientConn = {
      ws,
      sessionId: crypto.randomUUID(),
      roomCode: null,
      slot: null,
    };
    clients.set(ws, conn);
    sendJson(ws, { type: 'connected', sessionId: conn.sessionId });

    ws.on('message', (rawData) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(rawData)) as ClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'create_room': {
          detachPlayerFromRoom(conn, true);
          const sessionId =
            typeof msg.sessionId === 'string' && msg.sessionId.length >= 6 ? msg.sessionId : conn.sessionId;
          conn.sessionId = sessionId;

          let code: string;
          try {
            code = generateRoomCode();
          } catch {
            sendJson(ws, { type: 'error', message: 'All rooms are currently full.' });
            return;
          }

          const bestOf = normalizeBestOf(msg.bestOf);
          const p0 = createPlayerState(0, sessionId, msg.name, sanitizeGun(msg.gunId), ws);
          const room: RoomState = {
            code,
            phase: 'LOBBY',
            bestOf,
            roundNumber: 0,
            roundId: 0,
            hostSlot: 0,
            players: [p0, null],
            roundWinnerSlot: null,
            roundDurationMs: 0,
            matchWinnerSlot: null,
            history: [],
            countdownLeft: 0,
            duelStartedPerf: null,
            bullets: [],
            pendingHits: [],
            nextBulletId: 1,
            nextHitId: 1,
            pausedForDisconnect: false,
            notice: null,
            timers: [],
            loopTimer: null,
            lastTickPerf: performance.now(),
            createdAt: Date.now(),
            lastActivityAt: Date.now(),
          };

          rooms.set(code, room);
          conn.roomCode = code;
          conn.slot = 0;
          sessionToRoom.set(sessionId, { code, slot: 0 });
          sendJson(ws, { type: 'room_joined', slot: 0, room: toRoomSnapshot(room) });
          break;
        }

        case 'join_room': {
          const code = String(msg.code || '').replace(/\D/g, '');
          if (code.length !== 4) {
            sendJson(ws, { type: 'error', message: 'Enter a valid 4-digit room code.', code: 'INVALID_CODE' });
            return;
          }
          const room = rooms.get(code);
          if (!room) {
            sendJson(ws, { type: 'error', message: `Room ${code} was not found.`, code: 'NOT_FOUND' });
            return;
          }

          const sessionId =
            typeof msg.sessionId === 'string' && msg.sessionId.length >= 6 ? msg.sessionId : conn.sessionId;
          conn.sessionId = sessionId;

          const existingSlot = room.players.findIndex((p) => p && p.sessionId === sessionId);
          if (existingSlot === 0 || existingSlot === 1) {
            const p = room.players[existingSlot]!;
            if (p.ws && p.ws !== ws) {
              try {
                p.ws.close();
              } catch {
                // ignore
              }
            }
            p.ws = ws;
            p.connected = true;
            p.name = sanitizeName(msg.name, p.name);
            p.gunId = sanitizeGun(msg.gunId);
            p.maxAmmo = getGunDef(p.gunId).maxAmmo;
            room.pausedForDisconnect = false;
            room.notice = `${p.name} reconnected.`;
            room.lastActivityAt = Date.now();
            conn.roomCode = code;
            conn.slot = existingSlot;
            sessionToRoom.set(sessionId, { code, slot: existingSlot });
            sendJson(ws, { type: 'room_joined', slot: existingSlot, room: toRoomSnapshot(room) });
            broadcastRoom(room);
            return;
          }

          detachPlayerFromRoom(conn, true);
          let openSlot: PlayerSlot | null = null;
          if (!room.players[0] || !room.players[0].connected) openSlot = 0;
          else if (!room.players[1] || !room.players[1].connected) openSlot = 1;

          if (openSlot === null) {
            sendJson(ws, { type: 'error', message: `Room ${code} already has two players.`, code: 'ROOM_FULL' });
            return;
          }

          const wasOccupied = room.players[openSlot] !== null;
          const player = createPlayerState(openSlot, sessionId, msg.name, sanitizeGun(msg.gunId), ws);
          room.players[openSlot] = player;
          room.pausedForDisconnect = false;
          room.lastActivityAt = Date.now();
          if (wasOccupied) {
            resetMatchStats(room);
            room.phase = 'LOBBY';
          }
          room.notice = `${player.name} joined the room.`;
          if (!room.players[openSlot === 0 ? 1 : 0]) room.hostSlot = openSlot;

          conn.roomCode = code;
          conn.slot = openSlot;
          sessionToRoom.set(sessionId, { code, slot: openSlot });
          sendJson(ws, { type: 'room_joined', slot: openSlot, room: toRoomSnapshot(room) });
          broadcastRoom(room);
          break;
        }

        case 'leave_room': {
          detachPlayerFromRoom(conn, true);
          sendJson(ws, { type: 'left_room' });
          break;
        }

        case 'set_gun': {
          if (!conn.roomCode || conn.slot === null) return;
          const room = rooms.get(conn.roomCode);
          const player = room?.players[conn.slot];
          if (!room || !player) return;
          player.gunId = sanitizeGun(msg.gunId);
          player.maxAmmo = getGunDef(player.gunId).maxAmmo;
          player.ammo = player.maxAmmo;
          room.lastActivityAt = Date.now();
          broadcastRoom(room);
          break;
        }

        case 'set_best_of': {
          if (!conn.roomCode || conn.slot === null) return;
          const room = rooms.get(conn.roomCode);
          if (!room || room.phase !== 'LOBBY' || conn.slot !== room.hostSlot) return;
          room.bestOf = normalizeBestOf(msg.bestOf);
          room.lastActivityAt = Date.now();
          broadcastRoom(room);
          break;
        }

        case 'set_ready': {
          if (!conn.roomCode || conn.slot === null) return;
          const room = rooms.get(conn.roomCode);
          const player = room?.players[conn.slot];
          if (!room || !player) return;
          if (room.phase !== 'LOBBY' && room.phase !== 'MATCH_OVER') return;

          player.ready = Boolean(msg.ready);
          room.lastActivityAt = Date.now();

          const p0 = room.players[0];
          const p1 = room.players[1];
          if (p0 && p1 && p0.connected && p1.connected && p0.ready && p1.ready) {
            resetMatchStats(room);
            startNextRound(room);
          } else {
            broadcastRoom(room);
          }
          break;
        }

        case 'input': {
          if (!conn.roomCode || conn.slot === null) return;
          const room = rooms.get(conn.roomCode);
          const player = room?.players[conn.slot];
          if (!room || !player || room.phase !== 'DUEL' || msg.roundId !== room.roundId) return;
          if (Number.isFinite(msg.x) && Number.isFinite(msg.y)) {
            // Clamp step distance softly to prevent teleport cheats while keeping responsive feel
            const dx = msg.x - player.x;
            const dy = msg.y - player.y;
            const dist = Math.hypot(dx, dy);
            const maxStep = 65;
            if (dist > maxStep) {
              player.x = clamp(player.x + (dx / dist) * maxStep, ARENA_PAD_X, ARENA_W - ARENA_PAD_X);
              player.y = clamp(player.y + (dy / dist) * maxStep, ARENA_PAD_TOP, ARENA_H - ARENA_PAD_BOTTOM);
            } else {
              player.x = clamp(msg.x, ARENA_PAD_X, ARENA_W - ARENA_PAD_X);
              player.y = clamp(msg.y, ARENA_PAD_TOP, ARENA_H - ARENA_PAD_BOTTOM);
            }
          }
          if (Number.isFinite(msg.angle)) {
            player.angle = msg.angle;
          }
          break;
        }

        case 'fire': {
          if (!conn.roomCode || conn.slot === null) return;
          const room = rooms.get(conn.roomCode);
          const player = room?.players[conn.slot];
          if (!room || !player) return;
          handleFire(room, player, msg.roundId, msg.angle);
          break;
        }

        case 'reload': {
          if (!conn.roomCode || conn.slot === null) return;
          const room = rooms.get(conn.roomCode);
          const player = room?.players[conn.slot];
          if (!room || !player || room.phase !== 'DUEL' || msg.roundId !== room.roundId) return;
          startReload(player, performance.now());
          break;
        }
      }
    });

    ws.on('close', () => {
      detachPlayerFromRoom(conn, false);
      clients.delete(ws);
    });

    ws.on('error', () => {
      detachPlayerFromRoom(conn, false);
      clients.delete(ws);
    });
  });

  if (IS_PROD && fs.existsSync(path.join(__dirname, 'dist'))) {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Pistol Duel server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
