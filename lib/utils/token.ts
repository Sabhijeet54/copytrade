// lib/utils/token.ts
// Token utilities compatible with Edge Runtime
// For server-only functions (like generateResetToken), use token-server.ts instead

import { jwtVerify, SignJWT } from "jose";

const secret = new TextEncoder().encode(
  process.env.NEXTAUTH_SECRET || "dev-secret-change-in-production"
);

/**
 * Generate JWT token
 */
export async function generateToken(userId: string): Promise<string> {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(secret);
}

export async function generateRoleToken(userId: string, role: string): Promise<string> {
  return new SignJWT({ userId, role })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('7d')
    .sign(secret);
}

/**
 * Verify JWT token (async)
 * Use this in API routes and server components
 * For middleware, verify token exists and is well-formed, but full verification should happen in API routes
 */
export async function verifyToken(token: string): Promise<string | null> {
  try {
    const verified = await jwtVerify(token, secret);
    const payload = verified.payload as any;
    return payload.userId || null;
  } catch (error) {
    return null;
  }
}
