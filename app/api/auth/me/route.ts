import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';
import { cookies } from 'next/headers';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      console.warn('[AUTH] session missing', { route: '/api/auth/me', reason: 'no_auth_cookie' });
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = await verifyToken(token);

    if (!userId) {
      console.warn('[AUTH] session missing', { route: '/api/auth/me', reason: 'token_verification_failed' });
      return NextResponse.json(
        { error: 'Invalid token' },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatar: true,
        phone: true,
      },
    });

    if (!user) {
      console.warn('[AUTH] session missing', { route: '/api/auth/me', reason: 'user_not_found', userId });
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    console.info('[AUTH] session found', { route: '/api/auth/me', userId: user.id, role: user.role });

    return NextResponse.json({ user }, { status: 200 });
  } catch (error) {
    console.error('Get user error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
