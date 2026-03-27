export type Color = "w" | "b";
export type ChessPieceType = "P" | "N" | "B" | "R" | "Q" | "K";
export type ChessPiece = `${Color}${ChessPieceType}`;
export type ChessMove = {
    from: number;
    to: number;
    promotion?: "Q" | "R" | "B" | "N" | "?";
    enPassant?: boolean;
    doublePawn?: boolean;
    castle?: "K" | "Q";
};
export type ChessPublicState = {
    board: Array<ChessPiece | null>;
    turn: Color;
    status: string;
    pendingPromotion: null | {
        from: number;
        to: number;
        color: Color;
    };
    castling: {
        wK: boolean;
        wQ: boolean;
        bK: boolean;
        bQ: boolean;
    };
    enPassant: null | number;
};
export type ChessEngine = {
    newGame(): void;
    undo(): {
        ok: true;
    } | {
        ok: false;
        error: string;
    };
    getPublicState(): ChessPublicState;
    getLegalMoves(): ChessMove[];
    getMovesFrom(from: number): ChessMove[];
    playMove(move: ChessMove): {
        ok: true;
        promotionRequired?: boolean;
    } | {
        ok: false;
        error: string;
    };
    promote(toPieceType: "Q" | "R" | "B" | "N"): {
        ok: true;
    } | {
        ok: false;
        error: string;
    };
};
//# sourceMappingURL=types.d.ts.map