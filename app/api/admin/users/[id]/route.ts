import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { hashPassword } from '@/lib/utils/password';
import { getCurrentAdmin } from '@/lib/utils/admin-auth';
import { deleteUserCascade } from '@/lib/utils/delete-user';
import { resetPasswordSchema } from '@/lib/schemas/auth';

type Params = { params: Promise<{ id: string }> };

// Admin can only manage CLIENT and TRADER (master) accounts here.
// Admin accounts are managed via /api/auth/change-password (own password only).

// PATCH /api/admin/users/[id]  body: { newPassword }  -> reset a client's/master's password
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized admin' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    const validation = resetPasswordSchema.shape.password.safeParse(newPassword);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || 'Invalid new password' },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (target.role === 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin password is changed from Settings only' },
        { status: 403 }
      );
    }

    await prisma.user.update({
      where: { id },
      data: { password: await hashPassword(newPassword) },
    });

    console.info('[ADMIN] password reset', { adminId: admin.id, targetId: id });
    return NextResponse.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('[ADMIN] reset password error', error);
    return NextResponse.json({ error: 'Failed to reset password' }, { status: 500 });
  }
}

// DELETE /api/admin/users/[id]  -> delete a client or master and all their data
export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized admin' }, { status: 401 });
    }

    const { id } = await params;
    if (id === admin.id) {
      return NextResponse.json({ error: 'You cannot delete your own account here' }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (target.role === 'ADMIN') {
      return NextResponse.json({ error: 'Admin accounts cannot be deleted here' }, { status: 403 });
    }

    await deleteUserCascade(target);

    console.info('[ADMIN] user deleted', { adminId: admin.id, targetId: id, role: target.role });
    return NextResponse.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('[ADMIN] delete user error', error);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}
