import { idx, xy, inBounds, opposite, pieceColor, pieceType } from "./util.js";
import type { CheckersEngine, CheckersMove, CheckersPublicState } from "./types.js";

/**
 * American checkers engine.
 * Ported from legacy [`checkers/src/game.js`](../../../../checkers/src/game.js:1).
 */
export function createCheckersGame(): CheckersEngine {
  const state = {
    board: startBoard() as Array<string | null>,
    turn: "w" as const,
    status: "",
    forcedPiece: null as number | null,
    history: [] as Array<{ prev: any }>,
  };

  function newGame() {
    state.board = startBoard();
    state.turn = "w";
    state.status = "";
    state.forcedPiece = null;
    state.history = [];
    updateStatus();
  }

  function undo() {
    const h = state.history.pop();
    if (!h) return { ok: false as const, error: "Nothing to undo." };
    Object.assign(state, structuredClone(h.prev));
    updateStatus();
    return { ok: true as const };
  }

  function getLegalMoves(): CheckersMove[] {
    return generateMoves(state);
  }

  function getMovesFrom(from: number): CheckersMove[] {
    return getLegalMoves().filter((m) => m.path[0] === from);
  }

  function playMove(move: CheckersMove) {
    const legal = getLegalMoves();
    const found = legal.find((m) => sameMove(m, move));
    if (!found) return { ok: false as const, error: "Illegal move." };
    state.history.push({ prev: snapshot() });
    applyMove(state, found);
    updateStatus();
    return { ok: true as const };
  }

  function snapshot() {
    return {
      board: [...state.board],
      turn: state.turn,
      status: state.status,
      forcedPiece: state.forcedPiece,
      history: [...state.history],
    };
  }

  function getPublicState(): CheckersPublicState {
    updateStatus();
    return {
      board: state.board as any,
      turn: state.turn,
      status: state.status,
      forcedPiece: state.forcedPiece,
    };
  }

  function updateStatus() {
    const legal = getLegalMoves();
    if (legal.length === 0) {
      state.status = `${state.turn === "w" ? "White" : "Black"} has no moves. ${state.turn === "w" ? "Black" : "White"} wins.`;
    } else if (state.forcedPiece != null) {
      state.status = "Capture chain: continue jumping with the same piece.";
    } else {
      state.status = "";
    }
  }

  newGame();
  return { newGame, undo, getPublicState, getLegalMoves, getMovesFrom, playMove };
}

function sameMove(a: CheckersMove, b: CheckersMove) {
  return JSON.stringify(a.path) === JSON.stringify(b.path);
}

function startBoard() {
  const b = new Array<string | null>(64).fill(null);
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 8; x++) {
      if ((x + y) % 2 === 1) b[idx(x, y)] = "wM";
    }
  }
  for (let y = 5; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if ((x + y) % 2 === 1) b[idx(x, y)] = "bM";
    }
  }
  return b;
}

function generateMoves(st: any): CheckersMove[] {
  const color: "w" | "b" = st.turn;
  const captures: CheckersMove[] = [];
  const quiet: CheckersMove[] = [];

  const candidates: number[] = [];
  for (let i = 0; i < 64; i++) {
    const p = st.board[i];
    if (!p || pieceColor(p) !== color) continue;
    if (st.forcedPiece != null && st.forcedPiece !== i) continue;
    candidates.push(i);
  }

  for (const from of candidates) {
    const caps = captureSequencesFrom(st, from);
    for (const path of caps) captures.push({ path, capture: true });
  }

  if (captures.length > 0) return captures;
  if (st.forcedPiece != null) return [];

  for (const from of candidates) {
    const steps = quietMovesFrom(st, from);
    for (const to of steps) quiet.push({ path: [from, to], capture: false });
  }
  return quiet;
}

function quietMovesFrom(st: any, from: number) {
  const p = st.board[from];
  const color = pieceColor(p);
  const isKing = pieceType(p) === "K";
  const { x, y } = xy(from);
  const dirs: Array<[number, number]> = [];
  if (color === "w" || isKing) dirs.push([1, 1], [-1, 1]);
  if (color === "b" || isKing) dirs.push([1, -1], [-1, -1]);
  const res: number[] = [];
  for (const [dx, dy] of dirs) {
    const xx = x + dx;
    const yy = y + dy;
    if (!inBounds(xx, yy)) continue;
    const to = idx(xx, yy);
    if (!st.board[to]) res.push(to);
  }
  return res;
}

function captureSequencesFrom(st: any, from: number) {
  const p = st.board[from];
  if (!p) return [];
  const color = pieceColor(p) as "w" | "b";
  const isKing = pieceType(p) === "K";
  const sequences: number[][] = [];

  function dfs(board: Array<string | null>, square: number, path: number[], crowned: boolean) {
    const { x, y } = xy(square);
    const dirs: Array<[number, number]> = [];
    const kingNow = isKing || crowned;
    if (color === "w" || kingNow) dirs.push([1, 1], [-1, 1]);
    if (color === "b" || kingNow) dirs.push([1, -1], [-1, -1]);

    let extended = false;
    for (const [dx, dy] of dirs) {
      const mx = x + dx;
      const my = y + dy;
      const lx = x + dx * 2;
      const ly = y + dy * 2;
      if (!inBounds(lx, ly) || !inBounds(mx, my)) continue;
      const mid = idx(mx, my);
      const land = idx(lx, ly);
      const midP = board[mid];
      if (!midP || pieceColor(midP) !== opposite(color)) continue;
      if (board[land]) continue;

      extended = true;
      const nb = [...board];
      nb[land] = nb[square] ?? null;
      nb[square] = null;
      nb[mid] = null;
      const nextCrowned = crowned;
      dfs(nb, land, [...path, land], nextCrowned);
    }
    if (!extended && path.length > 1) sequences.push(path);
  }

  dfs(st.board, from, [from], false);
  return sequences;
}

function applyMove(st: any, m: CheckersMove) {
  const path = m.path;
  const from = path[0]!;
  const p: string = st.board[from];
  const color = pieceColor(p) as "w" | "b";
  const board = st.board as Array<string | null>;

  board[from] = null;
  let cur = from;
  for (let i = 1; i < path.length; i++) {
    const to = path[i]!;
    const a = xy(cur);
    const b = xy(to);
    if (Math.abs(a.x - b.x) === 2 && Math.abs(a.y - b.y) === 2) {
      const mid = idx((a.x + b.x) / 2, (a.y + b.y) / 2);
      board[mid] = null;
    }
    cur = to;
  }
  board[cur] = p;

  const { y } = xy(cur);
  if (pieceType(p) === "M") {
    if (color === "w" && y === 7) board[cur] = "wK";
    if (color === "b" && y === 0) board[cur] = "bK";
  }

  if (m.capture) {
    const temp = { ...st, board: board, turn: st.turn, forcedPiece: null };
    const more = captureSequencesFrom(temp, cur);
    if (more.length > 0) {
      st.forcedPiece = cur;
      return;
    }
  }

  st.forcedPiece = null;
  st.turn = opposite(st.turn);
}
