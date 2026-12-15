import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { hashPassword, verifyPassword } from '@/lib/utils/password';
import { getCurrentUser } from '@/lib/utils/admin-auth';
import { resetPasswordSchema } from '@/lib/schemas/auth';

// POST /api/auth/change-password
// Logged-in user (admin, master or client) changes their own password.
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword) {
      return NextResponse.json({ error: 'Current password is required' }, { status: 400 });
    }

    const validation = resetPasswordSchema.shape.password.safeParse(newPassword);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || 'Invalid new password' },
        { status: 400 }
      );
    }

    const valid = await verifyPassword(currentPassword, user.password);
    if (!valid) {
      return NextResponse.json({ error: 'Current password is incorrect' }, { status: 401 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { password: await hashPassword(newPassword) },
    });

    return NextResponse.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('[AUTH] change password error', error);
    return NextResponse.json({ error: 'Failed to change password' }, { status: 500 });
  }
}
