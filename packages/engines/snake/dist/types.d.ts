export type SnakePlayer = {
    id: string;
    color: string;
    name: string;
    pos: number;
};
export type SnakePublicState = {
    players: SnakePlayer[];
    turnPlayerId: string | null;
    dice: number | null;
    lastRoll: number | null;
    phase: "idle" | "roll" | "anim" | "over";
    message: string;
    jumps: Array<{
        from: number;
        to: number;
    }>;
    lastStep: null | {
        playerId: string;
        roll: number;
        from: number;
        to: number;
        jumpTo: number | null;
    };
};
export type SnakeEngine = {
    newGame(playerCount?: number): void;
    rollDice(): {
        ok: true;
        value: number;
        moved?: boolean;
        win?: boolean;
    } | {
        ok: false;
        error: string;
    };
    getPublicState(): SnakePublicState;
};
//# sourceMappingURL=types.d.ts.map