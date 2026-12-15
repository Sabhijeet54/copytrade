// lib/utils/admin-auth.ts
// Resolves the logged-in user from the auth_token cookie. Returns null if not logged in.

import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) return null;

  const userId = await verifyToken(token);
  if (!userId) return null;

  return prisma.user.findUnique({ where: { id: userId } });
}

export async function getCurrentAdmin() {
  const user = await getCurrentUser();
  return user?.role === 'ADMIN' ? user : null;
}
