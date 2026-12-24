import { useEffect, useRef, useState } from 'react';
import { Copy, Check, ArrowRight, ArrowLeft, Link2, Users } from 'lucide-react';
import type { BestOfOption, GunId, PlayerSlot, RoomSnapshot } from '../../shared/types.ts';
import { GUNS } from '../../shared/types.ts';
import { soundEngine } from '../lib/sound.ts';

interface MultiplayerMenuProps {
  playerName: string;
  initialCode: string;
  selectedGun: GunId;
  onSelectGun: (gunId: GunId) => void;
  connected: boolean;
  busy: boolean;
  error: string | null;
  onClearError: () => void;
  onCreateRoom: (bestOf: BestOfOption) => void;
  onJoinRoom: (code: string) => void;
  onBack: () => void;
}

export function MultiplayerMenu({
  playerName,
  initialCode,
  selectedGun,
  onSelectGun,
  connected,
  busy,
  error,
  onClearError,
  onCreateRoom,
  onJoinRoom,
  onBack,
}: MultiplayerMenuProps) {
  const [digits, setDigits] = useState<string[]>(() => {
    const clean = initialCode.replace(/\D/g, '').slice(0, 4);
    return [clean[0] ?? '', clean[1] ?? '', clean[2] ?? '', clean[3] ?? ''];
  });
  const [bestOf, setBestOf] = useState<BestOfOption>(5);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const clean = initialCode.replace(/\D/g, '').slice(0, 4);
    if (clean.length === 4) {
      setDigits([clean[0], clean[1], clean[2], clean[3]]);
    }
  }, [initialCode]);

  const codeString = digits.join('');

  const handleDigitChange = (idx: number, raw: string) => {
    onClearError();
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[idx] = '';
      setDigits(next);
      return;
    }
    if (cleaned.length > 1) {
      const slice = cleaned.slice(0, 4).split('');
      const next = ['', '', '', ''];
      slice.forEach((d, i) => {
        next[i] = d;
      });
      setDigits(next);
      inputRefs.current[Math.min(3, slice.length)]?.focus();
      return;
    }
    const next = [...digits];
    next[idx] = cleaned;
    setDigits(next);
    if (idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      const next = [...digits];
      next[idx - 1] = '';
      setDigits(next);
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    } else if (e.key === 'Enter' && codeString.length === 4) {
      onJoinRoom(codeString);
    }
  };

  return (
    <div className="pointer-events-auto relative z-20 flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-8">
      <div className="w-full max-w-md rounded-xl border border-[#f6d19a]/24 bg-[#160f0a]/92 p-6 text-[#f8f1e5] shadow-[0_22px_50px_rgba(16,8,3,0.48)] backdrop-blur-md">
        <div className="flex items-center justify-between gap-3 border-b border-[#f6d19a]/12 pb-4">
          <div>
            <h2 className="font-display text-3xl font-extrabold leading-none tracking-tight">
              Multiplayer
            </h2>
            <p className="mt-1 text-xs text-[#f8f1e5]/65">
              Playing as <span className="font-semibold text-[#f8f1e5]">{playerName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#f6d19a]/20 px-3 py-1.5 text-xs font-semibold text-[#f8f1e5]/85 hover:bg-[#2a1d14] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
        </div>

        {/* Gun Choice */}
        <div className="mt-4">
          <div className="text-xs text-[#f8f1e5]/75">Gun</div>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {GUNS.map((gun) => (
              <button
                key={gun.id}
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  onSelectGun(gun.id);
                  soundEngine.playGunshot(true, gun.id);
                }}
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                  selectedGun === gun.id
                    ? 'border-amber-400 bg-amber-500/18 text-amber-300'
                    : 'border-[#f6d19a]/15 bg-[#251a12] text-[#f8f1e5]/70 hover:text-[#f8f1e5]'
                }`}
              >
                {gun.name}
              </button>
            ))}
          </div>
        </div>

        {/* Match Format & Create */}
        <div className="mt-3.5 flex items-center justify-between text-xs">
          <span className="text-[#f8f1e5]/75">Match Length</span>
          <div className="flex rounded-lg border border-[#f6d19a]/15 bg-[#251a12] p-0.5">
            {([3, 5, 7] as BestOfOption[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setBestOf(opt)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  bestOf === opt
                    ? 'bg-amber-500 text-[#1a1008]'
                    : 'text-[#f8f1e5]/70 hover:text-[#f8f1e5]'
                }`}
              >
                Best of {opt}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onCreateRoom(bestOf)}
          disabled={!connected || busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-[#1a1008] transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
        >
          <Users className="h-4 w-4" />
          <span>{busy ? 'Opening Room...' : 'Create 4-Digit Room'}</span>
        </button>

        {/* Join via 4-Digit Code */}
        <div className="mt-5 border-t border-[#f6d19a]/12 pt-4">
          <div className="text-xs font-medium text-[#f8f1e5]/75">Join with 4-digit room code</div>
          <div className="mt-2 flex items-center gap-2">
            <div className="grid flex-1 grid-cols-4 gap-2">
              {digits.map((d, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  value={d}
                  aria-label={`Room code digit ${idx + 1}`}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className="h-11 w-full rounded-lg border border-[#f6d19a]/22 bg-[#251a12] text-center font-mono text-lg font-bold tabular-nums text-amber-300 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => onJoinRoom(codeString)}
              disabled={!connected || busy || codeString.length !== 4}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-[#f8f1e5] px-4 text-sm font-bold text-[#1a1008] transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <span>Join</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-xs font-medium text-red-300">
              {error}
            </p>
          )}
        </div>

        {!connected && (
          <p className="mt-3 text-center text-xs text-amber-300/80">
            Connecting to multiplayer server...
          </p>
        )}
      </div>
    </div>
  );
}

interface RoomWaitingLobbyProps {
  room: RoomSnapshot;
  mySlot: PlayerSlot;
  onSetReady: (ready: boolean) => void;
  onSetBestOf: (bestOf: BestOfOption) => void;
  onLeave: () => void;
}

export function RoomWaitingLobby({
  room,
  mySlot,
  onSetReady,
  onSetBestOf,
  onLeave,
}: RoomWaitingLobbyProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const me = room.players[mySlot];
  const other = room.players[mySlot === 0 ? 1 : 0];
  const bothPresent = Boolean(room.players[0]?.connected && room.players[1]?.connected);
  const isHost = mySlot === room.hostSlot;

  const copyCode = () => {
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyInviteLink = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <div className="pointer-events-auto relative z-20 flex h-full w-full items-center justify-center px-4">
      <div className="w-full max-w-md rounded-xl border border-[#f6d19a]/22 bg-[#160f0a]/92 p-5 text-[#f8f1e5] shadow-[0_22px_50px_rgba(16,8,3,0.48)] backdrop-blur-md sm:p-6">
        <div className="text-center">
          <div className="text-xs font-medium tracking-wider uppercase text-[#f8f1e5]/65">
            Share 4-Digit Room Code
          </div>
          <div className="mt-2 flex items-center justify-center gap-2">
            {room.code.split('').map((digit, i) => (
              <span
                key={i}
                className="flex h-14 w-12 items-center justify-center rounded-lg border border-amber-400/35 bg-[#261a11] font-mono text-3xl font-bold tabular-nums text-amber-300"
              >
                {digit}
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-center gap-4 text-xs font-medium">
            <button
              type="button"
              onClick={copyCode}
              className="inline-flex items-center gap-1.5 text-[#f8f1e5]/85 hover:text-amber-300 transition-colors cursor-pointer"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedCode ? 'Code Copied' : 'Copy Code'}</span>
            </button>
            <span aria-hidden="true" className="text-[#f8f1e5]/25">·</span>
            <button
              type="button"
              onClick={copyInviteLink}
              className="inline-flex items-center gap-1.5 text-[#f8f1e5]/85 hover:text-amber-300 transition-colors cursor-pointer"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Link2 className="h-3.5 w-3.5" />}
              <span>{copiedLink ? 'Link Copied' : 'Copy Invite Link'}</span>
            </button>
          </div>
        </div>

        {/* Player Slots */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#f6d19a]/12 pt-4">
          {([0, 1] as PlayerSlot[]).map((slot) => {
            const p = room.players[slot];
            const accent = slot === 0 ? '#3B82F6' : '#EF4444';
            return (
              <div
                key={slot}
                className="rounded-lg border border-[#f6d19a]/12 bg-[#231810] p-3"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: accent }} />
                  <span className="truncate text-sm font-semibold">
                    {p ? p.name : 'Waiting...'}
                  </span>
                </div>
                <div className="mt-1.5 text-xs text-[#f8f1e5]/65">
                  {!p
                    ? 'Open slot'
                    : !p.connected
                      ? 'Disconnected'
                      : p.ready
                        ? 'Ready to duel'
                        : 'Not ready'}
                </div>
              </div>
            );
          })}
        </div>

        {/* Match Length (Host editable) */}
        <div className="mt-4 flex items-center justify-between text-xs">
          <span className="text-[#f8f1e5]/70">Match Format</span>
          {isHost ? (
            <div className="flex rounded-lg bg-[#251a12] p-0.5">
              {([3, 5, 7] as BestOfOption[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onSetBestOf(opt)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                    room.bestOf === opt
                      ? 'bg-amber-500 text-[#1a1008]'
                      : 'text-[#f8f1e5]/65 hover:text-[#f8f1e5]'
                  }`}
                >
                  Best of {opt}
                </button>
              ))}
            </div>
          ) : (
            <span className="font-semibold text-amber-200">Best of {room.bestOf}</span>
          )}
        </div>

        {room.notice && (
          <p className="mt-3 text-center text-xs text-amber-200/85">{room.notice}</p>
        )}

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onLeave}
            className="rounded-lg border border-[#f6d19a]/20 px-4 py-2.5 text-sm font-semibold text-[#f8f1e5]/85 hover:bg-[#2a1d14] transition-colors cursor-pointer"
          >
            Leave
          </button>
          <button
            type="button"
            disabled={!bothPresent}
            onClick={() => onSetReady(!me?.ready)}
            className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
              me?.ready
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-amber-500 text-[#1a1008] hover:bg-amber-400'
            }`}
          >
            {!bothPresent
              ? 'Waiting for Rival...'
              : me?.ready
                ? other?.ready
                  ? 'Starting Duel...'
                  : 'Ready — Waiting for Rival'
                : 'Ready'}
          </button>
        </div>
      </div>
    </div>
  );
}
