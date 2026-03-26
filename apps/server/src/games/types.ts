export type GameId = "chess" | "checkers" | "ludo" | "snake" | "tetris" | "poker";

export type Role = "player" | "spectator";

export type Participant = {
  userId: string;
  name: string;
  role: Role;
  seatId?: string; // engine seat id when applicable
};

export type GameActionEnvelope = {
  type: string;
  payload?: any;
};

export type GameSession = {
  id: string;
  lobbyId: string;
  gameId: GameId;
  createdAt: number;
  endedAt?: number | null;
  result?: any;
  persisted?: {
    started?: boolean;
    ended?: boolean;
  };
  serverSeq: number;
  participants: Participant[];
  adapter: GameAdapter;
};

export type ApplyResult =
  | { ok: true; broadcast: boolean }
  | { ok: false; error: string };

export type GameAdapter = {
  /** Return a full state snapshot appropriate for user (hide secrets). */
  getStateFor(userId: string): any;
  /** Apply a user action. Must validate turn/role/legality. */
  applyAction(userId: string, action: GameActionEnvelope): ApplyResult;
  /** Optional server-tick for real-time games (e.g., Tetris). Return true if state may have changed. */
  tick?: (dtMs: number) => boolean;
  /** Optional: return game result if finished (for rankings/persistence). */
  getResult?: () => null | { finished: true; winners: string[]; meta?: any };
};
