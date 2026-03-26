import { createChessGame } from "@game/engine-chess";
import { createCheckersGame } from "@game/engine-checkers";
import { createLudoGame } from "@game/engine-ludo";
import { createSnakeGame } from "@game/engine-snake";
import { createTetrisGame } from "@game/engine-tetris";
import { createGame as createPokerGame } from "@game/engine-poker";
function ensurePlayer(participants, userId) {
    const p = participants.find((x) => x.userId === userId);
    if (!p)
        return { ok: false, error: "Not in session" };
    if (p.role !== "player")
        return { ok: false, error: "Spectators cannot act" };
    return { ok: true, participant: p };
}
export function createAdapter(gameId, participants) {
    if (gameId === "chess") {
        const engine = createChessGame();
        const seat = seatMap2p(participants);
        return {
            getStateFor: () => ({
                ...engine.getPublicState(),
                legalMoves: engine.getLegalMoves(),
            }),
            getResult: () => {
                const st = engine.getPublicState();
                // status strings come from engine.ts
                if (st.status === "Checkmate.") {
                    const winnerColor = st.turn === "w" ? "b" : "w";
                    const winnerUserId = seat.players.find((p, i) => (i === 0 ? "w" : "b") === winnerColor)?.userId;
                    return winnerUserId ? { finished: true, winners: [winnerUserId], meta: { reason: "checkmate" } } : null;
                }
                if (st.status === "Stalemate.")
                    return { finished: true, winners: [], meta: { reason: "stalemate" } };
                return null;
            },
            applyAction: (userId, action) => {
                const ok = ensurePlayer(participants, userId);
                if (!ok.ok)
                    return ok;
                const seatId = seat.get(userId);
                // turn enforcement
                const st = engine.getPublicState();
                const myColor = seatId === "p0" ? "w" : "b";
                if (st.turn !== myColor)
                    return { ok: false, error: "Not your turn" };
                if (action.type === "move") {
                    const res = engine.playMove(action.payload);
                    return res.ok ? { ok: true, broadcast: true } : { ok: false, error: res.error };
                }
                if (action.type === "promote") {
                    const res = engine.promote(action.payload?.toPieceType);
                    return res.ok ? { ok: true, broadcast: true } : { ok: false, error: res.error };
                }
                if (action.type === "newGame") {
                    engine.newGame();
                    return { ok: true, broadcast: true };
                }
                return { ok: false, error: "Unknown action" };
            },
        };
    }
    if (gameId === "checkers") {
        const engine = createCheckersGame();
        const seat = seatMap2p(participants);
        return {
            getStateFor: () => ({
                ...engine.getPublicState(),
                legalMoves: engine.getLegalMoves(),
            }),
            getResult: () => {
                const st = engine.getPublicState();
                // Example: "White has no moves. Black wins."
                const m = /\b(White|Black)\b.*\bwins\b/i.exec(st.status);
                if (!m)
                    return null;
                const winnerWord = m[1] ?? "";
                const winnerColor = winnerWord.toLowerCase().startsWith("w") ? "w" : "b";
                const winnerUserId = seat.players.find((p, i) => (i === 0 ? "w" : "b") === winnerColor)?.userId;
                return winnerUserId ? { finished: true, winners: [winnerUserId], meta: { reason: "no_moves" } } : null;
            },
            applyAction: (userId, action) => {
                const ok = ensurePlayer(participants, userId);
                if (!ok.ok)
                    return ok;
                const seatId = seat.get(userId);
                const st = engine.getPublicState();
                const myColor = seatId === "p0" ? "w" : "b";
                if (st.turn !== myColor)
                    return { ok: false, error: "Not your turn" };
                if (action.type === "move") {
                    const res = engine.playMove(action.payload);
                    return res.ok ? { ok: true, broadcast: true } : { ok: false, error: res.error };
                }
                if (action.type === "newGame") {
                    engine.newGame();
                    return { ok: true, broadcast: true };
                }
                return { ok: false, error: "Unknown action" };
            },
        };
    }
    if (gameId === "ludo") {
        const engine = createLudoGame();
        // seats based on join order; any players beyond engine count are spectators earlier in lobby constraints.
        const seat = seatMapN(participants);
        engine.newGame(Math.min(4, seat.players.length));
        return {
            getStateFor: () => engine.getPublicState(),
            getResult: () => {
                const st = engine.getPublicState();
                if (st.phase !== "over")
                    return null;
                const winners = (st.winners ?? [])
                    .map((pid) => {
                    const idx = Number(pid.replace("pl", ""));
                    return seat.players[idx]?.userId;
                })
                    .filter((x) => typeof x === "string" && x.length > 0);
                return { finished: true, winners, meta: { reason: "finished" } };
            },
            applyAction: (userId, action) => {
                const ok = ensurePlayer(participants, userId);
                if (!ok.ok)
                    return ok;
                const st = engine.getPublicState();
                const mySeatIndex = seat.players.findIndex((p) => p.userId === userId);
                const expectedPlayerId = `pl${mySeatIndex}`;
                if (st.turnPlayerId !== expectedPlayerId)
                    return { ok: false, error: "Not your turn" };
                if (action.type === "roll") {
                    const res = engine.rollDice();
                    return res.ok ? { ok: true, broadcast: true } : { ok: false, error: res.error };
                }
                if (action.type === "move") {
                    const res = engine.moveToken(action.payload?.tokenId);
                    return res.ok ? { ok: true, broadcast: true } : { ok: false, error: res.error };
                }
                if (action.type === "newGame") {
                    engine.newGame(Math.min(4, seat.players.length));
                    return { ok: true, broadcast: true };
                }
                return { ok: false, error: "Unknown action" };
            },
        };
    }
    if (gameId === "snake") {
        const engine = createSnakeGame();
        const seat = seatMapN(participants);
        engine.newGame(Math.min(4, seat.players.length));
        return {
            getStateFor: () => engine.getPublicState(),
            getResult: () => {
                const st = engine.getPublicState();
                if (st.phase !== "over")
                    return null;
                // Engine doesn't currently expose winner list; infer from message like "X wins" isn't standardized.
                const winner = (st.players ?? []).find((p) => p.pos === 100);
                if (!winner)
                    return { finished: true, winners: [], meta: { reason: "over" } };
                const idx = Number(String(winner.id).replace("pl", ""));
                const winnerUserId = seat.players[idx]?.userId;
                return winnerUserId ? { finished: true, winners: [winnerUserId], meta: { reason: "pos_100" } } : { finished: true, winners: [], meta: { reason: "pos_100" } };
            },
            applyAction: (userId, action) => {
                const ok = ensurePlayer(participants, userId);
                if (!ok.ok)
                    return ok;
                const st = engine.getPublicState();
                const mySeatIndex = seat.players.findIndex((p) => p.userId === userId);
                const expectedPlayerId = `pl${mySeatIndex}`;
                if (st.turnPlayerId !== expectedPlayerId)
                    return { ok: false, error: "Not your turn" };
                if (action.type === "roll") {
                    const res = engine.rollDice();
                    return res.ok ? { ok: true, broadcast: true } : { ok: false, error: res.error };
                }
                if (action.type === "newGame") {
                    engine.newGame(Math.min(4, seat.players.length));
                    return { ok: true, broadcast: true };
                }
                return { ok: false, error: "Unknown action" };
            },
        };
    }
    if (gameId === "poker") {
        const seat = seatMap2p(participants);
        const players = seat.players.map((p, i) => ({ id: i === 0 ? "p0" : "p1", name: p.name, isAI: false }));
        const engine = createPokerGame({ players, blinds: { sb: 10, bb: 20 }, startingStack: 1000, rngSeed: null });
        engine.startNewHand();
        return {
            getStateFor: (userId) => {
                const seatId = seat.get(userId) === "p0" ? "p0" : "p1";
                return engine.getPublicStateFor(seatId);
            },
            getResult: () => {
                const st = engine.getPublicState();
                if (st.street !== "handOver")
                    return null;
                const winnerId = st.lastShowdown?.winnerId ?? null;
                if (!winnerId)
                    return { finished: true, winners: [], meta: { reason: "hand_over" } };
                const winnerUserId = seat.players.find((p) => p.userId === seat.players[0]?.userId && winnerId === "p0")?.userId ?? (winnerId === "p1" ? seat.players[1]?.userId : null);
                return winnerUserId ? { finished: true, winners: [winnerUserId], meta: { reason: "hand_over" } } : { finished: true, winners: [], meta: { reason: "hand_over" } };
            },
            applyAction: (userId, action) => {
                const ok = ensurePlayer(participants, userId);
                if (!ok.ok)
                    return ok;
                const seatId = seat.get(userId) === "p0" ? "p0" : "p1";
                if (action.type === "action") {
                    const res = engine.playerAction(seatId, action.payload?.type, action.payload?.payload);
                    return res.ok ? { ok: true, broadcast: true } : { ok: false, error: res.error };
                }
                if (action.type === "newHand") {
                    engine.startNewHand();
                    return { ok: true, broadcast: true };
                }
                return { ok: false, error: "Unknown action" };
            },
        };
    }
    if (gameId === "tetris") {
        // MVP: single shared board (spectators can watch). True multiplayer variants later.
        const engine = createTetrisGame();
        return {
            getStateFor: () => engine.getPublicState(),
            tick: (dtMs) => {
                const before = engine.getPublicState();
                engine.tick(dtMs);
                const after = engine.getPublicState();
                return before.score !== after.score || before.lines !== after.lines || before.over !== after.over || before.active?.x !== after.active?.x || before.active?.y !== after.active?.y || before.active?.rot !== after.active?.rot;
            },
            getResult: () => {
                const st = engine.getPublicState();
                if (!st.over)
                    return null;
                // For MVP: solo result, winner unknown.
                return { finished: true, winners: [], meta: { reason: "over", score: st.score, lines: st.lines, level: st.level } };
            },
            applyAction: (userId, action) => {
                const ok = ensurePlayer(participants, userId);
                if (!ok.ok)
                    return ok;
                switch (action.type) {
                    case "start":
                        engine.start();
                        return { ok: true, broadcast: true };
                    case "pause":
                        engine.pause();
                        return { ok: true, broadcast: true };
                    case "reset":
                        engine.reset();
                        return { ok: true, broadcast: true };
                    case "left":
                        engine.moveLeft();
                        return { ok: true, broadcast: true };
                    case "right":
                        engine.moveRight();
                        return { ok: true, broadcast: true };
                    case "soft":
                        engine.softDrop();
                        return { ok: true, broadcast: true };
                    case "hard":
                        engine.hardDrop();
                        return { ok: true, broadcast: true };
                    case "rot":
                        engine.rotateCW();
                        return { ok: true, broadcast: true };
                    default:
                        return { ok: false, error: "Unknown action" };
                }
            },
        };
    }
    return {
        getStateFor: () => ({ error: "unknown game" }),
        applyAction: () => ({ ok: false, error: "unknown game" }),
    };
}
function seatMap2p(participants) {
    const players = participants.filter((p) => p.role === "player").slice(0, 2);
    const map = new Map();
    if (players[0])
        map.set(players[0].userId, "p0");
    if (players[1])
        map.set(players[1].userId, "p1");
    return Object.assign(map, { players });
}
function seatMapN(participants) {
    const players = participants.filter((p) => p.role === "player");
    return { players };
}
//# sourceMappingURL=adapters.js.map