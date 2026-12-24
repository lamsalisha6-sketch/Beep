export type PlayerSlot = 0 | 1;

export type RoomPhase =
  | 'LOBBY'
  | 'COUNTDOWN'
  | 'DUEL'
  | 'ROUND_OVER'
  | 'MATCH_OVER';

export type BestOfOption = 3 | 5 | 7;

export type GunId = 'revolver' | 'flintlock' | 'magnum';

export const ARENA_W = 1000;
export const ARENA_H = 560;
export const ARENA_PAD_X = 68;
export const ARENA_PAD_TOP = 92;
export const ARENA_PAD_BOTTOM = 62;
export const GUN_HIT_RADIUS = 36;
export const MAX_PLAYER_HP = 100;

export interface GunDef {
  id: GunId;
  name: string;
  style: string;
  soundLabel: string;
  smokeScale: number;
  recoilPx: number;
  damage: number;
  cooldownMs: number;
  bulletSpeed: number;
  moveSpeed: number;
  maxAmmo: number;
  reloadMs: number;
}

export const GUNS: GunDef[] = [
  {
    id: 'revolver',
    name: 'Six-Shooter',
    style: 'Balanced revolver',
    soundLabel: 'Crisp crack',
    smokeScale: 1.0,
    recoilPx: 14,
    damage: 25,
    cooldownMs: 390,
    bulletSpeed: 760,
    moveSpeed: 315,
    maxAmmo: 6,
    reloadMs: 1100,
  },
  {
    id: 'flintlock',
    name: 'Dueling Flintlock',
    style: 'High damage boom',
    soundLabel: 'Deep powder boom',
    smokeScale: 1.6,
    recoilPx: 20,
    damage: 50,
    cooldownMs: 680,
    bulletSpeed: 660,
    moveSpeed: 295,
    maxAmmo: 2,
    reloadMs: 1300,
  },
  {
    id: 'magnum',
    name: 'Snub Magnum',
    style: 'Fast heavy rounds',
    soundLabel: 'Sharp metallic snap',
    smokeScale: 1.25,
    recoilPx: 22,
    damage: 34,
    cooldownMs: 490,
    bulletSpeed: 920,
    moveSpeed: 285,
    maxAmmo: 4,
    reloadMs: 1200,
  },
];

export function getGunDef(gunId: GunId): GunDef {
  return GUNS.find((g) => g.id === gunId) ?? GUNS[0];
}

export interface PlayerProfile {
  name: string;
  age: number;
}

export interface SoloLevelDef {
  id: number;
  title: string;
  tier: string;
  bestOf: 1 | BestOfOption;
  botGun: GunId;
  botHp: number;
  botMoveSpeed: number;
  botFireIntervalMs: number;
  botAimSpreadDeg: number;
  botDodgeChance: number;
  /** Target time badge shown in level select (reflects typical clear speed/pace) */
  botReactionMs: number;
}

export interface SoloLevelProgress {
  levelId: number;
  cleared: boolean;
  bestShotMs: number | null;
}

export const SOLO_LEVELS: SoloLevelDef[] = [
  // Tier 1: Warmup (1-5)
  { id: 1, title: 'First Shot', tier: 'Warmup', bestOf: 1, botGun: 'revolver', botHp: 50, botMoveSpeed: 95, botFireIntervalMs: 1550, botAimSpreadDeg: 20, botDodgeChance: 0.05, botReactionMs: 920 },
  { id: 2, title: 'Dusty Trail', tier: 'Warmup', bestOf: 1, botGun: 'revolver', botHp: 60, botMoveSpeed: 112, botFireIntervalMs: 1420, botAimSpreadDeg: 18, botDodgeChance: 0.1, botReactionMs: 860 },
  { id: 3, title: 'Wooden Post', tier: 'Warmup', bestOf: 3, botGun: 'revolver', botHp: 68, botMoveSpeed: 128, botFireIntervalMs: 1320, botAimSpreadDeg: 16.5, botDodgeChance: 0.14, botReactionMs: 800 },
  { id: 4, title: 'Morning Sun', tier: 'Warmup', bestOf: 3, botGun: 'revolver', botHp: 75, botMoveSpeed: 142, botFireIntervalMs: 1240, botAimSpreadDeg: 15, botDodgeChance: 0.18, botReactionMs: 750 },
  { id: 5, title: 'Steady Aim', tier: 'Warmup', bestOf: 3, botGun: 'revolver', botHp: 82, botMoveSpeed: 155, botFireIntervalMs: 1160, botAimSpreadDeg: 14, botDodgeChance: 0.22, botReactionMs: 700 },

  // Tier 2: Frontier (6-10)
  { id: 6, title: 'Town Bell', tier: 'Frontier', bestOf: 3, botGun: 'revolver', botHp: 88, botMoveSpeed: 170, botFireIntervalMs: 1080, botAimSpreadDeg: 12.5, botDodgeChance: 0.26, botReactionMs: 650 },
  { id: 7, title: 'Dry Creek', tier: 'Frontier', bestOf: 3, botGun: 'revolver', botHp: 94, botMoveSpeed: 182, botFireIntervalMs: 1010, botAimSpreadDeg: 11.5, botDodgeChance: 0.3, botReactionMs: 610 },
  { id: 8, title: 'Twin Gate', tier: 'Frontier', bestOf: 3, botGun: 'flintlock', botHp: 96, botMoveSpeed: 192, botFireIntervalMs: 1120, botAimSpreadDeg: 10.5, botDodgeChance: 0.34, botReactionMs: 575 },
  { id: 9, title: 'Iron Rail', tier: 'Frontier', bestOf: 3, botGun: 'revolver', botHp: 100, botMoveSpeed: 205, botFireIntervalMs: 930, botAimSpreadDeg: 9.8, botDodgeChance: 0.38, botReactionMs: 540 },
  { id: 10, title: 'West Wind', tier: 'Frontier', bestOf: 3, botGun: 'flintlock', botHp: 104, botMoveSpeed: 215, botFireIntervalMs: 1030, botAimSpreadDeg: 9, botDodgeChance: 0.42, botReactionMs: 505 },

  // Tier 3: Sharpshooter (11-15)
  { id: 11, title: 'Canyon Echo', tier: 'Sharpshooter', bestOf: 3, botGun: 'revolver', botHp: 108, botMoveSpeed: 226, botFireIntervalMs: 850, botAimSpreadDeg: 8.2, botDodgeChance: 0.46, botReactionMs: 470 },
  { id: 12, title: 'Long Shadow', tier: 'Sharpshooter', bestOf: 3, botGun: 'magnum', botHp: 110, botMoveSpeed: 234, botFireIntervalMs: 910, botAimSpreadDeg: 7.5, botDodgeChance: 0.5, botReactionMs: 440 },
  { id: 13, title: 'Copper Sight', tier: 'Sharpshooter', bestOf: 3, botGun: 'flintlock', botHp: 115, botMoveSpeed: 242, botFireIntervalMs: 940, botAimSpreadDeg: 7, botDodgeChance: 0.53, botReactionMs: 415 },
  { id: 14, title: 'Midday Heat', tier: 'Sharpshooter', bestOf: 3, botGun: 'magnum', botHp: 118, botMoveSpeed: 250, botFireIntervalMs: 840, botAimSpreadDeg: 6.4, botDodgeChance: 0.56, botReactionMs: 390 },
  { id: 15, title: 'Quick Spark', tier: 'Sharpshooter', bestOf: 3, botGun: 'revolver', botHp: 122, botMoveSpeed: 258, botFireIntervalMs: 740, botAimSpreadDeg: 5.8, botDodgeChance: 0.6, botReactionMs: 365 },

  // Tier 4: Outlaw (16-20)
  { id: 16, title: 'Red Mesa', tier: 'Outlaw', bestOf: 5, botGun: 'magnum', botHp: 124, botMoveSpeed: 266, botFireIntervalMs: 780, botAimSpreadDeg: 5.2, botDodgeChance: 0.63, botReactionMs: 342 },
  { id: 17, title: 'Silver Spur', tier: 'Outlaw', bestOf: 5, botGun: 'flintlock', botHp: 128, botMoveSpeed: 274, botFireIntervalMs: 830, botAimSpreadDeg: 4.8, botDodgeChance: 0.66, botReactionMs: 320 },
  { id: 18, title: 'Dead Silence', tier: 'Outlaw', bestOf: 5, botGun: 'magnum', botHp: 132, botMoveSpeed: 282, botFireIntervalMs: 720, botAimSpreadDeg: 4.3, botDodgeChance: 0.7, botReactionMs: 300 },
  { id: 19, title: 'Ghost Town', tier: 'Outlaw', bestOf: 5, botGun: 'revolver', botHp: 135, botMoveSpeed: 290, botFireIntervalMs: 640, botAimSpreadDeg: 3.9, botDodgeChance: 0.73, botReactionMs: 282 },
  { id: 20, title: 'Black Powder', tier: 'Outlaw', bestOf: 5, botGun: 'flintlock', botHp: 140, botMoveSpeed: 296, botFireIntervalMs: 740, botAimSpreadDeg: 3.5, botDodgeChance: 0.76, botReactionMs: 266 },

  // Tier 5: Legend (21-25)
  { id: 21, title: 'Hair Trigger', tier: 'Legend', bestOf: 5, botGun: 'magnum', botHp: 142, botMoveSpeed: 302, botFireIntervalMs: 660, botAimSpreadDeg: 3.1, botDodgeChance: 0.8, botReactionMs: 252 },
  { id: 22, title: 'Last Stand', tier: 'Legend', bestOf: 5, botGun: 'revolver', botHp: 146, botMoveSpeed: 308, botFireIntervalMs: 575, botAimSpreadDeg: 2.7, botDodgeChance: 0.83, botReactionMs: 240 },
  { id: 23, title: 'Blind Flash', tier: 'Legend', bestOf: 5, botGun: 'magnum', botHp: 150, botMoveSpeed: 314, botFireIntervalMs: 615, botAimSpreadDeg: 2.3, botDodgeChance: 0.86, botReactionMs: 228 },
  { id: 24, title: 'Final Bell', tier: 'Legend', bestOf: 5, botGun: 'flintlock', botHp: 155, botMoveSpeed: 320, botFireIntervalMs: 665, botAimSpreadDeg: 1.9, botDodgeChance: 0.89, botReactionMs: 218 },
  { id: 25, title: 'High Noon', tier: 'Legend', bestOf: 5, botGun: 'magnum', botHp: 160, botMoveSpeed: 326, botFireIntervalMs: 540, botAimSpreadDeg: 1.4, botDodgeChance: 0.92, botReactionMs: 205 },
];

export interface BulletSnapshot {
  id: number;
  owner: PlayerSlot;
  gunId: GunId;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface HitEvent {
  id: number;
  targetSlot: PlayerSlot;
  x: number;
  y: number;
  damage: number;
}

export interface PlayerSnapshot {
  slot: PlayerSlot;
  name: string;
  gunId: GunId;
  connected: boolean;
  ready: boolean;
  score: number;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  x: number;
  y: number;
  angle: number;
  eliminations: number;
  shotsFired: number;
  shotsHit: number;
  /** First shot reaction time in ms for the current round */
  firstShotMs: number | null;
  fastestShotMs: number | null;
  lastShotMs: number | null;
}

export interface RoundRecord {
  roundNumber: number;
  winnerSlot: PlayerSlot | null;
  durationMs: number;
  p0HpLeft: number;
  p1HpLeft: number;
  p0FirstShotMs: number | null;
  p1FirstShotMs: number | null;
}

export interface RoomSnapshot {
  code: string;
  phase: RoomPhase;
  bestOf: 1 | BestOfOption;
  targetWins: number;
  roundNumber: number;
  hostSlot: PlayerSlot;
  players: [PlayerSnapshot | null, PlayerSnapshot | null];
  roundWinnerSlot: PlayerSlot | null;
  roundDurationMs: number;
  matchWinnerSlot: PlayerSlot | null;
  history: RoundRecord[];
  countdownLeft: number; // 3, 2, 1, 0
  roundId: number;
  pausedForDisconnect: boolean;
  notice: string | null;
}

export interface ArenaTickPayload {
  roundId: number;
  elapsedMs: number;
  players: [
    {
      slot: PlayerSlot;
      x: number;
      y: number;
      angle: number;
      hp: number;
      maxHp: number;
      ammo: number;
      maxAmmo: number;
      reloading: boolean;
      gunId: GunId;
      firstShotMs: number | null;
      lastShotMs: number | null;
    } | null,
    {
      slot: PlayerSlot;
      x: number;
      y: number;
      angle: number;
      hp: number;
      maxHp: number;
      ammo: number;
      maxAmmo: number;
      reloading: boolean;
      gunId: GunId;
      firstShotMs: number | null;
      lastShotMs: number | null;
    } | null,
  ];
  bullets: BulletSnapshot[];
  hits: HitEvent[];
}

export type ClientMessage =
  | { type: 'create_room'; name: string; gunId: GunId; sessionId: string; bestOf?: BestOfOption }
  | { type: 'join_room'; code: string; name: string; gunId: GunId; sessionId: string }
  | { type: 'leave_room' }
  | { type: 'set_gun'; gunId: GunId }
  | { type: 'set_best_of'; bestOf: BestOfOption }
  | { type: 'set_ready'; ready: boolean }
  | { type: 'input'; roundId: number; x: number; y: number; angle: number }
  | { type: 'fire'; roundId: number; angle: number }
  | { type: 'reload'; roundId: number };

export type ServerMessage =
  | { type: 'connected'; sessionId: string }
  | { type: 'room_joined'; slot: PlayerSlot; room: RoomSnapshot }
  | { type: 'room_update'; room: RoomSnapshot }
  | { type: 'arena_tick'; data: ArenaTickPayload }
  | { type: 'shot_fired'; slot: PlayerSlot; gunId: GunId; shotTimeMs: number | null; x: number; y: number; angle: number; roundId: number }
  | { type: 'left_room' }
  | { type: 'error'; message: string; code?: string };

export const ROUND_OVER_DURATION_MS = 2600;
