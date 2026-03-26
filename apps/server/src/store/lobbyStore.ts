import type { PrismaClient } from "@prisma/client";

export type LobbyId = string;
export type UserId = string;

export type LobbyMemberDTO = {
  userId: UserId;
  name: string;
  role: "player" | "spectator";
  ready: boolean;
};

export type LobbyDTO = {
  id: LobbyId;
  code: string;
  ownerUserId: UserId;
  gameId: "chess" | "checkers" | "ludo" | "snake" | "tetris" | "poker" | null;
  members: LobbyMemberDTO[];
  activePlayerUserIds: UserId[];
};

export type CreateLobbyInput = {
  id: string;
  code: string;
  ownerUserId: string;
  ownerName: string;
  gameId: LobbyDTO["gameId"];
};

export interface LobbyStore {
  kind: "memory" | "prisma";
  createLobby(input: CreateLobbyInput): Promise<LobbyDTO>;
  getLobby(lobbyId: string): Promise<LobbyDTO | null>;
  getLobbyByCode(code: string): Promise<LobbyDTO | null>;
  listLobbies(): Promise<Array<{ id: string; code: string; gameId: LobbyDTO["gameId"]; members: number }>>;
  ensureMember(lobbyId: string, userId: string, name: string, role: LobbyMemberDTO["role"]): Promise<LobbyDTO>;
  setGame(lobbyId: string, userId: string, gameId: LobbyDTO["gameId"]): Promise<{ ok: true } | { ok: false; error: string }>; // host only
  setRoles(lobbyId: string, userId: string, activePlayerUserIds: string[]): Promise<{ ok: true } | { ok: false; error: string }>; // host only
  setReady(lobbyId: string, userId: string, ready: boolean): Promise<{ ok: true } | { ok: false; error: string }>;
  appendChatMessage(lobbyId: string, userId: string, name: string, text: string, tsMs: number): Promise<{ id: string }>;
  getRecentChat(lobbyId: string, limit: number): Promise<Array<{ id: string; userId: string; name: string; text: string; tsMs: number }>>;
}

export function createMemoryLobbyStore() {
  type Lobby = LobbyDTO;

  const lobbies = new Map<string, Lobby>();
  const lobbyByCode = new Map<string, string>();
  const chatByLobby = new Map<string, Array<{ id: string; userId: string; name: string; text: string; tsMs: number }>>();

  function assertHost(lobby: Lobby, userId: string) {
    if (lobby.ownerUserId !== userId) return { ok: false as const, error: "Only host can do that" };
    return { ok: true as const };
  }

  async function withLobby(lobbyId: string) {
    return lobbies.get(lobbyId) ?? null;
  }

  function cloneLobby(lobby: Lobby): Lobby {
    return {
      ...lobby,
      members: lobby.members.map((m) => ({ ...m })),
      activePlayerUserIds: [...lobby.activePlayerUserIds],
    };
  }

  const store: LobbyStore = {
    kind: "memory",
    async createLobby(input) {
      const lobby: Lobby = {
        id: input.id,
        code: input.code,
        ownerUserId: input.ownerUserId,
        gameId: input.gameId,
        members: [{ userId: input.ownerUserId, name: input.ownerName, role: "player", ready: false }],
        activePlayerUserIds: [],
      };
      lobbies.set(lobby.id, lobby);
      lobbyByCode.set(lobby.code, lobby.id);
      return cloneLobby(lobby);
    },
    async getLobby(lobbyId) {
      const lobby = await withLobby(lobbyId);
      return lobby ? cloneLobby(lobby) : null;
    },
    async getLobbyByCode(code) {
      const id = lobbyByCode.get(code);
      if (!id) return null;
      const lobby = await withLobby(id);
      return lobby ? cloneLobby(lobby) : null;
    },
    async listLobbies() {
      return [...lobbies.values()].map((l) => ({ id: l.id, code: l.code, gameId: l.gameId, members: l.members.length }));
    },
    async ensureMember(lobbyId, userId, name, role) {
      const lobby = await withLobby(lobbyId);
      if (!lobby) throw new Error("Lobby not found");
      if (!lobby.members.some((m) => m.userId === userId)) {
        if (lobby.members.length >= 4) throw new Error("Lobby is full (max 4)."
        );
        lobby.members.push({ userId, name, role, ready: false });
      }
      return cloneLobby(lobby);
    },
    async setGame(lobbyId, userId, gameId) {
      const lobby = await withLobby(lobbyId);
      if (!lobby) return { ok: false, error: "Lobby not found" };
      const host = assertHost(lobby, userId);
      if (!host.ok) return host;
      lobby.gameId = gameId;
      lobby.activePlayerUserIds = [];
      for (const m of lobby.members) m.ready = false;
      return { ok: true };
    },
    async setRoles(lobbyId, userId, activePlayerUserIds) {
      const lobby = await withLobby(lobbyId);
      if (!lobby) return { ok: false, error: "Lobby not found" };
      const host = assertHost(lobby, userId);
      if (!host.ok) return host;
      lobby.activePlayerUserIds = activePlayerUserIds;
      for (const m of lobby.members) {
        m.role = lobby.activePlayerUserIds.includes(m.userId) ? "player" : "spectator";
        m.ready = false;
      }
      return { ok: true };
    },
    async setReady(lobbyId, userId, ready) {
      const lobby = await withLobby(lobbyId);
      if (!lobby) return { ok: false, error: "Lobby not found" };
      const member = lobby.members.find((m) => m.userId === userId);
      if (!member) return { ok: false, error: "Not in lobby" };
      member.ready = ready;
      return { ok: true };
    },
    async appendChatMessage(lobbyId, userId, name, text, tsMs) {
      const id = `msg_${crypto.randomUUID()}`;
      const list = chatByLobby.get(lobbyId) ?? [];
      list.push({ id, userId, name, text, tsMs });
      chatByLobby.set(lobbyId, list.slice(-200));
      return { id };
    },
    async getRecentChat(lobbyId, limit) {
      const list = chatByLobby.get(lobbyId) ?? [];
      return list.slice(-Math.max(0, limit));
    },
  };

  return store;
}

export function createPrismaLobbyStore(prisma: PrismaClient): LobbyStore {
  async function toDTO(lobby: any): Promise<LobbyDTO> {
    return {
      id: lobby.id,
      code: lobby.code,
      ownerUserId: lobby.ownerUserId,
      gameId: lobby.gameId ?? null,
      activePlayerUserIds: lobby.activePlayerUserIds ?? [],
      members: (lobby.members ?? []).map((m: any) => ({
        userId: m.userId,
        name: m.user?.name ?? "Guest",
        role: m.role === "PLAYER" ? "player" : "spectator",
        ready: !!m.ready,
      })),
    };
  }

  async function upsertUser(userId: string, name: string) {
    await prisma.user.upsert({
      where: { id: userId },
      update: { name },
      create: { id: userId, name },
    });
  }

  return {
    kind: "prisma",
    async createLobby(input) {
      await upsertUser(input.ownerUserId, input.ownerName);

      // Rare: code collision. If it happens, the caller should retry.
      const lobby = await prisma.lobby.create({
        data: {
          id: input.id,
          code: input.code,
          ownerUserId: input.ownerUserId,
          gameId: input.gameId ?? null,
          activePlayerUserIds: [],
          members: {
            create: {
              userId: input.ownerUserId,
              role: "PLAYER",
              ready: false,
            },
          },
        },
        include: { members: { include: { user: true } } },
      });
      return toDTO(lobby);
    },
    async getLobby(lobbyId) {
      const lobby = await prisma.lobby.findUnique({
        where: { id: lobbyId },
        include: { members: { include: { user: true } } },
      });
      return lobby ? toDTO(lobby) : null;
    },
    async getLobbyByCode(code) {
      const lobby = await prisma.lobby.findUnique({
        where: { code },
        include: { members: { include: { user: true } } },
      });
      return lobby ? toDTO(lobby) : null;
    },
    async listLobbies() {
      const lobbies = await prisma.lobby.findMany({
        orderBy: { createdAt: "desc" },
        select: { id: true, code: true, gameId: true, _count: { select: { members: true } } },
        take: 100,
      });
      return lobbies.map((l: any) => ({ id: l.id, code: l.code, gameId: (l.gameId as any) ?? null, members: l._count.members }));
    },
    async ensureMember(lobbyId, userId, name, role) {
      await upsertUser(userId, name);

      const lobby = await prisma.lobby.findUnique({
        where: { id: lobbyId },
        select: { id: true, ownerUserId: true, _count: { select: { members: true } } },
      });
      if (!lobby) throw new Error("Lobby not found");

      const existing = await prisma.lobbyMember.findUnique({
        where: { lobbyId_userId: { lobbyId, userId } },
      });
      if (!existing) {
        if (lobby._count.members >= 4) throw new Error("Lobby is full (max 4)."
        );
        await prisma.lobbyMember.create({
          data: {
            lobbyId,
            userId,
            role: role === "player" ? "PLAYER" : "SPECTATOR",
            ready: false,
          },
        });
      }

      const full = await prisma.lobby.findUnique({
        where: { id: lobbyId },
        include: { members: { include: { user: true } } },
      });
      if (!full) throw new Error("Lobby not found");
      return toDTO(full);
    },
    async setGame(lobbyId, userId, gameId) {
      const lobby = await prisma.lobby.findUnique({ where: { id: lobbyId }, select: { ownerUserId: true } });
      if (!lobby) return { ok: false, error: "Lobby not found" };
      if (lobby.ownerUserId !== userId) return { ok: false, error: "Only host can set game" };

      await prisma.lobby.update({
        where: { id: lobbyId },
        data: {
          gameId: gameId ?? null,
          activePlayerUserIds: [],
          members: { updateMany: { where: { lobbyId }, data: { ready: false } } },
        },
      });
      return { ok: true };
    },
    async setRoles(lobbyId, userId, activePlayerUserIds) {
      const lobby = await prisma.lobby.findUnique({
        where: { id: lobbyId },
        include: { members: true },
      });
      if (!lobby) return { ok: false, error: "Lobby not found" };
      if (lobby.ownerUserId !== userId) return { ok: false, error: "Only host can assign roles" };

      await prisma.lobby.update({
        where: { id: lobbyId },
        data: { activePlayerUserIds },
      });
      // Update member roles + clear ready.
      for (const m of lobby.members) {
        const role = activePlayerUserIds.includes(m.userId) ? "PLAYER" : "SPECTATOR";
        await prisma.lobbyMember.update({
          where: { id: m.id },
          data: { role, ready: false },
        });
      }
      return { ok: true };
    },
    async setReady(lobbyId, userId, ready) {
      const member = await prisma.lobbyMember.findUnique({ where: { lobbyId_userId: { lobbyId, userId } } });
      if (!member) return { ok: false, error: "Not in lobby" };
      await prisma.lobbyMember.update({ where: { id: member.id }, data: { ready } });
      return { ok: true };
    },
    async appendChatMessage(lobbyId, userId, name, text, tsMs) {
      await upsertUser(userId, name);
      const msg = await prisma.chatMessage.create({
        data: {
          lobbyId,
          userId,
          text,
          ts: new Date(tsMs),
        },
        select: { id: true },
      });
      return { id: msg.id };
    },
    async getRecentChat(lobbyId, limit) {
      const msgs = await prisma.chatMessage.findMany({
        where: { lobbyId },
        orderBy: { ts: "desc" },
        take: Math.min(200, Math.max(1, limit)),
        include: { user: true },
      });
      return msgs
        .reverse()
        .map((m: any) => ({ id: m.id, userId: m.userId, name: m.user.name, text: m.text, tsMs: m.ts.getTime() }));
    },
  };
}
