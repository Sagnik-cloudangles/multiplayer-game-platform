import { createAdapter } from "./adapters.js";
function makeId(prefix) {
    return `${prefix}_${crypto.randomUUID()}`;
}
const sessions = new Map();
const sessionByLobby = new Map();
let tickTimer = null;
let lastTickAt = Date.now();
export function createSession({ lobbyId, gameId, participants }) {
    const id = makeId("sess");
    const adapter = createAdapter(gameId, participants);
    const s = {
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
export function getSession(sessionId) {
    return sessions.get(sessionId) ?? null;
}
export function getSessionForLobby(lobbyId) {
    const id = sessionByLobby.get(lobbyId);
    if (!id)
        return null;
    return sessions.get(id) ?? null;
}
export function bumpSeq(sessionId) {
    const s = sessions.get(sessionId);
    if (!s)
        return null;
    s.serverSeq++;
    return s.serverSeq;
}
export function roomSession(sessionId) {
    return `game:${sessionId}`;
}
export function forEachSession(fn) {
    for (const s of sessions.values())
        fn(s);
}
function ensureTickLoop() {
    if (tickTimer)
        return;
    tickTimer = setInterval(() => {
        const now = Date.now();
        const dt = Math.min(250, Math.max(0, now - lastTickAt));
        lastTickAt = now;
        for (const s of sessions.values()) {
            const changed = s.adapter.tick?.(dt) ?? false;
            if (changed)
                s.serverSeq++;
        }
    }, 50);
}
//# sourceMappingURL=sessions.js.map