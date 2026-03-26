function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
}
/**
 * Snakes & Ladders engine.
 * Ported from legacy [`snake-ladders/src/game.js`](../../../../snake-ladders/src/game.js:1).
 */
export function createSnakeGame() {
    const state = {
        players: [],
        turn: 0,
        dice: null,
        lastRoll: null,
        phase: "idle",
        message: "",
        lastStep: null,
    };
    const jumps = new Map([
        [4, 14],
        [9, 31],
        [20, 38],
        [28, 84],
        [40, 59],
        [51, 67],
        [63, 81],
        [71, 91],
        [17, 7],
        [54, 34],
        [62, 19],
        [64, 60],
        [87, 24],
        [93, 73],
        [95, 75],
        [99, 78],
    ]);
    const palette = [
        { id: "red", name: "Red", css: "#d14a2f" },
        { id: "green", name: "Green", css: "#1aa06b" },
        { id: "yellow", name: "Yellow", css: "#f0b83e" },
        { id: "blue", name: "Blue", css: "#2b6fe3" },
    ];
    function newGame(playerCount = 4) {
        const count = clamp(playerCount, 2, 4);
        state.players = palette.slice(0, count).map((p, i) => ({ id: `pl${i}`, color: p.id, name: p.name, pos: 0 }));
        state.turn = 0;
        state.dice = null;
        state.lastRoll = null;
        state.phase = "roll";
        state.message = `${current().name} to roll.`;
        state.lastStep = null;
    }
    function current() {
        return state.players[state.turn];
    }
    function rollDice() {
        if (state.phase !== "roll")
            return { ok: false, error: "Not time to roll." };
        const n = 1 + ((Math.random() * 6) | 0);
        state.dice = n;
        state.lastRoll = n;
        const p = current();
        const target = p.pos + n;
        if (target > 100) {
            state.message = `${p.name} rolled ${n} — needs exact roll for 100.`;
            nextTurn();
            return { ok: true, value: n, moved: false };
        }
        const from = p.pos;
        p.pos = target;
        let jumpTo = null;
        if (jumps.has(p.pos)) {
            jumpTo = jumps.get(p.pos);
            p.pos = jumpTo;
        }
        state.lastStep = { playerId: p.id, roll: n, from, to: target, jumpTo };
        if (p.pos === 100) {
            state.phase = "over";
            state.message = `${p.name} wins!`;
            return { ok: true, value: n, win: true };
        }
        state.message =
            jumpTo != null
                ? `${p.name} rolled ${n} — ${jumpTo > target ? "ladder" : "snake"} to ${jumpTo}.`
                : `${p.name} rolled ${n} — moved to ${p.pos}.`;
        nextTurn();
        return { ok: true, value: n, moved: true };
    }
    function nextTurn() {
        state.turn = (state.turn + 1) % state.players.length;
        state.phase = "roll";
        state.dice = null;
        state.message += `  ${current().name} to roll.`;
    }
    function getPublicState() {
        return {
            players: state.players,
            turnPlayerId: current()?.id ?? null,
            dice: state.dice,
            lastRoll: state.lastRoll,
            phase: state.phase,
            message: state.message,
            jumps: [...jumps.entries()].map(([a, b]) => ({ from: a, to: b })),
            lastStep: state.lastStep,
        };
    }
    return { newGame, rollDice, getPublicState };
}
//# sourceMappingURL=engine.js.map