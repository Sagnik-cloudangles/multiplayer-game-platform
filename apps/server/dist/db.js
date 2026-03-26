import { PrismaClient } from "@prisma/client";
/**
 * Prisma singleton.
 *
 * In dev (node --watch), creating multiple clients can exhaust DB connections.
 */
export function getPrisma() {
    if (!globalThis.__prisma) {
        globalThis.__prisma = new PrismaClient({
            log: process.env.PRISMA_LOG_QUERIES ? ["query", "warn", "error"] : ["warn", "error"],
        });
    }
    return globalThis.__prisma;
}
//# sourceMappingURL=db.js.map