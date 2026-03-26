export type Color = "w" | "b";
export type ManOrKing = "M" | "K";
export type CheckersPiece = `${Color}${ManOrKing}`;

export type CheckersMove = {
  path: number[]; // includes from..to..to for multi-jump
  capture: boolean;
};

export type CheckersPublicState = {
  board: Array<CheckersPiece | null>; // 64
  turn: Color;
  status: string;
  forcedPiece: number | null;
};

export type CheckersEngine = {
  newGame(): void;
  undo(): { ok: true } | { ok: false; error: string };
  getPublicState(): CheckersPublicState;
  getLegalMoves(): CheckersMove[];
  getMovesFrom(from: number): CheckersMove[];
  playMove(move: CheckersMove): { ok: true } | { ok: false; error: string };
};

