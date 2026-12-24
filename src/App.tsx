import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ArenaTickPayload,
  BestOfOption,
  GunId,
  PlayerProfile,
  PlayerSlot,
  RoomSnapshot,
} from '../shared/types.ts';
import { SOLO_LEVELS } from '../shared/types.ts';
import { DuelArena, type ArenaShotVisual } from './components/DuelArena.tsx';
import { IntroScreen } from './components/IntroScreen.tsx';
import { LevelSelect } from './components/LevelSelect.tsx';
import { MultiplayerMenu, RoomWaitingLobby } from './components/LobbyOverlay.tsx';
import { MatchSummaryModal } from './components/MatchSummaryModal.tsx';
import { ModeHub } from './components/ModeHub.tsx';
import { TopShootTimeHud, type LiveHudStats } from './components/TopShootTimeHud.tsx';
import { useMultiplayerDuel } from './hooks/useMultiplayerDuel.ts';
import { useSoloLevels } from './hooks/useSoloLevels.ts';
import { soundEngine } from './lib/sound.ts';

const PROFILE_STORAGE_KEY = 'pistol_duel_profile_v1';
const GUN_STORAGE_KEY = 'pistol_duel_gun_v1';

type Screen = 'INTRO' | 'HUB' | 'LEVEL_SELECT' | 'SOLO_PLAY' | 'MP_MENU' | 'MP_PLAY';

const INITIAL_HUD: LiveHudStats = {
  elapsedMs: 0,
  p0Hp: 100,
  p0MaxHp: 100,
  p0Ammo: 6,
  p0MaxAmmo: 6,
  p0Reloading: false,
  p0FirstShotMs: null,
  p1Hp: 100,
  p1MaxHp: 100,
  p1Ammo: 6,
  p1MaxAmmo: 6,
  p1Reloading: false,
  p1FirstShotMs: null,
};

function loadProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (typeof parsed.name === 'string' && parsed.name.trim() && typeof parsed.age === 'number') {
      return { name: parsed.name.trim().slice(0, 18), age: parsed.age };
    }
    return null;
  } catch {
    return null;
  }
}

function saveProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

function loadGun(): GunId {
  try {
    const saved = localStorage.getItem(GUN_STORAGE_KEY);
    if (saved === 'revolver' || saved === 'flintlock' || saved === 'magnum') return saved;
    return 'revolver';
  } catch {
    return 'revolver';
  }
}

function getInitialRoomCodeFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = (params.get('room') || '').replace(/\D/g, '').slice(0, 4);
    return code.length === 4 ? code : '';
  } catch {
    return '';
  }
}

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile | null>(loadProfile);
  const [selectedGun, setSelectedGun] = useState<GunId>(loadGun);
  const [screen, setScreen] = useState<Screen>('INTRO');
  const [muted, setMuted] = useState(false);
  const [liveStats, setLiveStats] = useState<LiveHudStats>(INITIAL_HUD);
  const [initialCode] = useState<string>(getInitialRoomCodeFromUrl);

  const arenaRef = useRef<ArenaTickPayload | null>(null);
  const shotEventRef = useRef<ArenaShotVisual[]>([]);
  const mySlotRef = useRef<PlayerSlot | null>(null);
  const screenRef = useRef(screen);
  const lastHudSyncRef = useRef(0);
  const activeRoundIdRef = useRef(0);

  screenRef.current = screen;

  const handleArenaTick = useCallback((data: ArenaTickPayload) => {
    arenaRef.current = data;
    const now = performance.now();
    // Throttle top HUD React state updates smoothly (~18Hz) while canvas & guns run at full 60FPS!
    if (now - lastHudSyncRef.current >= 55) {
      lastHudSyncRef.current = now;
      const p0 = data.players[0];
      const p1 = data.players[1];
      setLiveStats({
        elapsedMs: data.elapsedMs,
        p0Hp: p0?.hp ?? 0,
        p0MaxHp: p0?.maxHp ?? 100,
        p0Ammo: p0?.ammo ?? 0,
        p0MaxAmmo: p0?.maxAmmo ?? 6,
        p0Reloading: Boolean(p0?.reloading),
        p0FirstShotMs: p0?.firstShotMs ?? null,
        p1Hp: p1?.hp ?? 0,
        p1MaxHp: p1?.maxHp ?? 100,
        p1Ammo: p1?.ammo ?? 0,
        p1MaxAmmo: p1?.maxAmmo ?? 6,
        p1Reloading: Boolean(p1?.reloading),
        p1FirstShotMs: p1?.firstShotMs ?? null,
      });
    }
  }, []);

  const handleShotFired = useCallback(
    (slot: PlayerSlot, gunId: GunId, x: number, y: number, angle: number, _shotTimeMs: number | null) => {
      shotEventRef.current.push({
        slot,
        gunId,
        x,
        y,
        angle,
        at: performance.now(),
      });
      soundEngine.playGunshot(slot === mySlotRef.current, gunId);
    },
    []
  );

  const handleRoomPhaseChange = useCallback((room: RoomSnapshot, prevPhase: RoomSnapshot['phase'] | null) => {
    activeRoundIdRef.current = room.roundId;
    if (prevPhase === room.phase) {
      if (room.phase === 'COUNTDOWN') {
        soundEngine.playIntroReady();
      }
      return;
    }

    if (room.phase === 'COUNTDOWN') {
      arenaRef.current = null;
      shotEventRef.current = [];
      const p0 = room.players[0];
      const p1 = room.players[1];
      setLiveStats({
        elapsedMs: 0,
        p0Hp: p0?.hp ?? 100,
        p0MaxHp: p0?.maxHp ?? 100,
        p0Ammo: p0?.ammo ?? 6,
        p0MaxAmmo: p0?.maxAmmo ?? 6,
        p0Reloading: false,
        p0FirstShotMs: null,
        p1Hp: p1?.hp ?? 100,
        p1MaxHp: p1?.maxHp ?? 100,
        p1Ammo: p1?.ammo ?? 6,
        p1MaxAmmo: p1?.maxAmmo ?? 6,
        p1Reloading: false,
        p1FirstShotMs: null,
      });
      soundEngine.playIntroReady();
    } else if (room.phase === 'DUEL') {
      soundEngine.playDrawBell();
    } else if (room.phase === 'ROUND_OVER') {
      soundEngine.stopStandoffTick();
      if (room.roundWinnerSlot !== null) {
        soundEngine.playRoundResult(room.roundWinnerSlot === mySlotRef.current);
      }
    } else if (room.phase === 'LOBBY' || room.phase === 'MATCH_OVER') {
      soundEngine.stopStandoffTick();
      arenaRef.current = null;
      shotEventRef.current = [];
    }
  }, []);

  const mp = useMultiplayerDuel({
    onShotFired: handleShotFired,
    onRoomPhaseChange: handleRoomPhaseChange,
    onArenaTick: handleArenaTick,
  });

  const solo = useSoloLevels({
    onShotFired: handleShotFired,
    onRoomPhaseChange: handleRoomPhaseChange,
    onArenaTick: handleArenaTick,
  });

  const activeRoom =
    screen === 'MP_PLAY' ? mp.room : screen === 'SOLO_PLAY' ? solo.room : null;
  const mySlot: PlayerSlot | null =
    screen === 'MP_PLAY' ? mp.mySlot : screen === 'SOLO_PLAY' ? 0 : null;
  mySlotRef.current = mySlot;

  const handleSelectGun = (gunId: GunId) => {
    setSelectedGun(gunId);
    try {
      localStorage.setItem(GUN_STORAGE_KEY, gunId);
    } catch {
      // ignore
    }
    if (screen === 'MP_PLAY' && mp.room) {
      mp.setGun(gunId);
    }
  };

  useEffect(() => {
    if (mp.room && screen === 'MP_MENU') {
      setScreen('MP_PLAY');
    }
  }, [mp.room, screen]);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (screen === 'MP_PLAY' && mp.room?.code) {
        url.searchParams.set('room', mp.room.code);
        window.history.replaceState({}, '', url.toString());
      } else if (screen !== 'INTRO' && screen !== 'MP_MENU' && !initialCode && url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore
    }
  }, [screen, mp.room?.code, initialCode]);

  const handleIntroStart = (nextProfile: PlayerProfile) => {
    soundEngine.unlock();
    setProfile(nextProfile);
    saveProfile(nextProfile);
    setScreen(initialCode ? 'MP_MENU' : 'HUB');
  };

  const handleSelectLevel = (levelId: number) => {
    soundEngine.unlock();
    setScreen('SOLO_PLAY');
    solo.startLevel(levelId, profile?.name ?? 'Player', selectedGun);
  };

  const handleCreateRoom = (bestOf: BestOfOption) => {
    soundEngine.unlock();
    mp.createRoom(profile?.name ?? 'Player', selectedGun, bestOf);
  };

  const handleJoinRoom = (code: string) => {
    soundEngine.unlock();
    mp.joinRoom(code, profile?.name ?? 'Player', selectedGun);
  };

  const handleLeaveActiveMatch = () => {
    soundEngine.stopStandoffTick();
    arenaRef.current = null;
    shotEventRef.current = [];
    if (screen === 'SOLO_PLAY') {
      solo.leaveLevel();
      setScreen('LEVEL_SELECT');
    } else if (screen === 'MP_PLAY') {
      mp.leaveRoom();
      setScreen('HUB');
    }
  };

  const handleMoveInput = useCallback(
    (x: number, y: number, angle: number) => {
      if (screenRef.current === 'MP_PLAY') {
        mp.sendInput(activeRoundIdRef.current, x, y, angle);
      } else if (screenRef.current === 'SOLO_PLAY') {
        solo.updatePlayerInput(x, y, angle);
      }
    },
    [mp, solo]
  );

  const handleFire = useCallback(
    (angle: number) => {
      soundEngine.unlock();
      if (screenRef.current === 'MP_PLAY') {
        mp.sendFire(activeRoundIdRef.current, angle);
      } else if (screenRef.current === 'SOLO_PLAY') {
        solo.playerFire(angle);
      }
    },
    [mp, solo]
  );

  const handleReload = useCallback(() => {
    if (screenRef.current === 'MP_PLAY') {
      mp.sendReload(activeRoundIdRef.current);
    } else if (screenRef.current === 'SOLO_PLAY') {
      solo.playerReload();
    }
  }, [mp, solo]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  return (
    <main className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#160f0a]">
      {/* Prominent Gun Shoot Time + HP + Ammo HUD at top (upside) */}
      {activeRoom && (
        <TopShootTimeHud
          room={activeRoom}
          mySlot={mySlot}
          liveStats={liveStats}
          soloLevel={screen === 'SOLO_PLAY' ? solo.activeLevel : null}
          muted={muted}
          onToggleMute={handleToggleMute}
          onLeave={handleLeaveActiveMatch}
        />
      )}

      {/* Free-Moving Standalone Gun Arena */}
      <div className="relative min-h-0 flex-1">
        <DuelArena
          room={activeRoom}
          mySlot={mySlot}
          selectedGun={selectedGun}
          arenaRef={arenaRef}
          shotEventRef={shotEventRef}
          onMoveInput={handleMoveInput}
          onFire={handleFire}
          onReload={handleReload}
        >
          {screen === 'INTRO' && (
            <IntroScreen
              initialProfile={profile}
              hasInviteRoom={Boolean(initialCode)}
              onStart={handleIntroStart}
            />
          )}

          {screen === 'HUB' && profile && (
            <ModeHub
              profile={profile}
              clearedCount={solo.clearedCount}
              totalLevels={SOLO_LEVELS.length}
              overallBestMs={solo.overallBestMs}
              onSelectSolo={() => setScreen('LEVEL_SELECT')}
              onSelectMultiplayer={() => setScreen('MP_MENU')}
              onEditProfile={() => setScreen('INTRO')}
            />
          )}

          {screen === 'LEVEL_SELECT' && (
            <LevelSelect
              progress={solo.progress}
              unlockedMaxLevel={solo.unlockedMaxLevel}
              selectedGun={selectedGun}
              onSelectGun={handleSelectGun}
              onSelectLevel={handleSelectLevel}
              onBack={() => setScreen('HUB')}
            />
          )}

          {screen === 'MP_MENU' && (
            <MultiplayerMenu
              playerName={profile?.name ?? 'Player'}
              initialCode={initialCode}
              selectedGun={selectedGun}
              onSelectGun={handleSelectGun}
              connected={mp.connected}
              busy={mp.busy}
              error={mp.error}
              onClearError={mp.clearError}
              onCreateRoom={handleCreateRoom}
              onJoinRoom={handleJoinRoom}
              onBack={() => setScreen('HUB')}
            />
          )}

          {screen === 'MP_PLAY' && activeRoom && activeRoom.phase === 'LOBBY' && mySlot !== null && (
            <RoomWaitingLobby
              room={activeRoom}
              mySlot={mySlot}
              onSetReady={mp.setReady}
              onSetBestOf={mp.setBestOf}
              onLeave={handleLeaveActiveMatch}
            />
          )}

          {activeRoom && activeRoom.phase === 'MATCH_OVER' && mySlot !== null && (
            <MatchSummaryModal
              room={activeRoom}
              mySlot={mySlot}
              soloLevel={screen === 'SOLO_PLAY' ? solo.activeLevel : null}
              onNextLevel={
                screen === 'SOLO_PLAY' && solo.activeLevel && solo.activeLevel.id < SOLO_LEVELS.length
                  ? () => handleSelectLevel(solo.activeLevel!.id + 1)
                  : undefined
              }
              onRematch={() => {
                if (screen === 'SOLO_PLAY') {
                  solo.retryLevel();
                } else {
                  const me = activeRoom.players[mySlot];
                  mp.setReady(!me?.ready);
                }
              }}
              onLeave={handleLeaveActiveMatch}
            />
          )}
        </DuelArena>
      </div>
    </main>
  );
}
