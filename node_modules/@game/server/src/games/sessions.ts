import type { GameId, GameSession, Participant } from "./types.js";
import { createAdapter } from "./adapters.js";

function makeId(prefix: string) {
  return `${prefix}_${crypto.randomUUID()}`;
}

const sessions = new Map<string, GameSession>();
const sessionByLobby = new Map<string, string>();

let tickTimer: NodeJS.Timeout | null = null;
let lastTickAt = Date.now();

export function createSession({ lobbyId, gameId, participants }: { lobbyId: string; gameId: GameId; participants: Participant[] }) {
  const id = makeId("sess");
  const adapter = createAdapter(gameId, participants);
  const s: GameSession = {
    id,
    lobbyId,
    gameId,
    createdAt: Date.now(),
    serverSeq: 0,
    participants,
    adapter,
  };
  sessions.set(id, s);
  sessionByLobby.set(lobbyId, id);
  ensureTickLoop();
  return s;
}

export function getSession(sessionId: string) {
  return sessions.get(sessionId) ?? null;
}

export function getSessionForLobby(lobbyId: string) {
  const id = sessionByLobby.get(lobbyId);
  if (!id) return null;
  return sessions.get(id) ?? null;
}

export function bumpSeq(sessionId: string) {
  const s = sessions.get(sessionId);
  if (!s) return null;
  s.serverSeq++;
  return s.serverSeq;
}

export function roomSession(sessionId: string) {
  return `game:${sessionId}`;
}

export function forEachSession(fn: (s: GameSession) => void) {
  for (const s of sessions.values()) fn(s);
}

function ensureTickLoop() {
  if (tickTimer) return;
  tickTimer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(250, Math.max(0, now - lastTickAt));
    lastTickAt = now;
    for (const s of sessions.values()) {
      const changed = s.adapter.tick?.(dt) ?? false;
      if (changed) s.serverSeq++;
    }
  }, 50);
}
