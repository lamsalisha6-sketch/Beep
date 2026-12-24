import { Copy, Check, Volume2, VolumeX, LogOut } from 'lucide-react';
import { useState } from 'react';
import type { PlayerSlot, RoomSnapshot, SoloLevelDef } from '../../shared/types.ts';
import { formatLiveTimer, formatShootTime } from '../lib/format.ts';

export interface LiveHudStats {
  elapsedMs: number;
  p0Hp: number;
  p0MaxHp: number;
  p0Ammo: number;
  p0MaxAmmo: number;
  p0Reloading: boolean;
  p0FirstShotMs: number | null;
  p1Hp: number;
  p1MaxHp: number;
  p1Ammo: number;
  p1MaxAmmo: number;
  p1Reloading: boolean;
  p1FirstShotMs: number | null;
}

interface TopShootTimeHudProps {
  room: RoomSnapshot;
  mySlot: PlayerSlot | null;
  liveStats: LiveHudStats;
  soloLevel: SoloLevelDef | null;
  muted: boolean;
  onToggleMute: () => void;
  onLeave: () => void;
}

function RoundPips({ score, targetWins, color }: { score: number; targetWins: number; color: string }) {
  return (
    <div className="flex items-center gap-1" aria-label={`${score} of ${targetWins} wins`}>
      {Array.from({ length: targetWins }).map((_, i) => (
        <span
          key={i}
          className="h-2.5 w-2.5 rounded-full border"
          style={{
            backgroundColor: i < score ? color : 'transparent',
            borderColor: i < score ? color : 'rgba(248, 241, 229, 0.35)',
          }}
        />
      ))}
    </div>
  );
}

export function TopShootTimeHud({
  room,
  mySlot,
  liveStats,
  soloLevel,
  muted,
  onToggleMute,
  onLeave,
}: TopShootTimeHudProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const p0 = room.players[0];
  const p1 = room.players[1];

  const handleCopyCode = () => {
    if (soloLevel) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  const p0Hp = room.phase === 'DUEL' ? liveStats.p0Hp : (p0?.hp ?? 100);
  const p0MaxHp = room.phase === 'DUEL' ? liveStats.p0MaxHp : (p0?.maxHp ?? 100);
  const p1Hp = room.phase === 'DUEL' ? liveStats.p1Hp : (p1?.hp ?? 100);
  const p1MaxHp = room.phase === 'DUEL' ? liveStats.p1MaxHp : (p1?.maxHp ?? 100);

  const p0First = room.phase === 'DUEL' ? liveStats.p0FirstShotMs : (p0?.firstShotMs ?? null);
  const p1First = room.phase === 'DUEL' ? liveStats.p1FirstShotMs : (p1?.firstShotMs ?? null);

  const p0Pct = Math.max(0, Math.min(100, (p0Hp / Math.max(1, p0MaxHp)) * 100));
  const p1Pct = Math.max(0, Math.min(100, (p1Hp / Math.max(1, p1MaxHp)) * 100));

  let centerValue = '0.000';
  let centerCaption = `Round ${Math.max(1, room.roundNumber)}`;
  let timerToneClass = 'text-[#f8f1e5]';

  if (room.phase === 'LOBBY') {
    centerValue = '0.000';
    centerCaption = 'Gun Shoot Timer · Ready';
    timerToneClass = 'text-[#f8f1e5]/70';
  } else if (room.phase === 'COUNTDOWN') {
    centerValue = '0.000';
    centerCaption = `Starting in ${room.countdownLeft}...`;
    timerToneClass = 'text-amber-300';
  } else if (room.phase === 'DUEL') {
    centerValue = formatLiveTimer(liveStats.elapsedMs);
    centerCaption = 'Live Duel Time';
    timerToneClass = 'text-[#FDE047]';
  } else {
    centerValue = formatLiveTimer(room.roundDurationMs);
    centerCaption =
      room.roundWinnerSlot !== null
        ? `${room.players[room.roundWinnerSlot]?.name ?? 'Winner'} Eliminated Rival`
        : 'Round Over';
    timerToneClass = 'text-emerald-300';
  }

  return (
    <header className="pointer-events-auto relative z-30 w-full bg-[#160f0a]/92 backdrop-blur-md border-b border-[#f6d19a]/15 shadow-[0_6px_28px_rgba(12,6,2,0.4)]">
      <div className="mx-auto max-w-6xl px-3 py-2 sm:px-6 sm:py-2.5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-5">
          {/* Player 1 HP + Shoot Time (Left) */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[#3B82F6]" aria-hidden="true" />
                <span className="truncate text-xs font-semibold text-[#f8f1e5] sm:text-sm">
                  {p0 ? p0.name : 'Player 1'}
                  {mySlot === 0 ? ' (You)' : ''}
                </span>
              </div>
              <span className="hidden font-mono text-[11px] tabular-nums text-amber-300/90 sm:inline">
                Shot {formatShootTime(p0First)}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#2e2016]">
                <div
                  className="h-full rounded-full bg-[#3B82F6] transition-all duration-100"
                  style={{ width: `${p0Pct}%` }}
                />
              </div>
              <span className="w-9 text-right font-mono text-[11px] font-bold tabular-nums text-[#f8f1e5]">
                {p0Hp}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-[#f8f1e5]/65">
              <RoundPips score={p0?.score ?? 0} targetWins={room.targetWins} color="#3B82F6" />
              <span className="font-mono tabular-nums">
                {liveStats.p0Reloading && room.phase === 'DUEL'
                  ? 'RELOADING'
                  : `${room.phase === 'DUEL' ? liveStats.p0Ammo : (p0?.ammo ?? 0)}/${room.phase === 'DUEL' ? liveStats.p0MaxAmmo : (p0?.maxAmmo ?? 6)}`}
              </span>
            </div>
          </div>

          {/* Center Live Gun Shoot Time (Upside Dominant Readout) */}
          <div className="flex flex-col items-center border-x border-[#f6d19a]/15 px-3 sm:min-w-[186px] sm:px-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-300/85">
              Gun Shoot Time
            </div>
            <div
              className={`font-mono text-xl font-bold tabular-nums leading-none tracking-tight sm:text-[2rem] ${timerToneClass}`}
            >
              {centerValue}
              <span className="ml-0.5 text-xs font-medium opacity-70">s</span>
            </div>
            <div className="mt-0.5 max-w-[155px] truncate text-[11px] font-medium text-[#f8f1e5]/75">
              {centerCaption}
            </div>
          </div>

          {/* Player 2 / Bot HP + Shoot Time (Right) */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="hidden font-mono text-[11px] tabular-nums text-amber-300/90 sm:inline">
                Shot {formatShootTime(p1First)}
              </span>
              <div className="ml-auto flex min-w-0 items-center gap-1.5">
                <span className="truncate text-xs font-semibold text-[#f8f1e5] sm:text-sm">
                  {p1 ? p1.name : 'Waiting...'}
                  {mySlot === 1 ? ' (You)' : ''}
                </span>
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[#EF4444]" aria-hidden="true" />
              </div>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span className="w-9 text-left font-mono text-[11px] font-bold tabular-nums text-[#f8f1e5]">
                {p1Hp}
              </span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#2e2016]">
                <div
                  className="ml-auto h-full rounded-full bg-[#EF4444] transition-all duration-100"
                  style={{ width: `${p1Pct}%` }}
                />
              </div>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-[#f8f1e5]/65">
              <span className="font-mono tabular-nums">
                {liveStats.p1Reloading && room.phase === 'DUEL'
                  ? 'RELOADING'
                  : `${room.phase === 'DUEL' ? liveStats.p1Ammo : (p1?.ammo ?? 0)}/${room.phase === 'DUEL' ? liveStats.p1MaxAmmo : (p1?.maxAmmo ?? 6)}`}
              </span>
              <RoundPips score={p1?.score ?? 0} targetWins={room.targetWins} color="#EF4444" />
            </div>
          </div>
        </div>

        {/* Slim utility row */}
        <div className="mt-1.5 flex items-center justify-between border-t border-[#f6d19a]/10 pt-1 text-[11px] text-[#f8f1e5]/70">
          <div className="flex items-center gap-3">
            {soloLevel ? (
              <span className="whitespace-nowrap font-medium text-[#f8f1e5]/85">
                Level {soloLevel.id}: {soloLevel.title} · {soloLevel.tier}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-[#f8f1e5]/85 hover:text-amber-300 transition-colors cursor-pointer"
                title="Copy 4-digit room code"
              >
                <span>Room</span>
                <span className="font-mono font-bold tracking-[0.18em] text-amber-300">{room.code}</span>
                {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5 opacity-70" />}
              </button>
            )}
            <span aria-hidden="true" className="text-[#f8f1e5]/25">·</span>
            <span className="whitespace-nowrap">First to {room.targetWins}</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center gap-1 whitespace-nowrap hover:text-[#f8f1e5] transition-colors cursor-pointer"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound'}</span>
            </button>
            <button
              type="button"
              onClick={onLeave}
              className="inline-flex items-center gap-1 whitespace-nowrap hover:text-red-300 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{soloLevel ? 'Levels' : 'Leave'}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
