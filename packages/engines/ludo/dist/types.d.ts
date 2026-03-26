export type LudoColorId = "red" | "green" | "yellow" | "blue";
export type LudoPlayer = {
    id: string;
    color: LudoColorId;
    name: string;
    finished: number;
};
export type LudoToken = {
    id: string;
    owner: string;
    color: LudoColorId;
    state: "yard" | "track" | "home" | "finished";
    trackIndex: number;
    homeIndex: number;
    coord?: {
        x: number;
        y: number;
    } | null;
};
export type LudoPublicState = {
    board: any;
    players: LudoPlayer[];
    tokens: LudoToken[];
    turnPlayerId: string | null;
    dice: number | null;
    lastRoll: number | null;
    phase: "idle" | "roll" | "move" | "over";
    message: string;
    movableTokenIds: string[];
    winners: string[];
    lastMove: any;
};
export type LudoEngine = {
    newGame(playerCount?: number): void;
    rollDice(): {
        ok: true;
        value: number;
        autoPassed?: boolean;
    } | {
        ok: false;
        error: string;
    };
    moveToken(tokenId: string): {
        ok: true;
        extra?: boolean;
    } | {
        ok: false;
        error: string;
    };
    getPublicState(): LudoPublicState;
};
//# sourceMappingURL=types.d.ts.map