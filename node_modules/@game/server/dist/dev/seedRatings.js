import { getPrisma } from "../db.js";
/**
 * Dev-only helper to populate some ratings.
 * Run with:
 *   DATABASE_URL=... node apps/server/dist/dev/seedRatings.js
 */
async function main() {
    if (!process.env.DATABASE_URL)
        throw new Error("DATABASE_URL required");
    const prisma = getPrisma();
    await prisma.$connect();
    const users = [
        { id: "u_alice", name: "Alice" },
        { id: "u_bob", name: "Bob" },
        { id: "u_cara", name: "Cara" },
    ];
    for (const u of users) {
        await prisma.user.upsert({ where: { id: u.id }, update: { name: u.name }, create: { id: u.id, name: u.name } });
    }
    const ratings = [
        { userId: "u_alice", gameId: "chess", mu: 27, sigma: 7.5 },
        { userId: "u_bob", gameId: "chess", mu: 25, sigma: 6.9 },
        { userId: "u_cara", gameId: "chess", mu: 29, sigma: 8.2 },
    ];
    for (const r of ratings) {
        await prisma.rating.upsert({
            where: { userId_gameId: { userId: r.userId, gameId: r.gameId } },
            update: { mu: r.mu, sigma: r.sigma },
            create: { userId: r.userId, gameId: r.gameId, mu: r.mu, sigma: r.sigma },
        });
    }
    console.log("Seeded ratings");
    await prisma.$disconnect();
}
await main();
//# sourceMappingURL=seedRatings.js.map