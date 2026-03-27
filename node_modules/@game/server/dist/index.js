import Fastify from "fastify";
import { Server as SocketIOServer } from "socket.io";
import { z } from "zod";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { createSession, getSessionForLobby, getSession, bumpSeq, roomSession, forEachSession } from "./games/sessions.js";
import { getPrisma } from "./db.js";
import { createMemoryLobbyStore, createPrismaLobbyStore } from "./store/lobbyStore.js";
import { createMemoryFixedWindowRateLimiter } from "./rateLimit.js";
import { getLeaderboard } from "./rankings.js";
import { persistSessionIfNeeded, persistResultIfNeeded } from "./matchPersistence.js";
import { registerAuthRoutes } from "./auth/routes.js";
import { verifyAccessToken } from "./auth/jwt.js";
import { getEnv } from "./env.js";
function makeCode(len = 6) {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < len; i++)
        s += alphabet[(Math.random() * alphabet.length) | 0];
    return s;
}
function makeId(prefix) {
    return `${prefix}_${crypto.randomUUID()}`;
}
// (rate limiting moved to ./rateLimit.ts)
const app = Fastify({ logger: true });
const env = getEnv();
await app.register(cors, {
    origin: true,
    credentials: true,
});
await app.register(helmet, {
    global: true,
});
// Note: cookie-based sessions can be added later. Current auth uses JWT.
await app.register(rateLimit, {
    max: 300,
    timeWindow: "1 minute",
    allowList: [],
    // Do not trust x-forwarded-for yet (single instance).
});
await registerAuthRoutes(app);
const io = new SocketIOServer(app.server, {
    cors: {
        origin: true,
        credentials: true,
    },
});
// Lobby persistence: DB if DATABASE_URL is present AND connection succeeds, otherwise in-memory.
let lobbyStore = createMemoryLobbyStore();
let prisma = null;
if (process.env.DATABASE_URL) {
    try {
        prisma = getPrisma();
        await prisma.$connect();
        lobbyStore = createPrismaLobbyStore(prisma);
        app.log.info({ store: lobbyStore.kind }, "Lobby store initialized");
    }
    catch (err) {
        app.log.warn({ err }, "DATABASE_URL set but Prisma connection failed; falling back to in-memory lobby store");
    }
}
if (env.APP_ENV === "production" && !prisma) {
    throw new Error("Production requires a working DATABASE_URL / Prisma connection");
}
const rateLimiter = createMemoryFixedWindowRateLimiter();
// Broadcast loop for real-time sessions (e.g. Tetris)
setInterval(() => {
    forEachSession((s) => {
        if (!s.adapter.tick)
            return;
        // if tick changed state, sessions.ts already bumped seq; just broadcast user snapshots on change
        // For MVP: always push snapshots every 200ms when tick-enabled.
        io.to(roomSession(s.id)).emit("game.state", { sessionId: s.id, serverSeq: s.serverSeq, state: null });
        for (const p of s.participants) {
            io.to(roomSession(s.id)).emit("game.state.user", {
                sessionId: s.id,
                userId: p.userId,
                serverSeq: s.serverSeq,
                state: s.adapter.getStateFor(p.userId),
            });
        }
    });
}, 200);
app.get("/health", async () => ({ ok: true }));
// Minimal REST: list lobbies for debugging
app.get("/api/lobbies", async () => {
    return lobbyStore.listLobbies();
});
app.get("/api/leaderboard/:gameId", async (req, reply) => {
    if (!prisma)
        return reply.code(501).send({ ok: false, error: "Leaderboard requires DATABASE_URL" });
    const paramsSchema = z.object({ gameId: z.enum(["chess", "checkers", "ludo", "snake", "tetris", "poker"]) });
    const querySchema = z.object({ limit: z.coerce.number().int().min(1).max(100).optional() });
    const params = paramsSchema.safeParse(req.params);
    const query = querySchema.safeParse(req.query);
    if (!params.success || !query.success)
        return reply.code(400).send({ ok: false, error: "Invalid params" });
    const limit = query.data.limit ?? 25;
    const rows = await getLeaderboard(prisma, params.data.gameId, limit);
    return { ok: true, gameId: params.data.gameId, rows };
});
io.on("connection", async (socket) => {
    // Auth: JWT from handshake.
    // In production, token is required.
    const token = socket.handshake.auth?.token;
    const claimedUserId = socket.handshake.auth?.userId;
    let userId = makeId("u");
    let name = socket.handshake.auth?.name ?? "Guest";
    if (token) {
        try {
            const v = await verifyAccessToken(token);
            userId = v.userId;
            name = v.name ?? name;
        }
        catch {
            // ignore and remain guest
        }
    }
    // Dev/MVP compatibility: keep stable identity across refresh when NOT authenticated.
    // (Production mode still requires JWT.)
    if (!token && claimedUserId && /^u_[0-9a-fA-F-]{10,}$/.test(claimedUserId)) {
        userId = claimedUserId;
    }
    if (env.APP_ENV === "production" && !token) {
        socket.disconnect(true);
        return;
    }
    socket.data.userId = userId;
    socket.data.name = name;
    app.log.info({ socketId: socket.id, userId, name, hasToken: !!token }, "socket connected");
    socket.on("disconnect", (reason) => {
        app.log.info({ socketId: socket.id, reason }, "socket disconnected");
    });
    socket.emit("auth.hello", { userId, name });
    function requireAuth(ack) {
        if (env.APP_ENV !== "production")
            return true;
        if (!token) {
            ack?.({ ok: false, error: "Unauthorized" });
            return false;
        }
        return true;
    }
    socket.on("lobby.get", async (payload, ack) => {
        if (!requireAuth(ack))
            return;
        const schema = z.object({ lobbyId: z.string() }).strict();
        const parsed = schema.safeParse(payload);
        if (!parsed.success)
            return ack?.({ ok: false, error: "Invalid payload" });
        try {
            const lobby = await lobbyStore.ensureMember(parsed.data.lobbyId, userId, name, "spectator");
            socket.join(roomLobby(lobby.id));
            void broadcastLobby(lobby.id);
            const recentChat = await lobbyStore.getRecentChat(lobby.id, 50);
            return ack?.({ ok: true, lobby, chat: recentChat });
        }
        catch (e) {
            return ack?.({ ok: false, error: e?.message ?? "Lobby not found" });
        }
    });
    socket.on("lobby.create", async (payload, ack) => {
        const t0 = Date.now();
        app.log.info({ socketId: socket.id, userId, hasAck: !!ack }, "lobby.create received");
        if (!requireAuth(ack))
            return;
        const schema = z
            .object({
            gameId: z.enum(["chess", "checkers", "ludo", "snake", "tetris", "poker"]).nullable().optional(),
        })
            .strict();
        const parsed = schema.safeParse(payload ?? {});
        if (!parsed.success)
            return ack?.({ ok: false, error: "Invalid payload" });
        // retry on rare code collision in DB mode
        for (let attempt = 0; attempt < 3; attempt++) {
            try {
                const id = makeId("lobby");
                const code = makeCode();
                const lobby = await lobbyStore.createLobby({
                    id,
                    code,
                    ownerUserId: userId,
                    ownerName: name,
                    gameId: parsed.data.gameId ?? null,
                });
                socket.join(roomLobby(lobby.id));
                void broadcastLobby(lobby.id);
                app.log.info({ socketId: socket.id, lobbyId: lobby.id, ms: Date.now() - t0 }, "lobby.create ok");
                return ack?.({ ok: true, lobby });
            }
            catch (e) {
                // Prisma unique constraint collision -> retry
                if (String(e?.code ?? "").includes("P2002"))
                    continue;
                app.log.warn({ socketId: socket.id, err: e, ms: Date.now() - t0 }, "lobby.create failed");
                return ack?.({ ok: false, error: e?.message ?? "Failed to create lobby" });
            }
        }
        app.log.warn({ socketId: socket.id, ms: Date.now() - t0 }, "lobby.create collision retry exhausted");
        return ack?.({ ok: false, error: "Failed to create lobby (code collision). Try again." });
    });
    socket.on("lobby.join", async (payload, ack) => {
        if (!requireAuth(ack))
            return;
        const schema = z.object({ code: z.string().min(4).max(12) }).strict();
        const parsed = schema.safeParse(payload);
        if (!parsed.success)
            return ack?.({ ok: false, error: "Invalid payload" });
        try {
            const lobby = await lobbyStore.getLobbyByCode(parsed.data.code);
            if (!lobby)
                return ack?.({ ok: false, error: "Lobby not found" });
            const joined = await lobbyStore.ensureMember(lobby.id, userId, name, "spectator");
            socket.join(roomLobby(joined.id));
            void broadcastLobby(joined.id);
            return ack?.({ ok: true, lobby: joined });
        }
        catch (e) {
            return ack?.({ ok: false, error: e?.message ?? "Lobby not found" });
        }
    });
    socket.on("lobby.setGame", async (payload, ack) => {
        if (!requireAuth(ack))
            return;
        const schema = z.object({ lobbyId: z.string(), gameId: z.enum(["chess", "checkers", "ludo", "snake", "tetris", "poker"]).nullable() }).strict();
        const parsed = schema.safeParse(payload);
        if (!parsed.success)
            return ack?.({ ok: false, error: "Invalid payload" });
        const res = await lobbyStore.setGame(parsed.data.lobbyId, userId, parsed.data.gameId);
        if (!res.ok)
            return ack?.(res);
        void broadcastLobby(parsed.data.lobbyId);
        return ack?.({ ok: true });
    });
    socket.on("lobby.setRoles", async (payload, ack) => {
        if (!requireAuth(ack))
            return;
        const schema = z
            .object({ lobbyId: z.string(), activePlayerUserIds: z.array(z.string()).max(2) })
            .strict();
        const parsed = schema.safeParse(payload);
        if (!parsed.success)
            return ack?.({ ok: false, error: "Invalid payload" });
        const res = await lobbyStore.setRoles(parsed.data.lobbyId, userId, parsed.data.activePlayerUserIds);
        if (!res.ok)
            return ack?.(res);
        void broadcastLobby(parsed.data.lobbyId);
        return ack?.({ ok: true });
    });
    socket.on("lobby.ready", async (payload, ack) => {
        if (!requireAuth(ack))
            return;
        const schema = z.object({ lobbyId: z.string(), ready: z.boolean() }).strict();
        const parsed = schema.safeParse(payload);
        if (!parsed.success)
            return ack?.({ ok: false, error: "Invalid payload" });
        const res = await lobbyStore.setReady(parsed.data.lobbyId, userId, parsed.data.ready);
        if (!res.ok)
            return ack?.(res);
        void broadcastLobby(parsed.data.lobbyId);
        return ack?.({ ok: true });
    });
    socket.on("lobby.start", async (payload, ack) => {
        if (!requireAuth(ack))
            return;
        const schema = z.object({ lobbyId: z.string() }).strict();
        const parsed = schema.safeParse(payload);
        if (!parsed.success)
            return ack?.({ ok: false, error: "Invalid payload" });
        const lobby = await lobbyStore.getLobby(parsed.data.lobbyId);
        if (!lobby)
            return ack?.({ ok: false, error: "Lobby not found" });
        if (lobby.ownerUserId !== userId)
            return ack?.({ ok: false, error: "Only host can start" });
        if (!lobby.gameId)
            return ack?.({ ok: false, error: "Select a game first" });
        // enforce role pick for 2p games
        const is2pGame = lobby.gameId === "chess" || lobby.gameId === "checkers" || lobby.gameId === "poker";
        if (is2pGame && lobby.members.length > 2 && lobby.activePlayerUserIds.length !== 2) {
            return ack?.({ ok: false, error: "Select 2 active players first" });
        }
        const existing = getSessionForLobby(lobby.id);
        if (existing)
            return ack?.({ ok: true, sessionId: existing.id });
        // participants: keep lobby member roles as assigned
        const participants = lobby.members.map((m) => ({ userId: m.userId, name: m.name, role: m.role }));
        const session = createSession({ lobbyId: lobby.id, gameId: lobby.gameId, participants });
        // Persist session header (best-effort)
        if (prisma) {
            persistSessionIfNeeded(prisma, session).catch((err) => app.log.warn({ err }, "persistSessionIfNeeded failed"));
        }
        io.to(roomLobby(lobby.id)).emit("game.started", { lobbyId: lobby.id, sessionId: session.id, gameId: session.gameId });
        return ack?.({ ok: true, sessionId: session.id });
    });
    socket.on("game.join", (payload, ack) => {
        if (!requireAuth(ack))
            return;
        const schema = z.object({ sessionId: z.string() }).strict();
        const parsed = schema.safeParse(payload);
        if (!parsed.success)
            return ack?.({ ok: false, error: "Invalid payload" });
        const s = getSession(parsed.data.sessionId);
        if (!s)
            return ack?.({ ok: false, error: "Session not found" });
        if (!s.participants.some((p) => p.userId === userId))
            return ack?.({ ok: false, error: "Not a participant" });
        socket.join(roomSession(s.id));
        const state = s.adapter.getStateFor(userId);
        return ack?.({ ok: true, sessionId: s.id, gameId: s.gameId, serverSeq: s.serverSeq, state });
    });
    socket.on("game.action", async (payload, ack) => {
        if (!requireAuth(ack))
            return;
        const schema = z
            .object({ sessionId: z.string(), clientSeq: z.number().int().nonnegative(), expectedServerSeq: z.number().int().nonnegative(), action: z.any() })
            .strict();
        const parsed = schema.safeParse(payload);
        if (!parsed.success)
            return ack?.({ ok: false, error: "Invalid payload" });
        const s = getSession(parsed.data.sessionId);
        if (!s)
            return ack?.({ ok: false, error: "Session not found" });
        if (!s.participants.some((p) => p.userId === userId))
            return ack?.({ ok: false, error: "Not a participant" });
        const rl = await rateLimiter.consume(`game:${userId}`, 30, 1000);
        if (!rl.ok)
            return ack?.({ ok: false, error: "Rate limited" });
        if (parsed.data.expectedServerSeq !== s.serverSeq) {
            const state = s.adapter.getStateFor(userId);
            return ack?.({ ok: false, error: "Desync", resync: { serverSeq: s.serverSeq, state } });
        }
        const res = s.adapter.applyAction(userId, parsed.data.action);
        if (!res.ok)
            return ack?.({ ok: false, error: res.error });
        // If game finished, attach a result payload on the in-memory session.
        const result = s.adapter.getResult?.() ?? null;
        if (result && !s.endedAt) {
            s.endedAt = Date.now();
            s.result = result;
            if (prisma) {
                persistResultIfNeeded(prisma, s).catch((err) => app.log.warn({ err }, "persistResultIfNeeded failed"));
            }
        }
        const newSeq = bumpSeq(s.id) ?? s.serverSeq;
        io.to(roomSession(s.id)).emit("game.state", {
            sessionId: s.id,
            serverSeq: newSeq,
            state: null, // clients request per-user snapshot via ack/resync for now
        });
        // also send per-user state snapshots to each socket via room broadcast (MVP simple)
        for (const p of s.participants) {
            io.to(roomSession(s.id)).emit("game.state.user", { sessionId: s.id, userId: p.userId, serverSeq: newSeq, state: s.adapter.getStateFor(p.userId) });
        }
        return ack?.({ ok: true, clientSeq: parsed.data.clientSeq, serverSeq: newSeq });
    });
    socket.on("chat.send", async (payload, ack) => {
        if (!requireAuth(ack))
            return;
        const schema = z.object({ lobbyId: z.string(), text: z.string().min(1).max(400) }).strict();
        const parsed = schema.safeParse(payload);
        if (!parsed.success)
            return ack?.({ ok: false, error: "Invalid payload" });
        const rl = await rateLimiter.consume(`chat:${userId}`, 10, 10_000);
        if (!rl.ok)
            return ack?.({ ok: false, error: "Rate limited" });
        const lobby = await lobbyStore.getLobby(parsed.data.lobbyId);
        if (!lobby)
            return ack?.({ ok: false, error: "Lobby not found" });
        if (!lobby.members.some((m) => m.userId === userId))
            return ack?.({ ok: false, error: "Not in lobby" });
        const ts = Date.now();
        const saved = await lobbyStore.appendChatMessage(lobby.id, userId, name, parsed.data.text, ts);
        io.to(roomLobby(lobby.id)).emit("chat.message", {
            lobbyId: lobby.id,
            msg: { id: saved.id, userId, name, text: parsed.data.text, ts },
        });
        return ack?.({ ok: true });
    });
    socket.on("disconnect", () => {
        // MVP: no persistence; presence will be handled later.
    });
});
function roomLobby(lobbyId) {
    return `lobby:${lobbyId}`;
}
async function broadcastLobby(lobbyId) {
    const lobby = await lobbyStore.getLobby(lobbyId);
    if (!lobby)
        return;
    // Enforce: if lobby size > 2 and a 2p game is selected, require active player selection.
    const is2pGame = lobby.gameId === "chess" || lobby.gameId === "checkers" || lobby.gameId === "poker";
    const needsRolePick = !!lobby.gameId && is2pGame && lobby.members.length > 2 && lobby.activePlayerUserIds.length !== 2;
    io.to(roomLobby(lobbyId)).emit("lobby.state", {
        lobby: {
            ...lobby,
            constraints: {
                maxMembers: 4,
                needsRolePick,
                is2pGame,
            },
        },
    });
}
const port = Number(process.env.PORT ?? 3001);
await app.listen({ port, host: "0.0.0.0" });
//# sourceMappingURL=index.js.map