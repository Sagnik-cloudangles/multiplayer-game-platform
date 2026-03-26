import { SignJWT, jwtVerify } from "jose";

export type AccessTokenClaims = {
  sub: string;
  name?: string;
  email?: string;
};

function secretKey() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be set and at least 32 chars");
  return new TextEncoder().encode(s);
}

export async function signAccessToken(claims: AccessTokenClaims, expiresIn = "7d") {
  return new SignJWT({ name: claims.name, email: claims.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(secretKey());
}

export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, secretKey());
  const sub = typeof payload.sub === "string" ? payload.sub : null;
  if (!sub) throw new Error("Invalid token");
  return {
    userId: sub,
    name: typeof payload.name === "string" ? payload.name : undefined,
    email: typeof payload.email === "string" ? payload.email : undefined,
  };
}

