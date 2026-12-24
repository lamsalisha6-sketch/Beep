import type { GunId, PlayerSlot } from '../../shared/types.ts';

interface GunVisualProps {
  gunId: GunId;
  slot?: PlayerSlot;
  compact?: boolean;
}

export function GunVisual({ gunId, slot = 0, compact = false }: GunVisualProps) {
  const accent = slot === 0 ? '#3B82F6' : '#EF4444';

  if (compact) {
    return (
      <div className="relative h-11 w-20 select-none">
        <svg viewBox="0 0 210 110" className="h-full w-full overflow-visible" aria-hidden="true">
          <GunArtwork gunId={gunId} accent={accent} />
        </svg>
      </div>
    );
  }

  return (
    <svg viewBox="0 0 210 110" className="h-full w-full overflow-visible drop-shadow-[0_4px_10px_rgba(16,8,3,0.52)]" aria-hidden="true">
      <GunArtwork gunId={gunId} accent={accent} />
    </svg>
  );
}

export function getGunMuzzleSvgPos(gunId: GunId): { x: number; y: number } {
  if (gunId === 'flintlock') return { x: 196, y: 39 };
  if (gunId === 'magnum') return { x: 186, y: 36 };
  return { x: 188, y: 36 };
}

export function GunArtwork({ gunId, accent }: { gunId: GunId; accent: string }) {
  if (gunId === 'flintlock') {
    return (
      <g>
        <path
          d="M24 96 C26 70 46 48 80 46 L160 44 L160 54 L80 56 C58 58 46 74 44 96 C42 103 24 103 24 96 Z"
          fill="#5C3118"
          stroke="#170E08"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path d="M22 92 C23 102 44 104 45 93 L38 89 C34 94 28 94 22 92 Z" fill="#D4A23A" stroke="#170E08" strokeWidth="2.6" />
        <path d="M64 56 C64 74 88 74 90 56" fill="none" stroke="#D4A23A" strokeWidth="3.5" />
        <rect x="64" y="42" width="38" height="14" rx="5" fill="#C99733" stroke="#170E08" strokeWidth="2.6" />
        <path d="M74 42 L68 22 L80 26 L82 40 Z" fill="#475569" stroke="#0F172A" strokeWidth="2.6" strokeLinejoin="round" />
        <path
          d="M84 32 L192 31 L195 29 L195 49 L192 47 L84 46 Z"
          fill="#64748B"
          stroke="#0F172A"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <rect x="116" y="31" width="7" height="17" fill="#D4A23A" stroke="#170E08" strokeWidth="1.8" />
        <rect x="154" y="31" width="7" height="17" fill="#D4A23A" stroke="#170E08" strokeWidth="1.8" />
        <line x1="94" y1="51" x2="184" y2="51" stroke="#3B2314" strokeWidth="3" strokeLinecap="round" />
        <circle cx="52" cy="60" r="4" fill={accent} stroke="#170E08" strokeWidth="1.5" />
      </g>
    );
  }

  if (gunId === 'magnum') {
    return (
      <g>
        <path
          d="M34 52 L24 98 C24 102 36 104 46 101 L58 58 Z"
          fill="#1E293B"
          stroke="#090D16"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path d="M62 56 L66 72 L86 72 L88 56" fill="none" stroke="#0F172A" strokeWidth="3.5" strokeLinejoin="round" />
        <path
          d="M42 32 L106 30 L108 58 L46 58 Z"
          fill="#CBD5E1"
          stroke="#0F172A"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <rect x="60" y="31" width="36" height="23" rx="3" fill="#94A3B8" stroke="#0F172A" strokeWidth="2.8" />
        <path d="M44 33 L36 18 L48 22 L52 32 Z" fill="#64748B" stroke="#0F172A" strokeWidth="2.6" strokeLinejoin="round" />
        <rect x="104" y="25" width="80" height="27" rx="2" fill="#CBD5E1" stroke="#0F172A" strokeWidth="3" />
        <rect x="114" y="27" width="12" height="5" fill="#1E293B" />
        <rect x="134" y="27" width="12" height="5" fill="#1E293B" />
        <rect x="154" y="27" width="12" height="5" fill="#1E293B" />
        <path d="M174 25 L181 16 L184 25 Z" fill="#EF4444" stroke="#0F172A" strokeWidth="1.6" />
        <line x1="108" y1="38" x2="180" y2="38" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="2.4" />
        <circle cx="43" cy="79" r="4" fill={accent} stroke="#0F172A" strokeWidth="1.4" />
      </g>
    );
  }

  return (
    <g>
      <path
        d="M36 52 L22 96 C21 100 28 103 36 101 L48 96 L58 58 Z"
        fill="#6E3B1E"
        stroke="#170E08"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M62 56 C62 72 80 72 82 56" fill="none" stroke="#170E08" strokeWidth="3.5" />
      <path
        d="M44 38 L94 34 L102 56 L50 58 Z"
        fill="#475569"
        stroke="#0F172A"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <rect x="61" y="34" width="29" height="20" rx="4" fill="#64748B" stroke="#0F172A" strokeWidth="2.8" />
      <path d="M46 38 L37 22 L47 26 L54 36 Z" fill="#334155" stroke="#0F172A" strokeWidth="2.6" strokeLinejoin="round" />
      <rect x="94" y="30" width="90" height="14" rx="2" fill="#475569" stroke="#0F172A" strokeWidth="2.8" />
      <rect x="95" y="44" width="60" height="7" rx="2" fill="#334155" stroke="#0F172A" strokeWidth="2.2" />
      <line x1="98" y1="34" x2="178" y2="34" stroke="#E2E8F0" strokeOpacity="0.65" strokeWidth="2" />
      <path d="M174 30 L179 19 L183 30 Z" fill="#0F172A" />
      <circle cx="42" cy="76" r="4" fill={accent} stroke="#0F172A" strokeWidth="1.4" />
    </g>
  );
}
