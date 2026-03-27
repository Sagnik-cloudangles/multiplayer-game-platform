import type { PrismaClient } from "@prisma/client";
import type { GameSession } from "./games/types.js";

/**
 * Persists a session header and minimal events.
 *
 * For MVP we only store:
 * - one row in GameSession
 * - one "result" event when finished
 */
export async function persistSessionIfNeeded(prisma: PrismaClient, s: GameSession) {
  if (s.persisted?.started) return;

  await prisma.gameSession.create({
    data: {
      id: s.id,
      lobbyId: s.lobbyId,
      gameId: s.gameId as any,
      createdAt: new Date(s.createdAt),
    },
  });

  s.persisted = { ...(s.persisted ?? {}), started: true };
}

export async function persistResultIfNeeded(prisma: PrismaClient, s: GameSession) {
  if (!s.endedAt || !s.result) return;
  if (s.persisted?.ended) return;

  await prisma.gameSession.update({
    where: { id: s.id },
    data: { endedAt: new Date(s.endedAt), result: s.result },
  });

  await prisma.gameEvent.create({
    data: {
      sessionId: s.id,
      serverSeq: s.serverSeq,
      type: "result",
      payload: s.result,
      ts: new Date(s.endedAt),
    },
  });

  s.persisted = { ...(s.persisted ?? {}), ended: true };
}

