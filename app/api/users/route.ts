import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/utils/token';
import { Role } from '@prisma/client';

// GET /api/users - List all users or get current user if me=true
export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = await verifyToken(token);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const me = searchParams.get('me') === 'true';

    // If requesting current user info
    if (me) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          avatar: true,
          isActive: true,
          createdAt: true,
        },
      });

      if (!user) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }

      // Get additional data based on role
      let additionalData: any = {};
      
      if (user.role === 'TRADER') {
        const trader = await prisma.trader.findUnique({
          where: { userId },
          select: {
            id: true,
            winRate: true,
            totalTrades: true,
            isVerified: true,
            rating: true,
            _count: {
              select: { followers: true, tradeSignals: true }
            }
          }
        });
        additionalData = { trader };
      } else if (user.role === 'CLIENT') {
        const client = await prisma.client.findUnique({
          where: { userId },
          select: {
            id: true,
            totalInvested: true,
            totalReturns: true,
            portfolioValue: true,
            _count: {
              select: { brokerAccounts: true, subscriptions: true }
            }
          }
        });
        additionalData = { client };
      }

      return NextResponse.json({ user, ...additionalData }, { status: 200 });
    }

    // Admin-only: List all users
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (user?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const skip = parseInt(searchParams.get('skip') || '0');
    const take = parseInt(searchParams.get('take') || '10');
    const role = searchParams.get('role');

    const where = role ? { role: role as Role } : {};

    const users = await prisma.user.findMany({
      where,
      skip,
      take,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatar: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const total = await prisma.user.count({ where });

    return NextResponse.json(
      {
        users,
        pagination: { skip, take, total },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get users error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
