// lib/utils/token-server.ts
// Server-only utilities - do NOT import in middleware or Edge Runtime code
// This file can use Node.js APIs safely

import crypto from "crypto";

/**
 * Generate random reset token (Server-only - uses Node.js crypto)
 * Only call this from server-side code (API routes, server components, etc.)
 * DO NOT use in middleware or Edge Runtime environments
 */
export function generateResetToken(): {
  token: string;
  expiresAt: Date;
} {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  return { token, expiresAt };
}
