import { createBoard } from "./board.js";
function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
}
function uid() {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
/**
 * Ludo engine.
 * Ported from legacy [`ludo/src/game.js`](../../../../ludo/src/game.js:1).
 */
export function createLudoGame() {
    const board = createBoard();
    const state = {
        players: [],
        tokens: [],
        turn: 0,
        dice: null,
        lastRoll: null,
        phase: "idle",
        winners: [],
        message: "",
        lastMove: null,
    };
    function newGame(playerCount = 4) {
        const count = clamp(playerCount, 2, 4);
        state.players = board.colors.slice(0, count).map((c, i) => ({
            id: `pl${i}`,
            color: c.id,
            name: c.name,
            finished: 0,
        }));
        state.tokens = [];
        for (const p of state.players) {
            for (let t = 0; t < 4; t++) {
                state.tokens.push({
                    id: uid(),
                    owner: p.id,
                    color: p.color,
                    state: "yard",
                    trackIndex: -1,
                    homeIndex: -1,
                });
            }
        }
        state.turn = 0;
        state.dice = null;
        state.lastRoll = null;
        state.phase = "roll";
        state.winners = [];
        state.message = `${currentPlayer().name} to roll.`;
        state.lastMove = null;
    }
    function currentPlayer() {
        return state.players[state.turn];
    }
    function rollDice() {
        if (state.phase !== "roll")
            return { ok: false, error: "Not time to roll." };
        const n = 1 + ((Math.random() * 6) | 0);
        state.dice = n;
        state.lastRoll = n;
        state.lastMove = null;
        const moves = getMovableTokens(currentPlayer().id, n);
        if (moves.length === 0) {
            state.message = `${currentPlayer().name} rolled ${n} — no moves.`;
            endTurn({ extra: false });
            return { ok: true, value: n, autoPassed: true };
        }
        state.phase = "move";
        state.message = `${currentPlayer().name} rolled ${n}. Choose a token.`;
        return { ok: true, value: n };
    }
    function getMovableTokens(playerId, dice) {
        const tokens = state.tokens.filter((t) => t.owner === playerId && t.state !== "finished");
        return tokens.filter((t) => isMoveLegal(t, dice));
    }
    function isMoveLegal(token, dice) {
        if (dice == null)
            return false;
        if (token.state === "yard")
            return dice === 6 && canEnterFromYard(token);
        if (token.state === "track")
            return canAdvanceTrack(token, dice);
        if (token.state === "home")
            return canAdvanceHome(token, dice);
        return false;
    }
    function canEnterFromYard(token) {
        const start = board.startCoord(token.color);
        const occ = occupyingTokensAtCoord(start, { includeHome: false, includeYard: false });
        const opponents = occ.filter((t) => t.color !== token.color);
        if (opponents.length >= 2)
            return false;
        return true;
    }
    function canAdvanceTrack(token, dice) {
        const target = token.trackIndex + dice;
        if (target < 52)
            return canLandOnTrackIndex(token, target);
        const homeStep = target - 52;
        if (homeStep > 6)
            return false;
        if (homeStep === 6)
            return true;
        return canLandOnHomeIndex(token, homeStep);
    }
    function canAdvanceHome(token, dice) {
        const target = token.homeIndex + dice;
        if (target > 6)
            return false;
        return true;
    }
    function canLandOnTrackIndex(token, trackIndex) {
        const coord = board.trackCoord(token.color, trackIndex);
        const occ = occupyingTokensAtCoord(coord, { includeHome: false, includeYard: false });
        const opponents = occ.filter((t) => t.color !== token.color);
        if (opponents.length >= 2)
            return false;
        return true;
    }
    function canLandOnHomeIndex(_token, homeIndex) {
        return homeIndex >= 0 && homeIndex <= 5;
    }
    function moveToken(tokenId) {
        if (state.phase !== "move")
            return { ok: false, error: "Roll first." };
        const dice = state.dice;
        if (dice == null)
            return { ok: false, error: "Roll first." };
        const pl = currentPlayer();
        const token = state.tokens.find((t) => t.id === tokenId);
        if (!token || token.owner !== pl.id)
            return { ok: false, error: "Not your token." };
        if (!isMoveLegal(token, dice))
            return { ok: false, error: "Illegal move." };
        const before = snapshotToken(token);
        const events = [];
        if (token.state === "yard") {
            token.state = "track";
            token.trackIndex = 0;
            token.homeIndex = -1;
            events.push({ type: "enter", tokenId: token.id });
            captureIfAny(token, events);
        }
        else if (token.state === "track") {
            const target = token.trackIndex + dice;
            if (target < 52) {
                token.trackIndex = target;
                events.push({ type: "move", tokenId: token.id });
                captureIfAny(token, events);
            }
            else {
                const homeStep = target - 52;
                if (homeStep === 6) {
                    token.state = "finished";
                    token.trackIndex = -1;
                    token.homeIndex = -1;
                    pl.finished++;
                    events.push({ type: "finish", tokenId: token.id, playerId: pl.id });
                }
                else {
                    token.state = "home";
                    token.homeIndex = homeStep;
                    token.trackIndex = -1;
                    events.push({ type: "home", tokenId: token.id });
                }
            }
        }
        else if (token.state === "home") {
            const target = token.homeIndex + dice;
            if (target === 6) {
                token.state = "finished";
                token.trackIndex = -1;
                token.homeIndex = -1;
                pl.finished++;
                events.push({ type: "finish", tokenId: token.id, playerId: pl.id });
            }
            else {
                token.homeIndex = target;
                events.push({ type: "home", tokenId: token.id });
            }
        }
        state.lastMove = { playerId: pl.id, dice, tokenId, before, after: snapshotToken(token), events };
        if (pl.finished >= 4 && !state.winners.includes(pl.id)) {
            state.winners.push(pl.id);
            state.message = `${pl.name} wins!`;
            state.phase = "over";
            return { ok: true };
        }
        const extra = dice === 6;
        if (extra) {
            state.phase = "roll";
            state.dice = null;
            state.message = `${pl.name} rolled a 6 — roll again.`;
            return { ok: true, extra: true };
        }
        endTurn({ extra: false });
        return { ok: true };
    }
    function endTurn({ extra }) {
        if (state.phase === "over")
            return;
        if (extra)
            return;
        state.turn = (state.turn + 1) % state.players.length;
        state.phase = "roll";
        state.dice = null;
        state.message = `${currentPlayer().name} to roll.`;
    }
    function captureIfAny(movedToken, events) {
        if (movedToken.state !== "track")
            return;
        const coord = board.trackCoord(movedToken.color, movedToken.trackIndex);
        if (board.isSafeCoord(coord))
            return;
        const occ = occupyingTokensAtCoord(coord, { includeHome: false, includeYard: false });
        const opponents = occ.filter((t) => t.color !== movedToken.color);
        if (opponents.length === 1) {
            const victim = opponents[0];
            victim.state = "yard";
            victim.trackIndex = -1;
            victim.homeIndex = -1;
            events.push({ type: "capture", by: movedToken.id, victim: victim.id });
            state.message = `${currentPlayer().name} captured a token!`;
        }
    }
    function occupyingTokensAtCoord(coord, { includeYard, includeHome }) {
        const res = [];
        for (const t of state.tokens) {
            const c = tokenCoord(t);
            if (!c)
                continue;
            if (!includeYard && t.state === "yard")
                continue;
            if (!includeHome && t.state === "home")
                continue;
            if (c.x === coord.x && c.y === coord.y)
                res.push(t);
        }
        return res;
    }
    function tokenCoord(token) {
        if (token.state === "yard")
            return board.yardCoord(token.color, tokenSlot(token));
        if (token.state === "track")
            return board.trackCoord(token.color, token.trackIndex);
        if (token.state === "home")
            return board.homeCoord(token.color, token.homeIndex);
        if (token.state === "finished")
            return board.center;
        return null;
    }
    function tokenSlot(token) {
        const siblings = state.tokens.filter((t) => t.owner === token.owner);
        return siblings.findIndex((t) => t.id === token.id);
    }
    function snapshotToken(t) {
        return { id: t.id, owner: t.owner, color: t.color, state: t.state, trackIndex: t.trackIndex, homeIndex: t.homeIndex };
    }
    function getPublicState() {
        const pl = currentPlayer();
        const movable = state.phase === "move" && state.dice != null ? getMovableTokens(pl.id, state.dice) : [];
        return {
            board,
            players: state.players,
            tokens: state.tokens.map((t) => ({ ...t, coord: tokenCoord(t) })),
            turnPlayerId: pl?.id ?? null,
            dice: state.dice,
            lastRoll: state.lastRoll,
            phase: state.phase,
            message: state.message,
            movableTokenIds: movable.map((t) => t.id),
            winners: state.winners,
            lastMove: state.lastMove,
        };
    }
    return { newGame, rollDice, moveToken, getPublicState };
}
//# sourceMappingURL=engine.js.map