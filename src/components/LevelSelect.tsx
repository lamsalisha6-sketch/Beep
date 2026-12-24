import { ArrowLeft, Check, Lock, Volume2 } from 'lucide-react';
import type { GunId, SoloLevelProgress } from '../../shared/types.ts';
import { GUNS, SOLO_LEVELS } from '../../shared/types.ts';
import { formatShootTime } from '../lib/format.ts';
import { soundEngine } from '../lib/sound.ts';
import { GunVisual } from './GunVisual.tsx';

interface LevelSelectProps {
  progress: Record<number, SoloLevelProgress>;
  unlockedMaxLevel: number;
  selectedGun: GunId;
  onSelectGun: (gunId: GunId) => void;
  onSelectLevel: (levelId: number) => void;
  onBack: () => void;
}

const TIERS = ['Warmup', 'Frontier', 'Sharpshooter', 'Outlaw', 'Legend'];

export function LevelSelect({
  progress,
  unlockedMaxLevel,
  selectedGun,
  onSelectGun,
  onSelectLevel,
  onBack,
}: LevelSelectProps) {
  const handlePickGun = (gunId: GunId) => {
    soundEngine.unlock();
    onSelectGun(gunId);
    soundEngine.playGunshot(true, gunId);
  };

  return (
    <div className="pointer-events-auto relative z-20 flex h-full w-full flex-col items-center justify-start overflow-y-auto px-4 py-5 sm:py-7">
      <div className="w-full max-w-4xl rounded-xl border border-[#f6d19a]/24 bg-[#160f0a]/92 p-5 text-[#f8f1e5] shadow-[0_24px_56px_rgba(16,8,3,0.5)] backdrop-blur-md sm:p-6">
        <div className="flex items-center justify-between gap-4 border-b border-[#f6d19a]/12 pb-4">
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Solo Levels
            </h2>
            <p className="mt-0.5 text-xs text-[#f8f1e5]/70 sm:text-sm">
              Choose your gun and eliminate increasingly smarter bots across 25 levels.
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#f6d19a]/20 px-3 py-2 text-xs font-semibold text-[#f8f1e5]/85 hover:bg-[#2a1d14] transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
        </div>

        {/* 3-Gun Selector with Damage, Ammo & Sound Preview */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs text-[#f8f1e5]/70">
            <span className="font-medium">Choose Your Gun (click to preview sound)</span>
            <span className="inline-flex items-center gap-1 text-amber-300/85">
              <Volume2 className="h-3.5 w-3.5" />
              <span>Sound enabled</span>
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {GUNS.map((gun) => {
              const active = selectedGun === gun.id;
              return (
                <button
                  key={gun.id}
                  type="button"
                  onClick={() => handlePickGun(gun.id)}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-500/14'
                      : 'border-[#f6d19a]/15 bg-[#221710] hover:border-[#f6d19a]/40'
                  }`}
                >
                  <div className="shrink-0">
                    <GunVisual gunId={gun.id} slot={0} compact />
                  </div>
                  <div className="min-w-0">
                    <div className={`truncate text-sm font-semibold ${active ? 'text-amber-300' : 'text-[#f8f1e5]'}`}>
                      {gun.name}
                    </div>
                    <div className="truncate font-mono text-[11px] tabular-nums text-[#f8f1e5]/70">
                      {gun.damage} dmg · {gun.maxAmmo} ammo
                    </div>
                    <div className="truncate text-[10px] text-[#f8f1e5]/55">
                      {gun.soundLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 25 Levels grouped by difficulty tier */}
        <div className="mt-5 max-h-[52vh] space-y-5 overflow-y-auto pr-1">
          {TIERS.map((tier) => {
            const tierLevels = SOLO_LEVELS.filter((l) => l.tier === tier);
            return (
              <section key={tier}>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <h3 className="font-semibold tracking-wide text-amber-300/90">{tier}</h3>
                  <span className="font-mono text-[11px] tabular-nums text-[#f8f1e5]/50">
                    Levels {tierLevels[0].id}–{tierLevels[tierLevels.length - 1].id}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {tierLevels.map((level) => {
                    const entry = progress[level.id];
                    const unlocked = level.id <= unlockedMaxLevel;
                    const cleared = Boolean(entry?.cleared);

                    return (
                      <button
                        key={level.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onSelectLevel(level.id)}
                        className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition-all ${
                          unlocked
                            ? cleared
                              ? 'border-emerald-500/45 bg-[#1f2219]/90 hover:border-emerald-400 cursor-pointer'
                              : 'border-amber-400/35 bg-[#241911] hover:border-amber-400 cursor-pointer'
                            : 'border-[#f6d19a]/10 bg-[#1d140d]/60 opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold tabular-nums text-[#f8f1e5]/80">
                            L{level.id}
                          </span>
                          {cleared ? (
                            <Check className="h-3.5 w-3.5 text-emerald-300" />
                          ) : !unlocked ? (
                            <Lock className="h-3.5 w-3.5 text-[#f8f1e5]/45" />
                          ) : null}
                        </div>

                        <div className="mt-1.5">
                          <div className="truncate text-xs font-semibold text-[#f8f1e5]">
                            {level.title}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] tabular-nums text-amber-300/90">
                            {level.botHp} HP · {level.botGun}
                          </div>
                        </div>

                        <div className="mt-1.5 border-t border-[#f6d19a]/10 pt-1 text-[10px] font-mono tabular-nums text-[#f8f1e5]/55">
                          {entry?.bestShotMs != null
                            ? `Best ${formatShootTime(entry.bestShotMs)}`
                            : `Bo${level.bestOf}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
