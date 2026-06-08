import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/utils/token';

// GET /api/traders - List all traders
export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    const userId = token ? await verifyToken(token) : null;

    if (!token || !userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const me = searchParams.get('me') === 'true';
    const skip = parseInt(searchParams.get('skip') || '0');
    const take = parseInt(searchParams.get('take') || '10');
    const verified = searchParams.get('verified');

    if (me) {
      const trader = await prisma.trader.findUnique({
        where: { userId },
        select: {
          id: true,
          winRate: true,
          totalTrades: true,
          totalReturnPercentage: true,
          rating: true,
          isVerified: true,
        },
      });

      if (!trader) {
        return NextResponse.json({ error: 'Trader not found' }, { status: 404 });
      }

      return NextResponse.json({ trader }, { status: 200 });
    }

    const traders = await prisma.trader.findMany({
      where: verified === 'true' ? { isVerified: true } : {},
      skip,
      take,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        _count: {
          select: { tradeSignals: true },
        },
      },
      orderBy: { winRate: 'desc' },
    });

    const total = await prisma.trader.count();

    return NextResponse.json(
      {
        traders,
        pagination: { skip, take, total },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get traders error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
