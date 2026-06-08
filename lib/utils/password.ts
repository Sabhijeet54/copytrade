// lib/utils/password.ts

import crypto from "crypto";

/**
 * Hash a password using PBKDF2
 * For demo/development - use bcrypt in production
 */
export async function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    resolve(`${salt}:${hash}`);
  });
}

/**
 * Verify password against hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    try {
      const [salt, storedHash] = hash.split(':');
      const computedHash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
      resolve(computedHash === storedHash);
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Production implementation with bcrypt:
 * 
 * import bcrypt from 'bcrypt';
 * 
 * export async function hashPassword(password: string): Promise<string> {
 *   return bcrypt.hash(password, 10);
 * }
 * 
 * export async function verifyPassword(password: string, hash: string): Promise<boolean> {
 *   return bcrypt.compare(password, hash);
 * }
 */
