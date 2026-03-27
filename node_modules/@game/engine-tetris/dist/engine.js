function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
}
/**
 * Tetris engine.
 * Ported from legacy [`tetris/src/game.js`](../../../../tetris/src/game.js:1).
 */
export function createTetrisGame() {
    const W = 10;
    const H = 20;
    const HIDDEN = 2;
    const state = {
        grid: makeGrid(W, H + HIDDEN),
        bag: [],
        active: null,
        next: null,
        score: 0,
        lines: 0,
        level: 1,
        running: false,
        over: false,
        dropAccumulator: 0,
        message: "Press Start.",
    };
    function reset() {
        state.grid = makeGrid(W, H + HIDDEN);
        state.bag = [];
        state.active = null;
        state.next = null;
        state.score = 0;
        state.lines = 0;
        state.level = 1;
        state.running = false;
        state.over = false;
        state.dropAccumulator = 0;
        state.message = "Press Start.";
        ensurePieces();
    }
    function start() {
        if (state.over)
            reset();
        state.running = true;
        state.message = "";
    }
    function pause() {
        state.running = false;
        state.message = "Paused.";
    }
    function ensurePieces() {
        if (!state.next)
            state.next = spawnPiece(drawFromBag());
        if (!state.active) {
            state.active = state.next;
            state.next = spawnPiece(drawFromBag());
        }
    }
    function tick(dtMs) {
        if (!state.running || state.over)
            return;
        ensurePieces();
        const speed = dropMsForLevel(state.level);
        state.dropAccumulator += dtMs;
        while (state.dropAccumulator >= speed) {
            state.dropAccumulator -= speed;
            if (!tryMove(0, 1)) {
                lockPiece();
                clearLines();
                spawnNext();
                if (state.active && collides(state.active, 0, 0)) {
                    state.over = true;
                    state.running = false;
                    state.message = "Game over — Reset to play again.";
                    break;
                }
            }
        }
    }
    function moveLeft() {
        if (!state.running)
            return;
        tryMove(-1, 0);
    }
    function moveRight() {
        if (!state.running)
            return;
        tryMove(1, 0);
    }
    function softDrop() {
        if (!state.running)
            return;
        if (tryMove(0, 1))
            state.score += 1;
    }
    function hardDrop() {
        if (!state.running)
            return;
        let d = 0;
        while (tryMove(0, 1))
            d++;
        state.score += d * 2;
        lockPiece();
        clearLines();
        spawnNext();
    }
    function rotateCW() {
        if (!state.running)
            return;
        tryRotate(+1);
    }
    function tryMove(dx, dy) {
        if (!state.active)
            return false;
        if (collides(state.active, dx, dy))
            return false;
        state.active.x += dx;
        state.active.y += dy;
        return true;
    }
    function tryRotate(dir) {
        const p = state.active;
        if (!p)
            return;
        const from = p.rot;
        const to = ((from + dir + 4) % 4);
        const kicks = kickTable(p.type, from, to);
        for (const k of kicks) {
            const test = { ...p, rot: to, x: p.x + k.dx, y: p.y + k.dy };
            if (!collides(test, 0, 0)) {
                p.rot = to;
                p.x = test.x;
                p.y = test.y;
                return;
            }
        }
    }
    function lockPiece() {
        const p = state.active;
        if (!p)
            return;
        for (const c of cellsOf(p)) {
            if (c.y < 0)
                continue;
            state.grid[c.y][c.x] = p.type;
        }
    }
    function clearLines() {
        let cleared = 0;
        for (let y = 0; y < state.grid.length; y++) {
            if (state.grid[y].every((v) => v !== 0)) {
                state.grid.splice(y, 1);
                state.grid.unshift(new Array(W).fill(0));
                cleared++;
            }
        }
        if (cleared === 0)
            return;
        state.lines += cleared;
        const points = [0, 100, 300, 500, 800][cleared] ?? 0;
        state.score += points * state.level;
        state.level = 1 + Math.floor(state.lines / 10);
    }
    function spawnNext() {
        state.active = state.next;
        state.next = spawnPiece(drawFromBag());
    }
    function collides(piece, dx, dy) {
        for (const c of cellsOf(piece)) {
            const x = c.x + dx;
            const y = c.y + dy;
            if (x < 0 || x >= W)
                return true;
            if (y >= H + HIDDEN)
                return true;
            if (y >= 0 && state.grid[y][x] !== 0)
                return true;
        }
        return false;
    }
    function drawFromBag() {
        if (state.bag.length === 0) {
            state.bag = ["I", "O", "T", "S", "Z", "J", "L"];
            shuffle(state.bag);
        }
        return state.bag.pop();
    }
    function spawnPiece(type) {
        const x = type === "I" ? 3 : 4;
        const y = -1;
        return { type, x, y, rot: 0 };
    }
    function getPublicState() {
        ensurePieces();
        return {
            W,
            H,
            hidden: HIDDEN,
            grid: state.grid,
            active: state.active,
            next: state.next,
            score: state.score,
            lines: state.lines,
            level: state.level,
            running: state.running,
            over: state.over,
            message: state.message,
        };
    }
    reset();
    return { reset, start, pause, tick, moveLeft, moveRight, softDrop, hardDrop, rotateCW, getPublicState };
}
function makeGrid(w, h) {
    const g = [];
    for (let y = 0; y < h; y++)
        g.push(new Array(w).fill(0));
    return g;
}
function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        const tmp = a[i];
        a[i] = a[j];
        a[j] = tmp;
    }
}
function dropMsForLevel(level) {
    return clamp(900 - (level - 1) * 70, 120, 900);
}
function cellsOf(p) {
    const shape = SHAPES[p.type][p.rot];
    return shape.map((c) => ({ x: p.x + c[0], y: p.y + c[1] }));
}
function kickTable(type, _from, _to) {
    const basic = [
        { dx: 0, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 1, dy: 0 },
        { dx: 0, dy: -1 },
        { dx: -2, dy: 0 },
        { dx: 2, dy: 0 },
    ];
    if (type === "I") {
        return [
            { dx: 0, dy: 0 },
            { dx: -2, dy: 0 },
            { dx: 2, dy: 0 },
            { dx: 0, dy: -1 },
            { dx: -1, dy: 0 },
            { dx: 1, dy: 0 },
        ];
    }
    if (type === "O")
        return [{ dx: 0, dy: 0 }];
    return basic;
}
const SHAPES = {
    I: [
        [
            [0, 1],
            [1, 1],
            [2, 1],
            [3, 1],
        ],
        [
            [2, 0],
            [2, 1],
            [2, 2],
            [2, 3],
        ],
        [
            [0, 2],
            [1, 2],
            [2, 2],
            [3, 2],
        ],
        [
            [1, 0],
            [1, 1],
            [1, 2],
            [1, 3],
        ],
    ],
    O: [
        [
            [1, 1],
            [2, 1],
            [1, 2],
            [2, 2],
        ],
        [
            [1, 1],
            [2, 1],
            [1, 2],
            [2, 2],
        ],
        [
            [1, 1],
            [2, 1],
            [1, 2],
            [2, 2],
        ],
        [
            [1, 1],
            [2, 1],
            [1, 2],
            [2, 2],
        ],
    ],
    T: [
        [
            [1, 1],
            [0, 2],
            [1, 2],
            [2, 2],
        ],
        [
            [1, 1],
            [1, 2],
            [2, 2],
            [1, 3],
        ],
        [
            [0, 2],
            [1, 2],
            [2, 2],
            [1, 3],
        ],
        [
            [1, 1],
            [0, 2],
            [1, 2],
            [1, 3],
        ],
    ],
    S: [
        [
            [1, 1],
            [2, 1],
            [0, 2],
            [1, 2],
        ],
        [
            [1, 1],
            [1, 2],
            [2, 2],
            [2, 3],
        ],
        [
            [1, 2],
            [2, 2],
            [0, 3],
            [1, 3],
        ],
        [
            [0, 1],
            [0, 2],
            [1, 2],
            [1, 3],
        ],
    ],
    Z: [
        [
            [0, 1],
            [1, 1],
            [1, 2],
            [2, 2],
        ],
        [
            [2, 1],
            [1, 2],
            [2, 2],
            [1, 3],
        ],
        [
            [0, 2],
            [1, 2],
            [1, 3],
            [2, 3],
        ],
        [
            [1, 1],
            [0, 2],
            [1, 2],
            [0, 3],
        ],
    ],
    J: [
        [
            [0, 1],
            [0, 2],
            [1, 2],
            [2, 2],
        ],
        [
            [1, 1],
            [2, 1],
            [1, 2],
            [1, 3],
        ],
        [
            [0, 2],
            [1, 2],
            [2, 2],
            [2, 3],
        ],
        [
            [1, 1],
            [1, 2],
            [0, 3],
            [1, 3],
        ],
    ],
    L: [
        [
            [2, 1],
            [0, 2],
            [1, 2],
            [2, 2],
        ],
        [
            [1, 1],
            [1, 2],
            [1, 3],
            [2, 3],
        ],
        [
            [0, 2],
            [1, 2],
            [2, 2],
            [0, 3],
        ],
        [
            [0, 1],
            [1, 1],
            [1, 2],
            [1, 3],
        ],
    ],
};
//# sourceMappingURL=engine.js.map