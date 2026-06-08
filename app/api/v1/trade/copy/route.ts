import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';
import { BasicCopyTradeCopier } from '@/services/trading/basic-copy-trade-copier';

const copyTradeSchema = z.object({
  stock_symbol: z.string().trim().min(1).max(30),
  transaction_type: z.enum(['BUY', 'SELL']),
  quantity: z.coerce.number().int().positive(),
  price: z.coerce.number().positive().optional(),
  order_type: z.enum(['MARKET', 'LIMIT', 'SL-MARKET']).default('MARKET'),
  product_type: z.enum(['MIS', 'CNC']).default('MIS'),
});

async function getTraderUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) return null;

  const userId = await verifyToken(token);
  if (!userId) return null;

  const trader = await prisma.trader.findUnique({ where: { userId } });
  if (!trader) return null;

  return { userId, trader };
}

function parseFailureMessages(value: string | null) {
  if (!value) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [{ error: value }];
  } catch {
    return [{ error: value }];
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getTraderUser();
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized trader' }, { status: 401 });
    }

    const body = await request.json();
    const validation = copyTradeSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    if (validation.data.order_type === 'LIMIT' && !validation.data.price) {
      return NextResponse.json(
        { error: 'Price is required for LIMIT orders' },
        { status: 400 }
      );
    }

    const broadcastingAccount = await prisma.brokerAccount.findFirst({
      where: {
        userId: auth.userId,
        isActive: true,
        apiKey: { not: null },
        apiSecret: { not: null },
      },
      select: { id: true },
    });

    if (!broadcastingAccount) {
      return NextResponse.json(
        { error: 'Master broadcasting credentials are not linked' },
        { status: 403 }
      );
    }

    const result = await BasicCopyTradeCopier.copyTrade({
      traderId: auth.trader.id,
      userId: auth.userId,
      stockSymbol: validation.data.stock_symbol,
      transactionType: validation.data.transaction_type,
      quantity: validation.data.quantity,
      price: validation.data.price,
      orderType: validation.data.order_type,
      productType: validation.data.product_type,
    });

    return NextResponse.json(
      {
        message: 'Copy trade dispatched',
        ...result,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Copy trade error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const auth = await getTraderUser();
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized trader' }, { status: 401 });
    }

    const logs = await prisma.signalExecutionLog.findMany({
      where: { traderId: auth.trader.id },
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        tradeSignal: {
          select: {
            symbol: true,
            side: true,
            limitPrice: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        logs: logs.map((log) => ({
          id: log.id,
          timestamp: log.createdAt,
          stockSymbol: log.tradeSignal.symbol,
          action: log.tradeSignal.side,
          masterExecutionPrice: log.tradeSignal.limitPrice,
          followersCopiedCount: log.successCount,
          totalFollowers: log.totalFollowers,
          successCount: log.successCount,
          failureCount: log.failureCount,
          errorMessages: parseFailureMessages(log.errorMessage),
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Copy trade logs error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
