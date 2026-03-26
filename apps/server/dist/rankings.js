export function conservativeRating(mu, sigma) {
    return mu - 3 * sigma;
}
/**
 * Fetches leaderboard rows.
 * Sorting by conservative rating makes early accounts less likely to top the chart.
 */
export async function getLeaderboard(prisma, gameId, limit) {
    const rows = await prisma.rating.findMany({
        where: { gameId: gameId },
        include: { user: true },
        take: Math.min(200, Math.max(1, limit)),
    });
    return rows
        .map((r) => ({
        userId: r.userId,
        name: r.user.name,
        mu: r.mu,
        sigma: r.sigma,
        rating: conservativeRating(r.mu, r.sigma),
    }))
        .sort((a, b) => b.rating - a.rating)
        .slice(0, limit);
}
//# sourceMappingURL=rankings.js.map