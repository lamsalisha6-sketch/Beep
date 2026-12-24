import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { ArenaTickPayload, GunId, PlayerSlot, RoomSnapshot } from '../../shared/types.ts';
import {
  ARENA_H,
  ARENA_PAD_BOTTOM,
  ARENA_PAD_TOP,
  ARENA_PAD_X,
  ARENA_W,
  getGunDef,
} from '../../shared/types.ts';
import { GunArtwork, getGunMuzzleSvgPos } from './GunVisual.tsx';

export interface ArenaShotVisual {
  slot: PlayerSlot;
  gunId: GunId;
  x: number;
  y: number;
  angle: number;
  at: number;
}

interface DuelArenaProps {
  room: RoomSnapshot | null;
  mySlot: PlayerSlot | null;
  selectedGun: GunId;
  arenaRef: React.MutableRefObject<ArenaTickPayload | null>;
  shotEventRef: React.MutableRefObject<ArenaShotVisual[]>;
  onMoveInput: (x: number, y: number, angle: number) => void;
  onFire: (angle: number) => void;
  onReload: () => void;
  children?: ReactNode;
}

const ARENA_BG_PATH = '/src/assets/images/western_duel_arena_1798119529338.jpg';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface DamagePop {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function DuelArena({
  room,
  mySlot,
  selectedGun,
  arenaRef,
  shotEventRef,
  onMoveInput,
  onFire,
  onReload,
  children,
}: DuelArenaProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const gunWrap0Ref = useRef<HTMLDivElement | null>(null);
  const gunWrap1Ref = useRef<HTMLDivElement | null>(null);
  const gunRot0Ref = useRef<HTMLDivElement | null>(null);
  const gunRot1Ref = useRef<HTMLDivElement | null>(null);
  const gunSvg0Ref = useRef<SVGSVGElement | null>(null);
  const gunSvg1Ref = useRef<SVGSVGElement | null>(null);
  const gunFlash0Ref = useRef<SVGGElement | null>(null);
  const gunFlash1Ref = useRef<SVGGElement | null>(null);
  const gunHp0Ref = useRef<HTMLDivElement | null>(null);
  const gunHp1Ref = useRef<HTMLDivElement | null>(null);

  // Keep latest props in refs so the 60 FPS loop NEVER tears down or snaps the player back!
  const roomRef = useRef(room);
  const mySlotRef = useRef(mySlot);
  const selectedGunRef = useRef(selectedGun);
  const onMoveInputRef = useRef(onMoveInput);
  const onFireRef = useRef(onFire);
  const onReloadRef = useRef(onReload);

  roomRef.current = room;
  mySlotRef.current = mySlot;
  selectedGunRef.current = selectedGun;
  onMoveInputRef.current = onMoveInput;
  onFireRef.current = onFire;
  onReloadRef.current = onReload;

  const localPosRef = useRef<{ x: number; y: number; angle: number }>({
    x: 190,
    y: ARENA_H / 2 + 20,
    angle: 0,
  });
  const rivalAngleRef = useRef<number>(Math.PI);
  const keysRef = useRef<Set<string>>(new Set());
  const mouseArenaRef = useRef<{ x: number; y: number } | null>(null);
  const dragPointerRef = useRef<{ active: boolean; pointerId: number | null; lastX: number; lastY: number }>({
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
  });
  const lastSendRef = useRef(0);
  const lastFireFlashRef = useRef<[number, number]>([0, 0]);
  const shakeEnergyRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const dmgPopsRef = useRef<DamagePop[]>([]);
  const seenHitsRef = useRef<Set<number>>(new Set());

  const isDuel = room?.phase === 'DUEL';
  const isActiveArena = Boolean(
    room && (room.phase === 'COUNTDOWN' || room.phase === 'DUEL' || room.phase === 'ROUND_OVER')
  );

  // Reset spawn position ONLY once at the start of each new round countdown
  useEffect(() => {
    if (!room || mySlot === null) return;
    if (room.phase === 'COUNTDOWN' && room.countdownLeft === 3) {
      localPosRef.current = {
        x: mySlot === 0 ? 190 : ARENA_W - 190,
        y: ARENA_H / 2 + 20,
        angle: mySlot === 0 ? 0 : Math.PI,
      };
      rivalAngleRef.current = mySlot === 0 ? Math.PI : 0;
      particlesRef.current = [];
      dmgPopsRef.current = [];
      seenHitsRef.current.clear();
      shakeEnergyRef.current = 0;
    }
  }, [room?.roundId, room?.phase, room?.countdownLeft, mySlot]);

  // Global keyboard movement (WASD + Arrows), fire (Space), reload (R)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const k = e.code;
      if (
        k === 'KeyW' || k === 'KeyA' || k === 'KeyS' || k === 'KeyD' ||
        k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight'
      ) {
        keysRef.current.add(k);
        if (roomRef.current?.phase === 'DUEL') e.preventDefault();
      } else if (k === 'Space' && roomRef.current?.phase === 'DUEL' && !e.repeat) {
        e.preventDefault();
        onFireRef.current(localPosRef.current.angle);
      } else if (k === 'KeyR' && roomRef.current?.phase === 'DUEL' && !e.repeat) {
        e.preventDefault();
        onReloadRef.current();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => {
      keysRef.current.clear();
      dragPointerRef.current.active = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const toArenaCoords = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * ARENA_W,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * ARENA_H,
    };
  };

  // Single rock-solid 60 FPS loop: never restarts mid-duel!
  useEffect(() => {
    if (!isActiveArena) return;
    let raf = 0;
    let lastPerf = performance.now();

    const frame = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastPerf) / 1000));
      lastPerf = now;

      const curRoom = roomRef.current;
      const curSlot = mySlotRef.current;
      const duelActive = curRoom?.phase === 'DUEL';
      const tick = arenaRef.current;

      // Consume queued shot visual events (muzzle smoke, recoil flash, screen shake)
      while (shotEventRef.current.length > 0) {
        const ev = shotEventRef.current.shift()!;
        lastFireFlashRef.current[ev.slot] = now;
        if (ev.slot !== curSlot) {
          rivalAngleRef.current = ev.angle;
        }
        const g = getGunDef(ev.gunId);
        const smokeCount = ev.gunId === 'flintlock' ? 9 : 5;
        for (let i = 0; i < smokeCount; i++) {
          const sp = 28 + Math.random() * 68;
          const ang = ev.angle + (Math.random() - 0.5) * 0.85;
          particlesRef.current.push({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp - 16,
            life: 0,
            maxLife: 0.34 + Math.random() * 0.32,
            size: (ev.gunId === 'flintlock' ? 7 : 4.5) * g.smokeScale,
            color: ev.gunId === 'flintlock' ? '#f5f0e6' : '#fef3c7',
          });
        }
        if (ev.slot === curSlot) {
          shakeEnergyRef.current = Math.min(10, shakeEnergyRef.current + (ev.gunId === 'flintlock' ? 7 : 4.5));
        }
      }

      // Consume new hit events (sparks + damage numbers + micro knockback)
      if (tick?.hits && tick.hits.length > 0) {
        for (const h of tick.hits) {
          if (seenHitsRef.current.has(h.id)) continue;
          seenHitsRef.current.add(h.id);
          dmgPopsRef.current.push({
            x: h.x,
            y: h.y - 26,
            text: `-${h.damage}`,
            life: 0,
            maxLife: 0.72,
            color: h.targetSlot === curSlot ? '#fca5a5' : '#fde047',
          });
          for (let i = 0; i < 10; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 75 + Math.random() * 175;
            particlesRef.current.push({
              x: h.x,
              y: h.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              life: 0,
              maxLife: 0.24 + Math.random() * 0.2,
              size: 3 + Math.random() * 2.5,
              color: i % 2 === 0 ? '#fde047' : '#fb923c',
            });
          }
          if (h.targetSlot === curSlot) {
            shakeEnergyRef.current = Math.min(12, shakeEnergyRef.current + 8);
          }
        }
      }

      // Apply smooth compositor screen shake without EVER remounting the arena!
      if (rootRef.current) {
        if (shakeEnergyRef.current > 0.25) {
          const sx = (Math.random() * 2 - 1) * shakeEnergyRef.current;
          const sy = (Math.random() * 2 - 1) * shakeEnergyRef.current;
          rootRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
          shakeEnergyRef.current *= Math.pow(0.002, dt);
        } else {
          shakeEnergyRef.current = 0;
          rootRef.current.style.transform = 'translate3d(0, 0, 0)';
        }
      }

      // ---- Player Free Movement & 360° Aiming ----
      if (duelActive && curSlot !== null) {
        const gunDef = getGunDef(selectedGunRef.current);
        let dx = 0;
        let dy = 0;
        const keys = keysRef.current;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          localPosRef.current.x = clamp(
            localPosRef.current.x + (dx / len) * gunDef.moveSpeed * dt,
            ARENA_PAD_X,
            ARENA_W - ARENA_PAD_X
          );
          localPosRef.current.y = clamp(
            localPosRef.current.y + (dy / len) * gunDef.moveSpeed * dt,
            ARENA_PAD_TOP,
            ARENA_H - ARENA_PAD_BOTTOM
          );
        }

        // Aim freely toward cursor (or toward the rival gun if cursor hasn't moved yet)
        if (mouseArenaRef.current) {
          localPosRef.current.angle = Math.atan2(
            mouseArenaRef.current.y - localPosRef.current.y,
            mouseArenaRef.current.x - localPosRef.current.x
          );
        } else {
          const other = tick?.players[curSlot === 0 ? 1 : 0];
          if (other) {
            localPosRef.current.angle = Math.atan2(
              other.y - localPosRef.current.y,
              other.x - localPosRef.current.x
            );
          }
        }

        // Sync movement & aim cleanly (~45 Hz)
        if (now - lastSendRef.current >= 22) {
          lastSendRef.current = now;
          onMoveInputRef.current(
            localPosRef.current.x,
            localPosRef.current.y,
            localPosRef.current.angle
          );
        }
      }

      // Compute exact 60 FPS state for both guns
      const p0State =
        curSlot === 0 && duelActive
          ? {
              x: localPosRef.current.x,
              y: localPosRef.current.y,
              angle: localPosRef.current.angle,
              hp: tick?.players[0]?.hp ?? curRoom?.players[0]?.hp ?? 100,
              maxHp: tick?.players[0]?.maxHp ?? curRoom?.players[0]?.maxHp ?? 100,
              reloading: tick?.players[0]?.reloading ?? false,
            }
          : {
              x: tick?.players[0]?.x ?? curRoom?.players[0]?.x ?? 190,
              y: tick?.players[0]?.y ?? curRoom?.players[0]?.y ?? ARENA_H / 2 + 20,
              angle: tick?.players[0]?.angle ?? rivalAngleRef.current,
              hp: tick?.players[0]?.hp ?? curRoom?.players[0]?.hp ?? 100,
              maxHp: tick?.players[0]?.maxHp ?? curRoom?.players[0]?.maxHp ?? 100,
              reloading: tick?.players[0]?.reloading ?? false,
            };

      const p1State =
        curSlot === 1 && duelActive
          ? {
              x: localPosRef.current.x,
              y: localPosRef.current.y,
              angle: localPosRef.current.angle,
              hp: tick?.players[1]?.hp ?? curRoom?.players[1]?.hp ?? 100,
              maxHp: tick?.players[1]?.maxHp ?? curRoom?.players[1]?.maxHp ?? 100,
              reloading: tick?.players[1]?.reloading ?? false,
            }
          : {
              x: tick?.players[1]?.x ?? curRoom?.players[1]?.x ?? ARENA_W - 190,
              y: tick?.players[1]?.y ?? curRoom?.players[1]?.y ?? ARENA_H / 2 + 20,
              angle: tick?.players[1]?.angle ?? rivalAngleRef.current,
              hp: tick?.players[1]?.hp ?? curRoom?.players[1]?.hp ?? 100,
              maxHp: tick?.players[1]?.maxHp ?? curRoom?.players[1]?.maxHp ?? 100,
              reloading: tick?.players[1]?.reloading ?? false,
            };

      const f0 = now - lastFireFlashRef.current[0] < 95;
      const f1 = now - lastFireFlashRef.current[1] < 95;

      // Update Gun 0 DOM directly at 60 FPS (position + exact 360° barrel rotation + flip + recoil + flash + HP)
      if (gunWrap0Ref.current) {
        gunWrap0Ref.current.style.left = `${(p0State.x / ARENA_W) * 100}%`;
        gunWrap0Ref.current.style.top = `${(p0State.y / ARENA_H) * 100}%`;
      }
      if (gunRot0Ref.current) {
        const kick = f0 ? -11 : 0;
        gunRot0Ref.current.style.transform = `rotate(${p0State.angle}rad) translateX(${kick}px)`;
        gunRot0Ref.current.style.opacity = p0State.reloading ? '0.62' : '1';
      }
      if (gunSvg0Ref.current) {
        gunSvg0Ref.current.style.transform = Math.cos(p0State.angle) < 0 ? 'scaleY(-1)' : 'scaleY(1)';
      }
      if (gunFlash0Ref.current) {
        gunFlash0Ref.current.style.display = f0 ? 'inline' : 'none';
      }
      if (gunHp0Ref.current) {
        gunHp0Ref.current.style.width = `${clamp((p0State.hp / Math.max(1, p0State.maxHp)) * 100, 0, 100)}%`;
      }

      // Update Gun 1 DOM directly at 60 FPS
      if (gunWrap1Ref.current) {
        gunWrap1Ref.current.style.left = `${(p1State.x / ARENA_W) * 100}%`;
        gunWrap1Ref.current.style.top = `${(p1State.y / ARENA_H) * 100}%`;
      }
      if (gunRot1Ref.current) {
        const kick = f1 ? -11 : 0;
        gunRot1Ref.current.style.transform = `rotate(${p1State.angle}rad) translateX(${kick}px)`;
        gunRot1Ref.current.style.opacity = p1State.reloading ? '0.62' : '1';
      }
      if (gunSvg1Ref.current) {
        gunSvg1Ref.current.style.transform = Math.cos(p1State.angle) < 0 ? 'scaleY(-1)' : 'scaleY(1)';
      }
      if (gunFlash1Ref.current) {
        gunFlash1Ref.current.style.display = f1 ? 'inline' : 'none';
      }
      if (gunHp1Ref.current) {
        gunHp1Ref.current.style.width = `${clamp((p1State.hp / Math.max(1, p1State.maxHp)) * 100, 0, 100)}%`;
      }

      // Draw aim guide, bullets, smoke, sparks, and floating damage popups on 60 FPS canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, ARENA_W, ARENA_H);

          // Crisp subtle aim sightline from YOUR gun muzzle straight toward your aim direction
          if (duelActive && curSlot !== null) {
            const me = curSlot === 0 ? p0State : p1State;
            const startX = me.x + Math.cos(me.angle) * 44;
            const startY = me.y + Math.sin(me.angle) * 44;
            const endX = me.x + Math.cos(me.angle) * 165;
            const endY = me.y + Math.sin(me.angle) * 165;
            ctx.save();
            ctx.strokeStyle = curSlot === 0 ? 'rgba(59, 130, 246, 0.42)' : 'rgba(239, 68, 68, 0.42)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            ctx.restore();
          }

          // Glowing bullets
          if (tick?.bullets) {
            for (const b of tick.bullets) {
              const ang = Math.atan2(b.vy, b.vx);
              const tailLen = b.gunId === 'magnum' ? 40 : b.gunId === 'flintlock' ? 26 : 32;
              const tx = b.x - Math.cos(ang) * tailLen;
              const ty = b.y - Math.sin(ang) * tailLen;

              const grad = ctx.createLinearGradient(tx, ty, b.x, b.y);
              grad.addColorStop(0, 'rgba(254, 240, 138, 0)');
              grad.addColorStop(1, b.owner === 0 ? '#93c5fd' : '#fca5a5');

              ctx.strokeStyle = grad;
              ctx.lineWidth = b.gunId === 'flintlock' ? 6 : 4;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(tx, ty);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();

              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(b.x, b.y, b.gunId === 'flintlock' ? 4.5 : 3.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Particles
          const aliveParticles: Particle[] = [];
          for (const pt of particlesRef.current) {
            pt.life += dt;
            if (pt.life >= pt.maxLife) continue;
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vx *= 0.94;
            pt.vy *= 0.94;
            const alpha = 1 - pt.life / pt.maxLife;
            ctx.globalAlpha = alpha * 0.85;
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size * (0.7 + pt.life * 1.4), 0, Math.PI * 2);
            ctx.fill();
            aliveParticles.push(pt);
          }
          ctx.globalAlpha = 1;
          particlesRef.current = aliveParticles;

          // Floating damage numbers
          const alivePops: DamagePop[] = [];
          ctx.font = '700 22px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          for (const dp of dmgPopsRef.current) {
            dp.life += dt;
            if (dp.life >= dp.maxLife) continue;
            dp.y -= 48 * dt;
            const alpha = 1 - dp.life / dp.maxLife;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#1a0f08';
            ctx.fillText(dp.text, dp.x + 1.5, dp.y + 1.5);
            ctx.fillStyle = dp.color;
            ctx.fillText(dp.text, dp.x, dp.y);
            alivePops.push(dp);
          }
          ctx.globalAlpha = 1;
          dmgPopsRef.current = alivePops;
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [isActiveArena, arenaRef, shotEventRef]);

  const p0Gun: GunId = mySlot === 0 ? selectedGun : (room?.players[0]?.gunId ?? 'revolver');
  const p1Gun: GunId = mySlot === 1 ? selectedGun : (room?.players[1]?.gunId ?? 'revolver');
  const p0Muzzle = getGunMuzzleSvgPos(p0Gun);
  const p1Muzzle = getGunMuzzleSvgPos(p1Gun);

  return (
    <div
      ref={rootRef}
      className="relative h-full w-full overflow-hidden bg-gradient-to-b from-[#d99d56] via-[#f0cf92] to-[#9c6334]"
    >
      {/* Sunlit Western Street Backdrop */}
      <img
        src={ARENA_BG_PATH}
        alt="Sunlit desert frontier main street duel arena"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#160f0a]/28 via-[#f8dfad]/10 to-[#160f0a]/30"
      />

      {/* Interactive Free-Gun Arena Layer */}
      {isActiveArena && room && (
        <div
          ref={stageRef}
          className={`absolute inset-0 z-10 touch-none ${isDuel ? 'cursor-crosshair' : ''}`}
          onPointerMove={(e) => {
            if (!isDuel) return;
            const pt = toArenaCoords(e.clientX, e.clientY);
            if (!pt) return;
            mouseArenaRef.current = pt;
            // On touch screens, dragging glides your gun freely across the arena!
            if (e.pointerType === 'touch' && dragPointerRef.current.active && dragPointerRef.current.pointerId === e.pointerId) {
              const dx = pt.x - dragPointerRef.current.lastX;
              const dy = pt.y - dragPointerRef.current.lastY;
              dragPointerRef.current.lastX = pt.x;
              dragPointerRef.current.lastY = pt.y;
              localPosRef.current.x = clamp(localPosRef.current.x + dx, ARENA_PAD_X, ARENA_W - ARENA_PAD_X);
              localPosRef.current.y = clamp(localPosRef.current.y + dy, ARENA_PAD_TOP, ARENA_H - ARENA_PAD_BOTTOM);
            }
          }}
          onPointerDown={(e) => {
            if (!isDuel || mySlot === null) return;
            const pt = toArenaCoords(e.clientX, e.clientY);
            if (pt) {
              mouseArenaRef.current = pt;
              localPosRef.current.angle = Math.atan2(
                pt.y - localPosRef.current.y,
                pt.x - localPosRef.current.x
              );
              if (e.pointerType === 'touch') {
                dragPointerRef.current = { active: true, pointerId: e.pointerId, lastX: pt.x, lastY: pt.y };
              }
            }
            onFireRef.current(localPosRef.current.angle);
          }}
          onPointerUp={(e) => {
            if (dragPointerRef.current.pointerId === e.pointerId) {
              dragPointerRef.current.active = false;
              dragPointerRef.current.pointerId = null;
            }
          }}
          onPointerCancel={() => {
            dragPointerRef.current.active = false;
            dragPointerRef.current.pointerId = null;
          }}
        >
          {/* High-FPS Canvas for aim line, bullets, smoke, sparks, damage popups */}
          <canvas
            ref={canvasRef}
            width={ARENA_W}
            height={ARENA_H}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />

          {/* Player 0 Free Floating Gun (60 FPS direct DOM positioning & 360° aiming) */}
          {room.players[0] && (
            <div
              ref={gunWrap0Ref}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 will-change-transform"
              style={{ left: '19%', top: '53.5%' }}
            >
              <div className="flex flex-col items-center">
                <div
                  ref={gunRot0Ref}
                  className="relative h-[54px] w-[104px] select-none will-change-transform"
                  style={{ transformOrigin: 'center center' }}
                >
                  <svg
                    ref={gunSvg0Ref}
                    viewBox="0 0 210 110"
                    className="h-full w-full overflow-visible drop-shadow-[0_4px_10px_rgba(16,8,3,0.52)]"
                    style={{ transformOrigin: 'center center' }}
                    aria-hidden="true"
                  >
                    <GunArtwork gunId={p0Gun} accent="#3B82F6" />
                    <g ref={gunFlash0Ref} style={{ display: 'none' }} transform={`translate(${p0Muzzle.x}, ${p0Muzzle.y})`}>
                      <polygon
                        points={
                          p0Gun === 'magnum'
                            ? '0,-10 14,-34 12,-9 52,-18 20,0 60,5 20,11 40,30 9,14 -6,30 -7,7 -18,0'
                            : '0,-8 11,-24 9,-7 40,-12 16,0 46,4 16,9 30,22 7,10 -4,22 -5,5 -14,0'
                        }
                        fill={p0Gun === 'flintlock' ? '#FDBA74' : '#FDE047'}
                        stroke="#EA580C"
                        strokeWidth="2.2"
                      />
                      <polygon points="0,-4 7,-12 7,-3 24,-4 10,2 26,5 9,7 12,14 3,6" fill="#FFFFFF" />
                    </g>
                  </svg>
                </div>
                <div className="mt-1 flex flex-col items-center">
                  <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[#160f0a]/80">
                    <div ref={gunHp0Ref} className="h-full rounded-full bg-[#3B82F6]" style={{ width: '100%' }} />
                  </div>
                  <span className="mt-0.5 rounded bg-[#160f0a]/72 px-1.5 text-[10px] font-semibold text-[#f8f1e5]">
                    {room.players[0].name}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Player 1 / Bot Free Floating Gun (60 FPS direct DOM positioning & 360° aiming) */}
          {room.players[1] && (
            <div
              ref={gunWrap1Ref}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 will-change-transform"
              style={{ left: '81%', top: '53.5%' }}
            >
              <div className="flex flex-col items-center">
                <div
                  ref={gunRot1Ref}
                  className="relative h-[54px] w-[104px] select-none will-change-transform"
                  style={{ transformOrigin: 'center center' }}
                >
                  <svg
                    ref={gunSvg1Ref}
                    viewBox="0 0 210 110"
                    className="h-full w-full overflow-visible drop-shadow-[0_4px_10px_rgba(16,8,3,0.52)]"
                    style={{ transformOrigin: 'center center', transform: 'scaleY(-1)' }}
                    aria-hidden="true"
                  >
                    <GunArtwork gunId={p1Gun} accent="#EF4444" />
                    <g ref={gunFlash1Ref} style={{ display: 'none' }} transform={`translate(${p1Muzzle.x}, ${p1Muzzle.y})`}>
                      <polygon
                        points={
                          p1Gun === 'magnum'
                            ? '0,-10 14,-34 12,-9 52,-18 20,0 60,5 20,11 40,30 9,14 -6,30 -7,7 -18,0'
                            : '0,-8 11,-24 9,-7 40,-12 16,0 46,4 16,9 30,22 7,10 -4,22 -5,5 -14,0'
                        }
                        fill={p1Gun === 'flintlock' ? '#FDBA74' : '#FDE047'}
                        stroke="#EA580C"
                        strokeWidth="2.2"
                      />
                      <polygon points="0,-4 7,-12 7,-3 24,-4 10,2 26,5 9,7 12,14 3,6" fill="#FFFFFF" />
                    </g>
                  </svg>
                </div>
                <div className="mt-1 flex flex-col items-center">
                  <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[#160f0a]/80">
                    <div ref={gunHp1Ref} className="h-full rounded-full bg-[#EF4444]" style={{ width: '100%' }} />
                  </div>
                  <span className="mt-0.5 rounded bg-[#160f0a]/72 px-1.5 text-[10px] font-semibold text-[#f8f1e5]">
                    {room.players[1].name}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Countdown & Elimination Verdict Banner */}
      {room && room.phase === 'COUNTDOWN' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center">
          <div
            key={`cd-${room.roundId}-${room.countdownLeft}`}
            className="animate-draw-punch font-display text-8xl font-extrabold leading-none text-[#1a1008] sm:text-9xl"
            style={{ textShadow: '0 4px 24px rgba(254,240,138,0.88)' }}
          >
            {room.countdownLeft > 0 ? room.countdownLeft : 'DUEL!'}
          </div>
          <div className="mt-2 text-sm font-semibold text-[#2a180a]">
            WASD / Arrows move freely · Aim with mouse · Shoot to eliminate
          </div>
        </div>
      )}

      {room && room.phase === 'ROUND_OVER' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-4 text-center">
          <div
            key={`ro-${room.roundId}`}
            className="animate-draw-punch font-display text-5xl font-extrabold leading-none tracking-tight sm:text-7xl"
            style={{
              color: room.roundWinnerSlot === 0 ? '#1E3A8A' : '#991B1B',
              textShadow: '0 3px 20px rgba(255,244,214,0.9)',
            }}
          >
            {room.roundWinnerSlot !== null
              ? `${room.players[room.roundWinnerSlot]?.name ?? 'Winner'} Eliminated Rival!`
              : 'Round Over'}
          </div>
          <div className="mt-2 font-mono text-sm font-bold tabular-nums text-[#24160b]">
            Round Time {(room.roundDurationMs / 1000).toFixed(3)}s
          </div>
        </div>
      )}

      {/* Compact Control Hint */}
      {isDuel && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center">
          <span className="rounded-md bg-[#160f0a]/76 px-3 py-1 text-xs font-medium text-[#f8f1e5]/90 backdrop-blur-sm">
            WASD / Arrows move freely · Mouse aims 360° · Click / Space shoot · R reload
          </span>
        </div>
      )}

      {children}
    </div>
  );
}
