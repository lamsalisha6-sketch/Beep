import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ArenaTickPayload,
  BestOfOption,
  ClientMessage,
  GunId,
  PlayerSlot,
  RoomSnapshot,
  ServerMessage,
} from '../../shared/types.ts';
import { soundEngine } from '../lib/sound.ts';

function getOrCreateSessionId(): string {
  try {
    const key = 'pistol_duel_session_id';
    const existing = sessionStorage.getItem(key);
    if (existing && existing.length >= 6) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(key, generated);
    return generated;
  } catch {
    return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export interface MultiplayerDuelCallbacks {
  onShotFired: (slot: PlayerSlot, gunId: GunId, x: number, y: number, angle: number, shotTimeMs: number | null) => void;
  onRoomPhaseChange: (room: RoomSnapshot, prevPhase: RoomSnapshot['phase'] | null) => void;
  onArenaTick: (data: ArenaTickPayload) => void;
}

export function useMultiplayerDuel(callbacks: MultiplayerDuelCallbacks) {
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [mySlot, setMySlot] = useState<PlayerSlot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const sessionIdRef = useRef<string>(getOrCreateSessionId());
  const callbacksRef = useRef(callbacks);
  const prevPhaseRef = useRef<RoomSnapshot['phase'] | null>(null);
  const roomRef = useRef<RoomSnapshot | null>(null);
  const mySlotRef = useRef<PlayerSlot | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intentionallyClosedRef = useRef(false);

  callbacksRef.current = callbacks;
  roomRef.current = room;
  mySlotRef.current = mySlot;

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }, []);

  const connect = useCallback(() => {
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setError(null);
      const currentRoom = roomRef.current;
      const slot = mySlotRef.current;
      if (currentRoom) {
        const me = slot !== null ? currentRoom.players[slot] : null;
        ws.send(
          JSON.stringify({
            type: 'join_room',
            code: currentRoom.code,
            name: me?.name || 'Player',
            gunId: me?.gunId || 'revolver',
            sessionId: sessionIdRef.current,
          } satisfies ClientMessage)
        );
      }
    };

    ws.onmessage = (event) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'connected':
          break;
        case 'room_joined': {
          setBusy(false);
          setError(null);
          setMySlot(msg.slot);
          setRoom(msg.room);
          prevPhaseRef.current = msg.room.phase;
          callbacksRef.current.onRoomPhaseChange(msg.room, null);
          break;
        }
        case 'room_update': {
          const prev = prevPhaseRef.current;
          prevPhaseRef.current = msg.room.phase;
          setRoom(msg.room);
          callbacksRef.current.onRoomPhaseChange(msg.room, prev);
          break;
        }
        case 'arena_tick': {
          callbacksRef.current.onArenaTick(msg.data);
          break;
        }
        case 'shot_fired': {
          callbacksRef.current.onShotFired(
            msg.slot,
            msg.gunId,
            msg.x,
            msg.y,
            msg.angle,
            msg.shotTimeMs
          );
          break;
        }
        case 'left_room': {
          setRoom(null);
          setMySlot(null);
          prevPhaseRef.current = null;
          setBusy(false);
          soundEngine.stopStandoffTick();
          break;
        }
        case 'error': {
          setBusy(false);
          setError(msg.message);
          break;
        }
      }
    };

    ws.onclose = () => {
      setConnected(false);
      wsRef.current = null;
      if (!intentionallyClosedRef.current) {
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(connect, 1400);
      }
    };

    ws.onerror = () => {
      setConnected(false);
    };
  }, []);

  useEffect(() => {
    intentionallyClosedRef.current = false;
    connect();
    return () => {
      intentionallyClosedRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  const createRoom = useCallback(
    (name: string, gunId: GunId, bestOf: BestOfOption = 5) => {
      setError(null);
      setBusy(true);
      const ok = send({
        type: 'create_room',
        name,
        gunId,
        sessionId: sessionIdRef.current,
        bestOf,
      });
      if (!ok) {
        setBusy(false);
        setError('Connecting to server. Please try again.');
      }
    },
    [send]
  );

  const joinRoom = useCallback(
    (code: string, name: string, gunId: GunId) => {
      const cleaned = code.replace(/\D/g, '').slice(0, 4);
      if (cleaned.length !== 4) {
        setError('Please enter all 4 digits of the room code.');
        return;
      }
      setError(null);
      setBusy(true);
      const ok = send({
        type: 'join_room',
        code: cleaned,
        name,
        gunId,
        sessionId: sessionIdRef.current,
      });
      if (!ok) {
        setBusy(false);
        setError('Connecting to server. Please try again.');
      }
    },
    [send]
  );

  const leaveRoom = useCallback(() => {
    send({ type: 'leave_room' });
    setRoom(null);
    setMySlot(null);
    setError(null);
    prevPhaseRef.current = null;
    soundEngine.stopStandoffTick();
  }, [send]);

  const setGun = useCallback(
    (gunId: GunId) => {
      send({ type: 'set_gun', gunId });
    },
    [send]
  );

  const setBestOf = useCallback(
    (bestOf: BestOfOption) => {
      send({ type: 'set_best_of', bestOf });
    },
    [send]
  );

  const setReady = useCallback(
    (ready: boolean) => {
      send({ type: 'set_ready', ready });
    },
    [send]
  );

  const sendInput = useCallback(
    (roundId: number, x: number, y: number, angle: number) => {
      send({ type: 'input', roundId, x, y, angle });
    },
    [send]
  );

  const sendFire = useCallback(
    (roundId: number, angle: number) => {
      send({ type: 'fire', roundId, angle });
    },
    [send]
  );

  const sendReload = useCallback(
    (roundId: number) => {
      send({ type: 'reload', roundId });
    },
    [send]
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    connected,
    room,
    mySlot,
    error,
    busy,
    clearError,
    createRoom,
    joinRoom,
    leaveRoom,
    setGun,
    setBestOf,
    setReady,
    sendInput,
    sendFire,
    sendReload,
  };
}
