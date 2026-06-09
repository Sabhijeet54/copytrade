import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';

async function getClientUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) return null;
  const userId = await verifyToken(token);
  if (!userId) return null;
  return prisma.user.findUnique({
    where: { id: userId },
    include: { client: true },
  });
}

export async function GET(request: NextRequest) {
  try {
    const user = await getClientUser();
    if (!user || user.role !== 'CLIENT' || !user.client) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const client = user.client;

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '20');
    const offset = parseInt(url.searchParams.get('offset') || '0');

    const trades = await prisma.copiedOrder.findMany({
      where: {
        clientId: client.id,
      },
      include: {
        traderOrder: {
          include: {
            trader: {
              include: {
                user: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
      skip: offset,
    });

    return NextResponse.json({
      trades: trades.map((trade) => ({
        id: trade.id,
        symbol: trade.symbol,
        side: trade.side,
        signalQuantity: trade.signalQuantity,
        executionQuantity: trade.executionQuantity,
        signalPrice: trade.signalPrice,
        executionPrice: trade.executionPrice,
        status: trade.status,
        brokerOrderId: trade.brokerOrderId,
        errorMessage: trade.errorMessage,
        executedAt: trade.executedAt?.toISOString() || trade.createdAt.toISOString(),
        traderName: trade.traderOrder?.trader?.user?.name,
      })),
      total: trades.length,
    });
  } catch (error) {
    console.error('[CLIENT_COPIED_TRADES] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch copied trades' },
      { status: 500 }
    );
  }
}
