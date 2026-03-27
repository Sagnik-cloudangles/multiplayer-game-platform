import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { getPrisma } from "../db.js";
import { signAccessToken } from "./jwt.js";
import { hashPassword, verifyPassword } from "./password.js";

const loginSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(1),
  })
  .strict();

const signupSchema = z
  .object({
    name: z.string().min(1).max(80),
    email: z.string().email(),
    password: z.string().min(6).max(200),
  })
  .strict();

type AuthOk = {
  ok: true;
  token: string;
  user: { id: string; name: string; email: string };
};

type AuthErr = {
  ok: false;
  error: string;
};

export async function registerAuthRoutes(app: FastifyInstance) {
  // If DATABASE_URL isn't set we run in in-memory mode; auth requires persistence.
  const prisma = process.env.DATABASE_URL ? getPrisma() : null;

  function makeUserId() {
    return `u_${crypto.randomUUID()}`;
  }

  app.post(
    "/api/auth/login",
    async (req: FastifyRequest, reply: FastifyReply): Promise<AuthOk | AuthErr> => {
      if (!prisma) return reply.code(501).send({ ok: false, error: "Auth requires DATABASE_URL (Prisma)" });

      const parsed = loginSchema.safeParse((req as any).body);
      if (!parsed.success) return reply.code(400).send({ ok: false, error: "Invalid payload" });

      const { email, password } = parsed.data;
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user?.passwordHash || !user.email) return reply.code(401).send({ ok: false, error: "Invalid email or password" });

      const isValid = await verifyPassword(password, user.passwordHash);
      if (!isValid) return reply.code(401).send({ ok: false, error: "Invalid email or password" });

      const token = await signAccessToken({
        sub: user.id,
        name: user.name,
        ...(user.email ? { email: user.email } : {}),
      });
      return reply.send({ ok: true, token, user: { id: user.id, name: user.name, email: user.email } });
    },
  );

  app.post(
    "/api/auth/signup",
    async (req: FastifyRequest, reply: FastifyReply): Promise<AuthOk | AuthErr> => {
      if (!prisma) return reply.code(501).send({ ok: false, error: "Auth requires DATABASE_URL (Prisma)" });

      const parsed = signupSchema.safeParse((req as any).body);
      if (!parsed.success) return reply.code(400).send({ ok: false, error: "Invalid payload" });

      const { name, email, password } = parsed.data;

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) return reply.code(409).send({ ok: false, error: "Email already in use" });

      const passwordHash = await hashPassword(password);
      const user = await prisma.user.create({ data: { id: makeUserId(), name, email, passwordHash } });
      const token = await signAccessToken({
        sub: user.id,
        name: user.name,
        ...(user.email ? { email: user.email } : {}),
      });
      // User email is guaranteed here by the create payload.
      return reply.send({ ok: true, token, user: { id: user.id, name: user.name, email: user.email ?? email } });
    },
  );
}
