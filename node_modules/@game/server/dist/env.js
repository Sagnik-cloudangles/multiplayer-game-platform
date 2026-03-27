import { z } from "zod";
const schema = z
    .object({
    APP_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).optional(),
    DATABASE_URL: z.string().optional(),
    JWT_SECRET: z.string().optional(),
    BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(16).optional(),
})
    .passthrough();
export function getEnv() {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
        throw new Error(`Invalid environment: ${parsed.error.message}`);
    }
    const env = parsed.data;
    if (env.APP_ENV === "production") {
        if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
            throw new Error("JWT_SECRET must be set (>=32 chars) in production");
        }
        if (!env.DATABASE_URL) {
            throw new Error("DATABASE_URL must be set in production");
        }
    }
    return env;
}
//# sourceMappingURL=env.js.map