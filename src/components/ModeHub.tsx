import { Target, Users, Pencil, ArrowRight } from 'lucide-react';
import type { PlayerProfile } from '../../shared/types.ts';
import { formatShootTime } from '../lib/format.ts';

interface ModeHubProps {
  profile: PlayerProfile;
  clearedCount: number;
  totalLevels: number;
  overallBestMs: number | null;
  onSelectSolo: () => void;
  onSelectMultiplayer: () => void;
  onEditProfile: () => void;
}

export function ModeHub({
  profile,
  clearedCount,
  totalLevels,
  overallBestMs,
  onSelectSolo,
  onSelectMultiplayer,
  onEditProfile,
}: ModeHubProps) {
  return (
    <div className="pointer-events-auto relative z-20 flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-8">
      <div className="mb-6 text-center">
        <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#2c1a0d]/85">
          <span className="font-semibold text-[#1a1008]">{profile.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">Age {profile.age}</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onEditProfile}
            className="inline-flex items-center gap-1 font-medium underline underline-offset-2 hover:text-[#1a1008] cursor-pointer"
          >
            <Pencil className="h-3 w-3" />
            <span>Edit</span>
          </button>
        </div>

        <h1
          className="mt-2 font-display text-5xl font-extrabold leading-none tracking-tight text-[#1a1008] sm:text-7xl"
          style={{ textShadow: '0 2px 18px rgba(255,244,214,0.8)' }}
        >
          Pistol Duel
        </h1>
      </div>

      <div className="grid w-full max-w-2xl gap-4 sm:grid-cols-2">
        {/* Primary: Solo Levels */}
        <button
          type="button"
          onClick={onSelectSolo}
          className="group flex flex-col justify-between rounded-xl border border-amber-400/35 bg-[#160f0a]/92 p-6 text-left text-[#f8f1e5] shadow-[0_20px_44px_rgba(16,8,3,0.45)] backdrop-blur-md transition-transform duration-150 hover:-translate-y-0.5 hover:border-amber-400/70 cursor-pointer"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/18 text-amber-300">
              <Target className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight">Solo Levels</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#f8f1e5]/75">
              Beat {totalLevels} increasingly faster reaction targets to master the quick draw.
            </p>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-[#f6d19a]/12 pt-4 text-xs">
            <span className="font-mono tabular-nums text-amber-300">
              {clearedCount} / {totalLevels} cleared
              {overallBestMs !== null ? ` · Best ${formatShootTime(overallBestMs)}` : ''}
            </span>
            <ArrowRight className="h-4 w-4 text-amber-300 transition-transform group-hover:translate-x-0.5" />
          </div>
        </button>

        {/* Secondary Option: Multiplayer */}
        <button
          type="button"
          onClick={onSelectMultiplayer}
          className="group flex flex-col justify-between rounded-xl border border-[#f6d19a]/22 bg-[#160f0a]/88 p-6 text-left text-[#f8f1e5] shadow-[0_20px_44px_rgba(16,8,3,0.42)] backdrop-blur-md transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#f6d19a]/50 cursor-pointer"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#f8f1e5]/10 text-[#f8f1e5]">
              <Users className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight">Multiplayer</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#f8f1e5]/75">
              Optional head-to-head duel with a friend using a 4-digit room code.
            </p>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-[#f6d19a]/12 pt-4 text-xs">
            <span className="text-[#f8f1e5]/70">Create or join a room</span>
            <ArrowRight className="h-4 w-4 text-[#f8f1e5]/80 transition-transform group-hover:translate-x-0.5" />
          </div>
        </button>
      </div>
    </div>
  );
}
