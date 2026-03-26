import { opposite, idx, xy, inBounds, pieceColor, pieceType } from "./util.js";
/**
 * Server/Client shared chess engine.
 * Ported from legacy [`chess/src/game.js`](../../../../chess/src/game.js:1).
 */
export function createChessGame() {
    const state = {
        board: startBoard(),
        turn: "w",
        castling: { wK: true, wQ: true, bK: true, bQ: true },
        enPassant: null,
        halfmove: 0,
        fullmove: 1,
        status: "",
        pendingPromotion: null,
        history: [],
        _status: "",
    };
    function newGame() {
        state.board = startBoard();
        state.turn = "w";
        state.castling = { wK: true, wQ: true, bK: true, bQ: true };
        state.enPassant = null;
        state.halfmove = 0;
        state.fullmove = 1;
        state.status = "";
        state.pendingPromotion = null;
        state.history = [];
        updateStatus();
    }
    function undo() {
        const h = state.history.pop();
        if (!h)
            return { ok: false, error: "Nothing to undo." };
        Object.assign(state, structuredClone(h.prev));
        updateStatus();
        return { ok: true };
    }
    function getLegalMoves() {
        if (state.pendingPromotion)
            return [];
        return legalMoves(state);
    }
    function getMovesFrom(from) {
        return getLegalMoves().filter((m) => m.from === from);
    }
    function playMove(move) {
        if (state.pendingPromotion)
            return { ok: false, error: "Choose promotion first." };
        const moves = getLegalMoves();
        const found = moves.find((m) => sameMove(m, move));
        if (!found)
            return { ok: false, error: "Illegal move." };
        state.history.push({ prev: snapshot() });
        applyMove(state, found);
        if (found.promotion === "?") {
            state.pendingPromotion = { from: found.from, to: found.to, color: state.turn === "w" ? "b" : "w" };
            updateStatus("Promotion required.");
            return { ok: true, promotionRequired: true };
        }
        updateStatus();
        return { ok: true };
    }
    function promote(toPieceType) {
        const pp = state.pendingPromotion;
        if (!pp)
            return { ok: false, error: "No promotion pending." };
        if (!"QRBN".includes(toPieceType))
            return { ok: false, error: "Invalid promotion." };
        const p = state.board[pp.to];
        if (!p || pieceType(p) !== "P")
            return { ok: false, error: "Promotion target missing." };
        state.board[pp.to] = (pieceColor(p) + toPieceType);
        state.pendingPromotion = null;
        updateStatus();
        return { ok: true };
    }
    function snapshot() {
        return {
            board: [...state.board],
            turn: state.turn,
            castling: { ...state.castling },
            enPassant: state.enPassant,
            halfmove: state.halfmove,
            fullmove: state.fullmove,
            status: state.status,
            pendingPromotion: state.pendingPromotion ? { ...state.pendingPromotion } : null,
            history: [...state.history],
            _status: state._status,
        };
    }
    function getPublicState() {
        updateStatus();
        return {
            board: state.board,
            turn: state.turn,
            status: state.status,
            pendingPromotion: state.pendingPromotion,
            castling: state.castling,
            enPassant: state.enPassant,
        };
    }
    function updateStatus(force = null) {
        if (force) {
            state.status = force;
            return;
        }
        if (state.pendingPromotion) {
            state.status = "Promotion required.";
            return;
        }
        const inCheck = isInCheck(state, state.turn);
        const moves = legalMoves(state);
        if (moves.length === 0) {
            state.status = inCheck ? "Checkmate." : "Stalemate.";
        }
        else {
            state.status = inCheck ? "Check." : "";
        }
    }
    newGame();
    return { newGame, undo, getPublicState, getLegalMoves, getMovesFrom, playMove, promote };
}
function sameMove(a, b) {
    return a.from === b.from && a.to === b.to && (a.promotion ?? null) === (b.promotion ?? null);
}
function startBoard() {
    const b = new Array(64).fill(null);
    const back = ["R", "N", "B", "Q", "K", "B", "N", "R"];
    for (let x = 0; x < 8; x++) {
        b[idx(x, 0)] = ("w" + back[x]);
        b[idx(x, 1)] = "wP";
        b[idx(x, 6)] = "bP";
        b[idx(x, 7)] = ("b" + back[x]);
    }
    return b;
}
function legalMoves(st) {
    const pseudo = pseudoMoves(st);
    const res = [];
    for (const m of pseudo) {
        const next = cloneState(st);
        applyMove(next, m);
        if (!isInCheck(next, st.turn))
            res.push(m);
    }
    return res;
}
function pseudoMoves(st) {
    const moves = [];
    for (let i = 0; i < 64; i++) {
        const p = st.board[i];
        if (!p)
            continue;
        if (pieceColor(p) !== st.turn)
            continue;
        const t = pieceType(p);
        if (t === "P")
            genPawn(st, i, moves);
        else if (t === "N")
            genKnight(st, i, moves);
        else if (t === "B")
            genSlider(st, i, moves, [
                [1, 1],
                [1, -1],
                [-1, 1],
                [-1, -1],
            ]);
        else if (t === "R")
            genSlider(st, i, moves, [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
            ]);
        else if (t === "Q")
            genSlider(st, i, moves, [
                [1, 1],
                [1, -1],
                [-1, 1],
                [-1, -1],
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
            ]);
        else if (t === "K")
            genKing(st, i, moves);
    }
    return moves;
}
function genPawn(st, from, out) {
    const p = st.board[from];
    const color = pieceColor(p);
    const { x, y } = xy(from);
    const dir = color === "w" ? 1 : -1;
    const startRank = color === "w" ? 1 : 6;
    const lastRank = color === "w" ? 7 : 0;
    const y1 = y + dir;
    if (inBounds(x, y1) && !st.board[idx(x, y1)]) {
        const to = idx(x, y1);
        if (y1 === lastRank) {
            for (const pr of ["Q", "R", "B", "N"])
                out.push({ from, to, promotion: pr });
            out.push({ from, to, promotion: "?" });
        }
        else {
            out.push({ from, to });
        }
        const y2 = y + dir * 2;
        if (y === startRank && inBounds(x, y2) && !st.board[idx(x, y2)]) {
            out.push({ from, to: idx(x, y2), doublePawn: true });
        }
    }
    for (const dx of [-1, 1]) {
        const xx = x + dx;
        const yy = y + dir;
        if (!inBounds(xx, yy))
            continue;
        const to = idx(xx, yy);
        const target = st.board[to];
        if (target && pieceColor(target) === opposite(color)) {
            if (yy === lastRank) {
                for (const pr of ["Q", "R", "B", "N"])
                    out.push({ from, to, promotion: pr });
                out.push({ from, to, promotion: "?" });
            }
            else
                out.push({ from, to });
        }
        if (st.enPassant === to) {
            out.push({ from, to, enPassant: true });
        }
    }
}
function genKnight(st, from, out) {
    const p = st.board[from];
    const color = pieceColor(p);
    const { x, y } = xy(from);
    const deltas = [
        [1, 2],
        [2, 1],
        [2, -1],
        [1, -2],
        [-1, -2],
        [-2, -1],
        [-2, 1],
        [-1, 2],
    ];
    for (const [dx, dy] of deltas) {
        const xx = x + dx;
        const yy = y + dy;
        if (!inBounds(xx, yy))
            continue;
        const to = idx(xx, yy);
        const t = st.board[to];
        if (!t || pieceColor(t) !== color)
            out.push({ from, to });
    }
}
function genSlider(st, from, out, dirs) {
    const p = st.board[from];
    const color = pieceColor(p);
    const { x, y } = xy(from);
    for (const [dx, dy] of dirs) {
        let xx = x + dx;
        let yy = y + dy;
        while (inBounds(xx, yy)) {
            const to = idx(xx, yy);
            const t = st.board[to];
            if (!t)
                out.push({ from, to });
            else {
                if (pieceColor(t) !== color)
                    out.push({ from, to });
                break;
            }
            xx += dx;
            yy += dy;
        }
    }
}
function genKing(st, from, out) {
    const p = st.board[from];
    const color = pieceColor(p);
    const { x, y } = xy(from);
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            if (dx === 0 && dy === 0)
                continue;
            const xx = x + dx;
            const yy = y + dy;
            if (!inBounds(xx, yy))
                continue;
            const to = idx(xx, yy);
            const t = st.board[to];
            if (!t || pieceColor(t) !== color)
                out.push({ from, to });
        }
    }
    const rights = st.castling;
    const homeRank = color === "w" ? 0 : 7;
    if (y !== homeRank || x !== 4)
        return;
    if (isInCheck(st, color))
        return;
    if (color === "w" ? rights.wK : rights.bK) {
        const f1 = idx(5, homeRank);
        const g1 = idx(6, homeRank);
        if (!st.board[f1] && !st.board[g1]) {
            if (!isSquareAttacked(st, f1, opposite(color)) && !isSquareAttacked(st, g1, opposite(color))) {
                out.push({ from, to: g1, castle: "K" });
            }
        }
    }
    if (color === "w" ? rights.wQ : rights.bQ) {
        const d1 = idx(3, homeRank);
        const c1 = idx(2, homeRank);
        const b1 = idx(1, homeRank);
        if (!st.board[d1] && !st.board[c1] && !st.board[b1]) {
            if (!isSquareAttacked(st, d1, opposite(color)) && !isSquareAttacked(st, c1, opposite(color))) {
                out.push({ from, to: c1, castle: "Q" });
            }
        }
    }
}
function applyMove(st, m) {
    const p = st.board[m.from];
    const color = pieceColor(p);
    const t = pieceType(p);
    const captured = st.board[m.to];
    st.enPassant = null;
    if (t === "P" || captured)
        st.halfmove = 0;
    else
        st.halfmove++;
    st.board[m.to] = st.board[m.from];
    st.board[m.from] = null;
    if (m.enPassant) {
        const { x: tx, y: ty } = xy(m.to);
        const capY = ty + (color === "w" ? -1 : 1);
        st.board[idx(tx, capY)] = null;
    }
    if (m.doublePawn) {
        const { x: fx, y: fy } = xy(m.from);
        st.enPassant = idx(fx, fy + (color === "w" ? 1 : -1));
    }
    if (m.castle) {
        const homeRank = color === "w" ? 0 : 7;
        if (m.castle === "K") {
            st.board[idx(5, homeRank)] = st.board[idx(7, homeRank)];
            st.board[idx(7, homeRank)] = null;
        }
        else {
            st.board[idx(3, homeRank)] = st.board[idx(0, homeRank)];
            st.board[idx(0, homeRank)] = null;
        }
    }
    if (m.promotion && m.promotion !== "?") {
        st.board[m.to] = color + m.promotion;
    }
    if (t === "K") {
        if (color === "w") {
            st.castling.wK = false;
            st.castling.wQ = false;
        }
        else {
            st.castling.bK = false;
            st.castling.bQ = false;
        }
    }
    if (t === "R") {
        if (m.from === idx(0, 0))
            st.castling.wQ = false;
        if (m.from === idx(7, 0))
            st.castling.wK = false;
        if (m.from === idx(0, 7))
            st.castling.bQ = false;
        if (m.from === idx(7, 7))
            st.castling.bK = false;
    }
    if (captured && pieceType(captured) === "R") {
        if (m.to === idx(0, 0))
            st.castling.wQ = false;
        if (m.to === idx(7, 0))
            st.castling.wK = false;
        if (m.to === idx(0, 7))
            st.castling.bQ = false;
        if (m.to === idx(7, 7))
            st.castling.bK = false;
    }
    st.turn = opposite(st.turn);
    if (st.turn === "w")
        st.fullmove++;
}
function isInCheck(st, color) {
    const kingSq = st.board.findIndex((p) => p === color + "K");
    if (kingSq < 0)
        return false;
    return isSquareAttacked(st, kingSq, opposite(color));
}
function isSquareAttacked(st, square, byColor) {
    const { x, y } = xy(square);
    const pawnDir = byColor === "w" ? 1 : -1;
    for (const dx of [-1, 1]) {
        const xx = x + dx;
        const yy = y - pawnDir;
        if (inBounds(xx, yy)) {
            const p = st.board[idx(xx, yy)];
            if (p === byColor + "P")
                return true;
        }
    }
    const nd = [
        [1, 2],
        [2, 1],
        [2, -1],
        [1, -2],
        [-1, -2],
        [-2, -1],
        [-2, 1],
        [-1, 2],
    ];
    for (const [dx, dy] of nd) {
        const xx = x + dx;
        const yy = y + dy;
        if (!inBounds(xx, yy))
            continue;
        const p = st.board[idx(xx, yy)];
        if (p === byColor + "N")
            return true;
    }
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            if (dx === 0 && dy === 0)
                continue;
            const xx = x + dx;
            const yy = y + dy;
            if (!inBounds(xx, yy))
                continue;
            const p = st.board[idx(xx, yy)];
            if (p === byColor + "K")
                return true;
        }
    }
    const lines = [
        { dirs: [[1, 0], [-1, 0], [0, 1], [0, -1]], types: ["R", "Q"] },
        { dirs: [[1, 1], [1, -1], [-1, 1], [-1, -1]], types: ["B", "Q"] },
    ];
    for (const group of lines) {
        for (const [dx, dy] of group.dirs) {
            let xx = x + dx;
            let yy = y + dy;
            while (inBounds(xx, yy)) {
                const p = st.board[idx(xx, yy)];
                if (p) {
                    if (pieceColor(p) === byColor && group.types.includes(pieceType(p)))
                        return true;
                    break;
                }
                xx += dx;
                yy += dy;
            }
        }
    }
    return false;
}
function cloneState(st) {
    return {
        board: [...st.board],
        turn: st.turn,
        castling: { ...st.castling },
        enPassant: st.enPassant,
        halfmove: st.halfmove,
        fullmove: st.fullmove,
        pendingPromotion: st.pendingPromotion ? { ...st.pendingPromotion } : null,
        history: [],
        status: st.status,
    };
}
//# sourceMappingURL=engine.js.map