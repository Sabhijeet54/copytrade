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

    // Get trader orders first
    const traderOrders = await prisma.traderOrder.findMany({
      where: { traderId: trader.id },
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    // Get all copied orders for those trader orders
    const copiedOrders = await prisma.copiedOrder.findMany({
      where: {
        traderOrderId: {
          in: traderOrders.map((o) => o.id),
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        traderOrder: true,
        client: {
          include: {
            user: true,
          },
        },
      },
    });

    return NextResponse.json({
      copiedOrders: copiedOrders.map((co) => ({
        id: co.id,
        symbol: co.symbol,
        side: co.side,
        quantity: co.signalQuantity,
        status: co.status,
        error: co.errorMessage,
        copiedAt: co.createdAt.toISOString(),
        clientName: co.client?.user?.name,
      })),
      total: copiedOrders.length,
    });
  } catch (error) {
    console.error('[TRADER_COPIED_ORDERS] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch copied orders' },
      { status: 500 }
    );
  }
}
