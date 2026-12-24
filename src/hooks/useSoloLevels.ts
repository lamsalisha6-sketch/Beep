import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ArenaTickPayload,
  BulletSnapshot,
  GunId,
  HitEvent,
  PlayerSnapshot,
  PlayerSlot,
  RoomSnapshot,
  SoloLevelDef,
  SoloLevelProgress,
} from '../../shared/types.ts';
import {
  ARENA_H,
  ARENA_PAD_BOTTOM,
  ARENA_PAD_TOP,
  ARENA_PAD_X,
  ARENA_W,
  GUN_HIT_RADIUS,
  MAX_PLAYER_HP,
  ROUND_OVER_DURATION_MS,
  SOLO_LEVELS,
  getGunDef,
} from '../../shared/types.ts';

const PROGRESS_STORAGE_KEY = 'pistol_duel_solo_progress_v2';

function loadProgress(): Record<number, SoloLevelProgress> {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<number, SoloLevelProgress>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveProgress(progress: Record<number, SoloLevelProgress>) {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

interface InternalBullet extends BulletSnapshot {
  damage: number;
}

interface InternalActor {
  slot: PlayerSlot;
  name: string;
  gunId: GunId;
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadUntil: number;
  lastFirePerf: number;
  score: number;
  eliminations: number;
  shotsFired: number;
  shotsHit: number;
  firstShotMs: number | null;
  fastestShotMs: number | null;
  lastShotMs: number | null;
}

interface SoloCallbacks {
  onShotFired: (slot: PlayerSlot, gunId: GunId, x: number, y: number, angle: number, shotTimeMs: number | null) => void;
  onRoomPhaseChange: (room: RoomSnapshot, prevPhase: RoomSnapshot['phase'] | null) => void;
  onArenaTick: (data: ArenaTickPayload) => void;
}

function toSnapshotActor(a: InternalActor): PlayerSnapshot {
  return {
    slot: a.slot,
    name: a.name,
    gunId: a.gunId,
    connected: true,
    ready: true,
    score: a.score,
    hp: Math.round(a.hp),
    maxHp: a.maxHp,
    ammo: a.ammo,
    maxAmmo: a.maxAmmo,
    reloading: a.reloading,
    x: Math.round(a.x),
    y: Math.round(a.y),
    angle: Number(a.angle.toFixed(3)),
    eliminations: a.eliminations,
    shotsFired: a.shotsFired,
    shotsHit: a.shotsHit,
    firstShotMs: a.firstShotMs,
    fastestShotMs: a.fastestShotMs,
    lastShotMs: a.lastShotMs,
  };
}

export function useSoloLevels(callbacks: SoloCallbacks) {
  const [progress, setProgress] = useState<Record<number, SoloLevelProgress>>(loadProgress);
  const [activeLevel, setActiveLevel] = useState<SoloLevelDef | null>(null);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);

  const roomRef = useRef<RoomSnapshot | null>(null);
  const activeLevelRef = useRef<SoloLevelDef | null>(null);
  const actorsRef = useRef<[InternalActor, InternalActor] | null>(null);
  const bulletsRef = useRef<InternalBullet[]>([]);
  const nextBulletIdRef = useRef(1);
  const nextHitIdRef = useRef(1);
  const duelStartPerfRef = useRef<number | null>(null);
  const lastStepPerfRef = useRef(0);
  const botTargetRef = useRef<{ x: number; y: number; changeAt: number }>({
    x: ARENA_W - 190,
    y: ARENA_H / 2,
    changeAt: 0,
  });
  const botNextFirePerfRef = useRef(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const loopTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prevPhaseRef = useRef<RoomSnapshot['phase'] | null>(null);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  const unlockedMaxLevel = (() => {
    let max = 1;
    for (const lvl of SOLO_LEVELS) {
      if (progress[lvl.id]?.cleared) {
        max = Math.max(max, Math.min(SOLO_LEVELS.length, lvl.id + 1));
      }
    }
    return max;
  })();

  const clearedCount = SOLO_LEVELS.filter((lvl) => progress[lvl.id]?.cleared).length;

  const overallBestMs = (() => {
    let best: number | null = null;
    for (const entry of Object.values(progress)) {
      if (entry.bestShotMs != null) {
        best = best === null ? entry.bestShotMs : Math.min(best, entry.bestShotMs);
      }
    }
    return best;
  })();

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) clearTimeout(t);
    timersRef.current = [];
    if (loopTimerRef.current) {
      clearInterval(loopTimerRef.current);
      loopTimerRef.current = null;
    }
  }, []);

  const commitRoom = useCallback((next: RoomSnapshot | null) => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = next?.phase ?? null;
    roomRef.current = next;
    setRoom(next);
    if (next) callbacksRef.current.onRoomPhaseChange(next, prev);
  }, []);

  const updateLevelProgress = useCallback((levelId: number, cleared: boolean, fastestMs: number | null) => {
    setProgress((prev) => {
      const existing = prev[levelId];
      const nextBest =
        fastestMs === null
          ? (existing?.bestShotMs ?? null)
          : existing?.bestShotMs == null
            ? fastestMs
            : Math.min(existing.bestShotMs, fastestMs);
      const next: Record<number, SoloLevelProgress> = {
        ...prev,
        [levelId]: {
          levelId,
          cleared: Boolean(existing?.cleared || cleared),
          bestShotMs: nextBest,
        },
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const spawnShot = useCallback((actor: InternalActor, angle: number, nowPerf: number) => {
    const gun = getGunDef(actor.gunId);
    actor.angle = angle;
    actor.lastFirePerf = nowPerf;
    actor.ammo -= 1;
    actor.shotsFired += 1;

    const elapsedMs =
      duelStartPerfRef.current !== null ? Math.max(1, Math.round(nowPerf - duelStartPerfRef.current)) : null;
    if (elapsedMs !== null) {
      actor.lastShotMs = elapsedMs;
      if (actor.firstShotMs === null) actor.firstShotMs = elapsedMs;
      if (actor.fastestShotMs === null || elapsedMs < actor.fastestShotMs) {
        actor.fastestShotMs = elapsedMs;
      }
    }

    const muzzleDist = 42;
    const bx = actor.x + Math.cos(angle) * muzzleDist;
    const by = actor.y + Math.sin(angle) * muzzleDist;

    bulletsRef.current.push({
      id: nextBulletIdRef.current++,
      owner: actor.slot,
      gunId: actor.gunId,
      x: bx,
      y: by,
      vx: Math.cos(angle) * gun.bulletSpeed,
      vy: Math.sin(angle) * gun.bulletSpeed,
      damage: gun.damage,
    });

    if (actor.ammo === 0) {
      actor.reloading = true;
      actor.reloadUntil = nowPerf + gun.reloadMs;
    }

    callbacksRef.current.onShotFired(actor.slot, actor.gunId, bx, by, angle, elapsedMs);
  }, []);

  const finalizeRound = useCallback(
    (winnerSlot: PlayerSlot) => {
      const cur = roomRef.current;
      const lvl = activeLevelRef.current;
      const actors = actorsRef.current;
      if (!cur || !lvl || !actors || cur.phase !== 'DUEL') return;
      clearTimers();

      const [p0, p1] = actors;
      const durationMs =
        duelStartPerfRef.current !== null ? Math.round(performance.now() - duelStartPerfRef.current) : 0;

      if (winnerSlot === 0) {
        p0.score += 1;
        p0.eliminations += 1;
      } else {
        p1.score += 1;
        p1.eliminations += 1;
      }

      const nextHistory = [
        ...cur.history,
        {
          roundNumber: cur.roundNumber,
          winnerSlot,
          durationMs,
          p0HpLeft: Math.max(0, Math.round(p0.hp)),
          p1HpLeft: Math.max(0, Math.round(p1.hp)),
          p0FirstShotMs: p0.firstShotMs,
          p1FirstShotMs: p1.firstShotMs,
        },
      ];

      bulletsRef.current = [];
      const matchWinner: PlayerSlot | null =
        p0.score >= cur.targetWins ? 0 : p1.score >= cur.targetWins ? 1 : null;

      const nextRoom: RoomSnapshot = {
        ...cur,
        phase: 'ROUND_OVER',
        players: [toSnapshotActor(p0), toSnapshotActor(p1)],
        roundWinnerSlot: winnerSlot,
        roundDurationMs: durationMs,
        history: nextHistory,
      };
      commitRoom(nextRoom);

      if (matchWinner !== null) {
        updateLevelProgress(lvl.id, matchWinner === 0, p0.fastestShotMs);
        const tEnd = setTimeout(() => {
          const latest = roomRef.current;
          if (!latest || latest.roundId !== nextRoom.roundId) return;
          commitRoom({
            ...latest,
            phase: 'MATCH_OVER',
            matchWinnerSlot: matchWinner,
          });
        }, 1850);
        timersRef.current.push(tEnd);
      } else {
        const tNext = setTimeout(() => {
          startRound(nextRoom.roundId + 1);
        }, ROUND_OVER_DURATION_MS);
        timersRef.current.push(tNext);
      }
    },
    [clearTimers, commitRoom, updateLevelProgress]
  );

  const stepSoloLoop = useCallback(() => {
    const cur = roomRef.current;
    const lvl = activeLevelRef.current;
    const actors = actorsRef.current;
    if (!cur || !lvl || !actors || cur.phase !== 'DUEL') return;

    const nowPerf = performance.now();
    const dt = Math.min(0.05, Math.max(0.005, (nowPerf - lastStepPerfRef.current) / 1000));
    lastStepPerfRef.current = nowPerf;

    const [p0, p1] = actors;

    // Reload completion
    for (const a of [p0, p1]) {
      if (a.reloading && nowPerf >= a.reloadUntil) {
        a.reloading = false;
        a.ammo = a.maxAmmo;
      }
    }

    // ---- Smart Escalating Bot AI ----
    const bt = botTargetRef.current;
    if (nowPerf >= bt.changeAt) {
      // Choose tactical patrol point weighted toward right half early, roaming freer on higher levels
      const minX = lvl.id <= 6 ? ARENA_W * 0.56 : ARENA_W * 0.42;
      bt.x = minX + Math.random() * (ARENA_W - ARENA_PAD_X - minX);
      bt.y = ARENA_PAD_TOP + 24 + Math.random() * (ARENA_H - ARENA_PAD_TOP - ARENA_PAD_BOTTOM - 48);
      bt.changeAt = nowPerf + Math.max(480, 1500 - lvl.id * 35);
    }

    let moveX = bt.x - p1.x;
    let moveY = bt.y - p1.y;
    const distToTarget = Math.hypot(moveX, moveY) || 1;
    if (distToTarget > 10) {
      moveX /= distToTarget;
      moveY /= distToTarget;
    } else {
      moveX = 0;
      moveY = 0;
    }

    // Bullet dodging scales smoothly with level!
    if (lvl.botDodgeChance > 0) {
      for (const b of bulletsRef.current) {
        if (b.owner !== 0) continue;
        const bx = p1.x - b.x;
        const by = p1.y - b.y;
        const bLen = Math.hypot(b.vx, b.vy) || 1;
        const fwd = (bx * b.vx + by * b.vy) / bLen;
        if (fwd > 0 && fwd < 260) {
          const perp = (-b.vy * bx + b.vx * by) / bLen;
          if (Math.abs(perp) < 62) {
            const dodgeDir = perp >= 0 ? 1 : -1;
            const weight = lvl.botDodgeChance * 2.1;
            moveX += (-b.vy / bLen) * dodgeDir * weight;
            moveY += (b.vx / bLen) * dodgeDir * weight;
          }
        }
      }
    }

    const mvLen = Math.hypot(moveX, moveY);
    if (mvLen > 0.01) {
      p1.x = clamp(p1.x + (moveX / mvLen) * lvl.botMoveSpeed * dt, ARENA_PAD_X, ARENA_W - ARENA_PAD_X);
      p1.y = clamp(p1.y + (moveY / mvLen) * lvl.botMoveSpeed * dt, ARENA_PAD_TOP, ARENA_H - ARENA_PAD_BOTTOM);
    }

    // Aim directly toward player with predictive lead at higher levels
    const leadFactor = Math.max(0, (lvl.id - 10) / 30);
    const aimDx = p0.x - p1.x;
    const aimDy = p0.y - p1.y;
    p1.angle = Math.atan2(aimDy, aimDx) + (Math.random() - 0.5) * 0.02 * leadFactor;

    // Bot shooting cadence
    if (!p1.reloading && nowPerf >= botNextFirePerfRef.current) {
      const gun = getGunDef(p1.gunId);
      const spreadRad = ((Math.random() * 2 - 1) * lvl.botAimSpreadDeg * Math.PI) / 180;
      spawnShot(p1, p1.angle + spreadRad, nowPerf);
      const jitter = Math.random() * 220 - 80;
      botNextFirePerfRef.current = nowPerf + Math.max(gun.cooldownMs + 70, lvl.botFireIntervalMs + jitter);
    }

    // Advance bullets & resolve hits
    const hits: HitEvent[] = [];
    const surviving: InternalBullet[] = [];
    let winnerSlot: PlayerSlot | null = null;

    for (const b of bulletsRef.current) {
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

        const len = Math.hypot(b.vx, b.vy) || 1;
        target.x = clamp(target.x + (b.vx / len) * 16, ARENA_PAD_X, ARENA_W - ARENA_PAD_X);
        target.y = clamp(target.y + (b.vy / len) * 10, ARENA_PAD_TOP, ARENA_H - ARENA_PAD_BOTTOM);

        hits.push({
          id: nextHitIdRef.current++,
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
    bulletsRef.current = surviving;

    const elapsedMs =
      duelStartPerfRef.current !== null ? Math.max(0, Math.round(nowPerf - duelStartPerfRef.current)) : 0;

    callbacksRef.current.onArenaTick({
      roundId: cur.roundId,
      elapsedMs,
      players: [
        {
          slot: 0,
          x: p0.x,
          y: p0.y,
          angle: p0.angle,
          hp: Math.round(p0.hp),
          maxHp: p0.maxHp,
          ammo: p0.ammo,
          maxAmmo: p0.maxAmmo,
          reloading: p0.reloading,
          gunId: p0.gunId,
          firstShotMs: p0.firstShotMs,
          lastShotMs: p0.lastShotMs,
        },
        {
          slot: 1,
          x: p1.x,
          y: p1.y,
          angle: p1.angle,
          hp: Math.round(p1.hp),
          maxHp: p1.maxHp,
          ammo: p1.ammo,
          maxAmmo: p1.maxAmmo,
          reloading: p1.reloading,
          gunId: p1.gunId,
          firstShotMs: p1.firstShotMs,
          lastShotMs: p1.lastShotMs,
        },
      ],
      bullets: surviving.map((b) => ({
        id: b.id,
        owner: b.owner,
        gunId: b.gunId,
        x: b.x,
        y: b.y,
        vx: b.vx,
        vy: b.vy,
      })),
      hits,
    });

    if (winnerSlot !== null) {
      finalizeRound(winnerSlot);
    }
  }, [finalizeRound, spawnShot]);

  const startRound = useCallback(
    (nextRoundId: number) => {
      const cur = roomRef.current;
      const lvl = activeLevelRef.current;
      const actors = actorsRef.current;
      if (!cur || !lvl || !actors) return;

      clearTimers();
      bulletsRef.current = [];
      duelStartPerfRef.current = null;

      const [p0, p1] = actors;
      const g0 = getGunDef(p0.gunId);
      const g1 = getGunDef(p1.gunId);

      p0.hp = MAX_PLAYER_HP;
      p0.maxHp = MAX_PLAYER_HP;
      p0.ammo = g0.maxAmmo;
      p0.maxAmmo = g0.maxAmmo;
      p0.reloading = false;
      p0.lastFirePerf = 0;
      p0.x = 190;
      p0.y = ARENA_H / 2 + 20;
      p0.angle = 0;
      p0.firstShotMs = null;
      p0.lastShotMs = null;

      p1.hp = lvl.botHp;
      p1.maxHp = lvl.botHp;
      p1.ammo = g1.maxAmmo;
      p1.maxAmmo = g1.maxAmmo;
      p1.reloading = false;
      p1.lastFirePerf = 0;
      p1.x = ARENA_W - 190;
      p1.y = ARENA_H / 2 + 20;
      p1.angle = Math.PI;
      p1.firstShotMs = null;
      p1.lastShotMs = null;

      commitRoom({
        ...cur,
        roundId: nextRoundId,
        roundNumber: cur.roundNumber + 1,
        phase: 'COUNTDOWN',
        countdownLeft: 3,
        roundWinnerSlot: null,
        roundDurationMs: 0,
        players: [toSnapshotActor(p0), toSnapshotActor(p1)],
      });

      const t2 = setTimeout(() => {
        const l = roomRef.current;
        if (!l || l.roundId !== nextRoundId || l.phase !== 'COUNTDOWN') return;
        commitRoom({ ...l, countdownLeft: 2 });
      }, 650);
      const t1 = setTimeout(() => {
        const l = roomRef.current;
        if (!l || l.roundId !== nextRoundId || l.phase !== 'COUNTDOWN') return;
        commitRoom({ ...l, countdownLeft: 1 });
      }, 1300);
      const tGo = setTimeout(() => {
        const l = roomRef.current;
        if (!l || l.roundId !== nextRoundId || l.phase !== 'COUNTDOWN') return;
        const now = performance.now();
        duelStartPerfRef.current = now;
        lastStepPerfRef.current = now;
        botNextFirePerfRef.current = now + Math.max(360, lvl.botReactionMs);
        botTargetRef.current = { x: ARENA_W - 220, y: ARENA_H / 2, changeAt: now + 600 };
        commitRoom({ ...l, phase: 'DUEL', countdownLeft: 0 });
        loopTimerRef.current = setInterval(() => stepSoloLoop(), 18); // ~55 Hz silky smooth bot duel
      }, 1950);

      timersRef.current.push(t2, t1, tGo);
    },
    [clearTimers, commitRoom, stepSoloLoop]
  );

  const startLevel = useCallback(
    (levelId: number, playerName: string, playerGun: GunId) => {
      const lvl = SOLO_LEVELS.find((l) => l.id === levelId) ?? SOLO_LEVELS[0];
      clearTimers();
      activeLevelRef.current = lvl;
      setActiveLevel(lvl);

      const g0 = getGunDef(playerGun);
      const g1 = getGunDef(lvl.botGun);

      const p0: InternalActor = {
        slot: 0,
        name: playerName.trim() || 'Player',
        gunId: playerGun,
        x: 190,
        y: ARENA_H / 2 + 20,
        angle: 0,
        hp: MAX_PLAYER_HP,
        maxHp: MAX_PLAYER_HP,
        ammo: g0.maxAmmo,
        maxAmmo: g0.maxAmmo,
        reloading: false,
        reloadUntil: 0,
        lastFirePerf: 0,
        score: 0,
        eliminations: 0,
        shotsFired: 0,
        shotsHit: 0,
        firstShotMs: null,
        fastestShotMs: null,
        lastShotMs: null,
      };
      const p1: InternalActor = {
        slot: 1,
        name: `Bot L${lvl.id}`,
        gunId: lvl.botGun,
        x: ARENA_W - 190,
        y: ARENA_H / 2 + 20,
        angle: Math.PI,
        hp: lvl.botHp,
        maxHp: lvl.botHp,
        ammo: g1.maxAmmo,
        maxAmmo: g1.maxAmmo,
        reloading: false,
        reloadUntil: 0,
        lastFirePerf: 0,
        score: 0,
        eliminations: 0,
        shotsFired: 0,
        shotsHit: 0,
        firstShotMs: null,
        fastestShotMs: null,
        lastShotMs: null,
      };
      actorsRef.current = [p0, p1];

      const initial: RoomSnapshot = {
        code: String(lvl.id).padStart(4, '0'),
        phase: 'COUNTDOWN',
        bestOf: lvl.bestOf,
        targetWins: Math.ceil(lvl.bestOf / 2),
        roundNumber: 0,
        hostSlot: 0,
        players: [toSnapshotActor(p0), toSnapshotActor(p1)],
        roundWinnerSlot: null,
        roundDurationMs: 0,
        matchWinnerSlot: null,
        history: [],
        countdownLeft: 3,
        roundId: 0,
        pausedForDisconnect: false,
        notice: null,
      };
      roomRef.current = initial;
      startRound(1);
    },
    [clearTimers, startRound]
  );

  const updatePlayerInput = useCallback((x: number, y: number, angle: number) => {
    const actors = actorsRef.current;
    if (!actors || roomRef.current?.phase !== 'DUEL') return;
    actors[0].x = clamp(x, ARENA_PAD_X, ARENA_W - ARENA_PAD_X);
    actors[0].y = clamp(y, ARENA_PAD_TOP, ARENA_H - ARENA_PAD_BOTTOM);
    actors[0].angle = angle;
  }, []);

  const playerFire = useCallback(
    (angle: number) => {
      const actors = actorsRef.current;
      if (!actors || roomRef.current?.phase !== 'DUEL') return;
      const p0 = actors[0];
      const nowPerf = performance.now();
      const gun = getGunDef(p0.gunId);
      if (p0.reloading) return;
      if (p0.ammo <= 0) {
        p0.reloading = true;
        p0.reloadUntil = nowPerf + gun.reloadMs;
        return;
      }
      if (nowPerf - p0.lastFirePerf < gun.cooldownMs * 0.9) return;
      spawnShot(p0, angle, nowPerf);
    },
    [spawnShot]
  );

  const playerReload = useCallback(() => {
    const actors = actorsRef.current;
    if (!actors || roomRef.current?.phase !== 'DUEL') return;
    const p0 = actors[0];
    if (p0.reloading || p0.ammo >= p0.maxAmmo) return;
    p0.reloading = true;
    p0.reloadUntil = performance.now() + getGunDef(p0.gunId).reloadMs;
  }, []);

  const retryLevel = useCallback(() => {
    const lvl = activeLevelRef.current;
    const actors = actorsRef.current;
    if (!lvl || !actors) return;
    startLevel(lvl.id, actors[0].name, actors[0].gunId);
  }, [startLevel]);

  const leaveLevel = useCallback(() => {
    clearTimers();
    bulletsRef.current = [];
    actorsRef.current = null;
    duelStartPerfRef.current = null;
    prevPhaseRef.current = null;
    activeLevelRef.current = null;
    roomRef.current = null;
    setActiveLevel(null);
    setRoom(null);
  }, [clearTimers]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  return {
    progress,
    unlockedMaxLevel,
    clearedCount,
    overallBestMs,
    activeLevel,
    room,
    startLevel,
    updatePlayerInput,
    playerFire,
    playerReload,
    retryLevel,
    leaveLevel,
  };
}
