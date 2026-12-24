import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { PlayerProfile } from '../../shared/types.ts';

interface IntroScreenProps {
  initialProfile: PlayerProfile | null;
  hasInviteRoom: boolean;
  onStart: (profile: PlayerProfile) => void;
}

export function IntroScreen({ initialProfile, hasInviteRoom, onStart }: IntroScreenProps) {
  const [name, setName] = useState(initialProfile?.name ?? '');
  const [age, setAge] = useState(initialProfile?.age ? String(initialProfile.age) : '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = name.replace(/\s+/g, ' ').trim().slice(0, 18);
    const parsedAge = Number.parseInt(age, 10);

    if (!cleanedName) {
      setError('Please enter your name.');
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge < 5 || parsedAge > 120) {
      setError('Please enter a valid age between 5 and 120.');
      return;
    }

    setError(null);
    onStart({ name: cleanedName, age: parsedAge });
  };

  return (
    <div className="pointer-events-auto relative z-20 flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-8">
      <div className="mb-7 max-w-lg text-center">
        <div className="text-xs font-semibold uppercase tracking-[0.22em] text-[#3a2210]/85">
          Quick-Draw Reaction Game
        </div>
        <h1
          className="mt-1 font-display text-6xl font-extrabold leading-none tracking-tight text-[#1a1008] sm:text-8xl"
          style={{ textShadow: '0 2px 20px rgba(255,244,214,0.82)' }}
        >
          Pistol Duel
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm font-medium leading-relaxed text-[#2c1a0d]/90 sm:text-base">
          Watch the signal, pull the trigger the instant DRAW appears, and beat the millisecond gun shoot timer at the top.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-xl border border-[#f6d19a]/24 bg-[#160f0a]/92 p-6 text-[#f8f1e5] shadow-[0_22px_50px_rgba(16,8,3,0.48)] backdrop-blur-md"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="intro-name" className="block text-xs font-medium text-[#f8f1e5]/75">
              Name
            </label>
            <input
              id="intro-name"
              type="text"
              autoFocus
              maxLength={18}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter your name"
              className="mt-1.5 w-full rounded-lg border border-[#f6d19a]/22 bg-[#251a12] px-3.5 py-2.5 text-sm font-medium text-[#f8f1e5] placeholder:text-[#f8f1e5]/35 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
            />
          </div>

          <div>
            <label htmlFor="intro-age" className="block text-xs font-medium text-[#f8f1e5]/75">
              Age
            </label>
            <input
              id="intro-age"
              type="number"
              min={5}
              max={120}
              inputMode="numeric"
              value={age}
              onChange={(e) => {
                setAge(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter your age"
              className="mt-1.5 w-full rounded-lg border border-[#f6d19a]/22 bg-[#251a12] px-3.5 py-2.5 font-mono text-sm font-medium tabular-nums text-[#f8f1e5] placeholder:font-sans placeholder:text-[#f8f1e5]/35 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-3 text-sm font-bold text-[#1a1008] transition-colors hover:bg-amber-400 cursor-pointer"
        >
          <span>{hasInviteRoom ? 'Start & Join Room' : 'Start Game'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
