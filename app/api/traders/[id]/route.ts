import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/utils/token';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;

    const trader = await prisma.trader.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            name: true,
            email: true,
            avatar: true,
          },
        },
        _count: {
          select: { followers: true },
        },
      },
    });

    if (!trader) {
      return NextResponse.json({ error: 'Trader not found' }, { status: 404 });
    }

    const activeSignals = await prisma.tradeSignal.findMany({
      where: { traderId: trader.id, status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return NextResponse.json(
      {
        trader: {
          ...trader,
          followersCount: trader._count.followers,
        },
        activeSignals,
        plans: [
          { type: 'BASIC', price: trader.basicPlanFee },
          { type: 'PRO', price: trader.proPlanFee },
          { type: 'PREMIUM', price: trader.premiumPlanFee },
        ],
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get trader profile error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
