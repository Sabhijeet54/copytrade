import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';

async function getTraderUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) return null;
  const userId = await verifyToken(token);
  if (!userId) return null;
  return prisma.user.findUnique({
    where: { id: userId },
    include: { trader: true },
  });
}

export async function GET(request: NextRequest) {
  try {
    const user = await getTraderUser();
    if (!user || user.role !== 'TRADER' || !user.trader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const trader = user.trader;

    if (!trader) {
      return NextResponse.json({ error: 'Trader not found' }, { status: 404 });
    }

    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '10');
    const offset = parseInt(url.searchParams.get('offset') || '0');

    const orders = await prisma.traderOrder.findMany({
      where: {
        traderId: trader.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
      skip: offset,
    });

    return NextResponse.json({
      orders: orders.map((order) => ({
        id: order.id,
        symbol: order.symbol,
        side: order.side,
        quantity: order.quantity,
        price: order.price,
        status: order.status,
        brokerOrderId: order.brokerOrderId,
        detectedAt: order.createdAt.toISOString(),
      })),
      total: orders.length,
    });
  } catch (error) {
    console.error('[TRADER_ORDERS] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch orders' },
      { status: 500 }
    );
  }
}
