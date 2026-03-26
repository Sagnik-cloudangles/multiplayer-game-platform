export type TetrisPieceType = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type TetrisActivePiece = {
    type: TetrisPieceType;
    x: number;
    y: number;
    rot: 0 | 1 | 2 | 3;
};
export type TetrisPublicState = {
    W: number;
    H: number;
    hidden: number;
    grid: number[][];
    active: TetrisActivePiece | null;
    next: TetrisActivePiece | null;
    score: number;
    lines: number;
    level: number;
    running: boolean;
    over: boolean;
    message: string;
};
export type TetrisEngine = {
    reset(): void;
    start(): void;
    pause(): void;
    tick(dtMs: number): void;
    moveLeft(): void;
    moveRight(): void;
    softDrop(): void;
    hardDrop(): void;
    rotateCW(): void;
    getPublicState(): TetrisPublicState;
};
//# sourceMappingURL=types.d.ts.map