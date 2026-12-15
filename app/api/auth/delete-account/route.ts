import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { verifyPassword } from '@/lib/utils/password';
import { verifyToken } from '@/lib/utils/token';
import { cookies } from 'next/headers';
import { deleteUserCascade } from '@/lib/utils/delete-user';

const deleteAccountSchema = {
  password: (val: unknown) => typeof val === 'string' && val.length > 0,
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { password } = body;

    // Validate password provided
    if (!password || typeof password !== 'string') {
      return NextResponse.json(
        { error: 'Password is required' },
        { status: 400 }
      );
    }

    // Get auth token from cookie
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Verify token
    const userId = await verifyToken(token);
    if (!userId) {
      return NextResponse.json(
        { error: 'Invalid or expired token' },
        { status: 401 }
      );
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Verify password
    const isPasswordValid = await verifyPassword(password, user.password);
    if (!isPasswordValid) {
      console.warn('[AUTH] delete account failed - invalid password', { userId });
      return NextResponse.json(
        { error: 'Invalid password' },
        { status: 401 }
      );
    }

    await deleteUserCascade(user);


    // Clear auth cookie
    const newCookieStore = await cookies();
    newCookieStore.delete('auth_token');

    console.info('[AUTH] account deleted successfully', { userId, email: user.email });

    return NextResponse.json(
      { message: 'Account deleted successfully' },
      { status: 200 }
    );
  } catch (error) {
    console.error('[AUTH] delete account error', error);
    return NextResponse.json(
      { error: 'Failed to delete account' },
      { status: 500 }
    );
  }
}
