import { RotateCcw, LogOut, ArrowRight } from 'lucide-react';
import type { PlayerSlot, RoomSnapshot, SoloLevelDef } from '../../shared/types.ts';
import { SOLO_LEVELS } from '../../shared/types.ts';
import { formatShootTime } from '../lib/format.ts';

interface MatchSummaryModalProps {
  room: RoomSnapshot;
  mySlot: PlayerSlot;
  soloLevel: SoloLevelDef | null;
  onNextLevel?: () => void;
  onRematch: () => void;
  onLeave: () => void;
}

export function MatchSummaryModal({
  room,
  mySlot,
  soloLevel,
  onNextLevel,
  onRematch,
  onLeave,
}: MatchSummaryModalProps) {
  const p0 = room.players[0];
  const p1 = room.players[1];
  const winner = room.matchWinnerSlot !== null ? room.players[room.matchWinnerSlot] : null;
  const didIWin = room.matchWinnerSlot === mySlot;
  const me = room.players[mySlot];
  const other = room.players[mySlot === 0 ? 1 : 0];

  const hasNextLevel = Boolean(soloLevel && didIWin && soloLevel.id < SOLO_LEVELS.length && onNextLevel);

  const accuracy = (fired: number, hit: number) =>
    fired > 0 ? `${Math.round((hit / fired) * 100)}%` : '—';

  return (
    <div className="pointer-events-auto relative z-30 flex h-full w-full items-center justify-center bg-[#160f0a]/50 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-xl border border-[#f6d19a]/24 bg-[#160f0a]/95 p-5 text-[#f8f1e5] shadow-[0_24px_60px_rgba(0,0,0,0.6)] sm:p-6">
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300/85">
            {soloLevel ? `Level ${soloLevel.id} · ${soloLevel.title}` : 'Match Complete'}
          </div>
          <h2 className="mt-1 font-display text-4xl font-extrabold leading-none tracking-tight sm:text-5xl">
            {soloLevel
              ? didIWin
                ? soloLevel.id === SOLO_LEVELS.length
                  ? 'All 25 Levels Cleared!'
                  : 'Bot Eliminated!'
                : 'Eliminated — Try Again'
              : didIWin
                ? 'Victory!'
                : `${winner?.name ?? 'Rival'} Wins`}
          </h2>
          <div className="mt-2 font-mono text-lg font-bold tabular-nums text-[#f8f1e5]/90">
            {p0?.name ?? 'P1'} {p0?.score ?? 0} – {p1?.score ?? 0} {p1?.name ?? 'P2'}
          </div>
        </div>

        {/* Summary Stats */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#f6d19a]/12 pt-4">
          {([
            { p: p0, accent: '#3B82F6' },
            { p: p1, accent: '#EF4444' },
          ]).map(({ p, accent }, idx) => (
            <div key={idx} className="rounded-lg border border-[#f6d19a]/12 bg-[#231810] p-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: accent }} />
                <span className="truncate text-sm font-semibold">{p?.name ?? `Player ${idx + 1}`}</span>
              </div>
              <div className="mt-2.5 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#f8f1e5]/60">First Shot</span>
                  <span className="font-mono font-semibold tabular-nums text-amber-300">
                    {formatShootTime(p?.fastestShotMs)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#f8f1e5]/60">Hits / Shots</span>
                  <span className="font-mono tabular-nums">
                    {p?.shotsHit ?? 0}/{p?.shotsFired ?? 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#f8f1e5]/60">Accuracy</span>
                  <span className="font-mono tabular-nums">
                    {accuracy(p?.shotsFired ?? 0, p?.shotsHit ?? 0)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Round Breakdown */}
        {room.history.length > 0 && (
          <div className="mt-4 max-h-36 overflow-y-auto rounded-lg border border-[#f6d19a]/10 bg-[#1e140d]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#261a11] text-[#f8f1e5]/65">
                <tr>
                  <th className="px-3 py-1.5 font-medium">Rd</th>
                  <th className="px-3 py-1.5 font-medium">Winner</th>
                  <th className="px-3 py-1.5 font-medium">Time</th>
                  <th className="px-3 py-1.5 text-right font-medium">HP Left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f6d19a]/8 font-mono tabular-nums">
                {room.history.map((r) => {
                  const rw = r.winnerSlot !== null ? room.players[r.winnerSlot] : null;
                  const hpLeft = r.winnerSlot === 0 ? r.p0HpLeft : r.p1HpLeft;
                  return (
                    <tr key={r.roundNumber}>
                      <td className="px-3 py-1.5 text-[#f8f1e5]/60">{r.roundNumber}</td>
                      <td className="px-3 py-1.5 font-sans font-semibold text-[#f8f1e5]/90">
                        {rw?.name ?? '—'}
                      </td>
                      <td className="px-3 py-1.5 text-amber-300">
                        {formatShootTime(r.durationMs)}
                      </td>
                      <td className="px-3 py-1.5 text-right text-emerald-300">
                        {hpLeft} HP
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#f6d19a]/20 px-4 py-2.5 text-sm font-semibold text-[#f8f1e5]/85 hover:bg-[#2a1d14] transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{soloLevel ? 'Levels' : 'Exit'}</span>
          </button>

          <button
            type="button"
            onClick={onRematch}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer ${
              hasNextLevel
                ? 'border border-[#f6d19a]/25 text-[#f8f1e5] hover:bg-[#2a1d14]'
                : 'flex-1 bg-amber-500 text-[#1a1008] hover:bg-amber-400'
            }`}
          >
            <RotateCcw className="h-4 w-4" />
            <span>
              {soloLevel
                ? 'Retry'
                : me?.ready
                  ? other?.ready
                    ? 'Starting...'
                    : 'Waiting for Rival'
                  : other?.ready
                    ? 'Accept Rematch'
                    : 'Rematch'}
            </span>
          </button>

          {hasNextLevel && (
            <button
              type="button"
              onClick={onNextLevel}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-[#1a1008] hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <span>Next Level</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
