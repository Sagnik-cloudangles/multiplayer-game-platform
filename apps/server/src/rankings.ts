import type { PrismaClient } from "@prisma/client";

export type LeaderboardRow = {
  userId: string;
  name: string;
  mu: number;
  sigma: number;
  rating: number; // conservative rating (mu - 3*sigma)
};

export function conservativeRating(mu: number, sigma: number) {
  return mu - 3 * sigma;
}

/**
 * Fetches leaderboard rows.
 * Sorting by conservative rating makes early accounts less likely to top the chart.
 */
export async function getLeaderboard(prisma: PrismaClient, gameId: string, limit: number): Promise<LeaderboardRow[]> {
  const rows = await prisma.rating.findMany({
    where: { gameId: gameId as any },
    include: { user: true },
    take: Math.min(200, Math.max(1, limit)),
  });

  return rows
    .map((r: any) => ({
      userId: r.userId,
      name: r.user.name,
      mu: r.mu,
      sigma: r.sigma,
      rating: conservativeRating(r.mu, r.sigma),
    }))
    .sort((a: LeaderboardRow, b: LeaderboardRow) => b.rating - a.rating)
    .slice(0, limit);
}
