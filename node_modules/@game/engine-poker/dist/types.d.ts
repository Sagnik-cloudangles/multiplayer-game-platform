export type Suit = "S" | "H" | "D" | "C";
export type Card = {
    rank: number;
    suit: Suit;
};
export type PokerStreet = "idle" | "preflop" | "flop" | "turn" | "river" | "showdown" | "handOver";
export type PokerActionType = "fold" | "check" | "call" | "bet" | "raise";
export type PokerAction = {
    type: PokerActionType;
    payload?: {
        amount?: number;
    };
};
export type PokerPlayer = {
    id: string;
    name: string;
    isAI: boolean;
    stack: number;
    bet: number;
    contributed: number;
    hole: Card[];
    folded: boolean;
    allIn: boolean;
};
export type PokerPublicState = {
    handId: number;
    blinds: {
        sb: number;
        bb: number;
    };
    street: PokerStreet;
    currentBet: number;
    minRaiseTo: number;
    board: Card[];
    pot: {
        total: number;
    };
    lastShowdown: any;
    players: PokerPlayer[];
    ui: {
        canPlayerAct: boolean;
        showOpponentHole: boolean;
        status: string;
        toCall: number;
        minBet: number;
        maxBet: number;
        pot: number;
        actions: Record<PokerActionType, boolean>;
    };
};
export type PokerEngine = {
    startNewHand(): void;
    playerAction(playerId: string, type: PokerActionType, payload?: any): {
        ok: true;
    } | {
        ok: false;
        error: string;
    };
    maybeRunAI(): Promise<void>;
    getPublicState(): PokerPublicState;
    getPublicStateFor(playerId: string): PokerPublicState;
};
//# sourceMappingURL=types.d.ts.map