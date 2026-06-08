import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/utils/token';
import { CopyTradeExecutor } from '@/services/trading/copy-trade-executor';
import { z } from 'zod';
import jobQueue, { JobType } from '@/services/jobs/job-queue';

const createSignalSchema = z.object({
  symbol: z.string().min(1).max(10),
  side: z.enum(['BUY', 'SELL']),
  quantity: z.number().min(1),
  limitPrice: z.number().optional(),
  stopLoss: z.number().optional(),
  target: z.number().optional(),
  notes: z.string().max(1000).optional(),
});

// GET /api/signals - List signals for current user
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
    const status = searchParams.get('status') || 'ACTIVE';
    const clientFeed = searchParams.get('feed') === 'client';
    const clientTrades = searchParams.get('clientTrades') === 'true';

    if (clientFeed) {
      const client = await prisma.client.findUnique({ where: { userId } });
      if (!client) {
        return NextResponse.json({ error: 'Not a client' }, { status: 403 });
      }

      const activeSubscriptions = await prisma.subscription.findMany({
        where: {
          userId,
          status: 'ACTIVE',
        },
        select: { traderId: true },
      });

      const traderIds = activeSubscriptions
        .map((s) => s.traderId)
        .filter((id): id is string => Boolean(id));
      if (traderIds.length === 0) {
        return NextResponse.json({ signals: [] }, { status: 200 });
      }

      const signals = await prisma.tradeSignal.findMany({
        where: {
          traderId: { in: traderIds },
          status: status as any,
        },
        include: {
          trader: {
            include: {
              user: {
                select: { name: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      });

      return NextResponse.json({ signals }, { status: 200 });
    }

    if (clientTrades) {
      const client = await prisma.client.findUnique({ where: { userId } });
      if (!client) {
        return NextResponse.json({ error: 'Not a client' }, { status: 403 });
      }

      const copiedTrades = await prisma.copiedTrade.findMany({
        where: { clientId: client.id },
        include: {
          tradeSignal: {
            select: {
              symbol: true,
              side: true,
              limitPrice: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      return NextResponse.json({ copiedTrades }, { status: 200 });
    }

    // Get user's trader profile
    const trader = await prisma.trader.findUnique({
      where: { userId },
    });

    if (!trader) {
      return NextResponse.json({ error: 'Not a trader' }, { status: 403 });
    }

    const signals = await prisma.tradeSignal.findMany({
      where: {
        traderId: trader.id,
        status: status as any,
      },
      select: {
        id: true,
        symbol: true,
        side: true,
        quantity: true,
        limitPrice: true,
        stopLoss: true,
        target: true,
        notes: true,
        status: true,
        createdAt: true,
        closedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ signals }, { status: 200 });
  } catch (error) {
    console.error('Get signals error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/signals - Create a new signal and execute for followers
export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const validation = createSignalSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    // Get user's trader profile
    const trader = await prisma.trader.findUnique({
      where: { userId },
    });

    if (!trader) {
      return NextResponse.json({ error: 'Not a trader' }, { status: 403 });
    }

    // Create signal
    const signal = await prisma.tradeSignal.create({
      data: {
        traderId: trader.id,
        symbol: validation.data.symbol.toUpperCase(),
        side: validation.data.side,
        quantity: validation.data.quantity,
        limitPrice: validation.data.limitPrice,
        stopLoss: validation.data.stopLoss,
        target: validation.data.target,
        notes: validation.data.notes,
      },
    });

    // Enqueue copy trade execution job
    const jobId = jobQueue.enqueueJob(JobType.EXECUTE_SIGNAL, undefined, signal.id);

    // Log audit
    await prisma.auditLog.create({
      data: {
        userId,
        action: 'SIGNAL_CREATED',
        entity: 'TRADE_SIGNAL',
        entityId: signal.id,
        details: JSON.stringify({
          symbol: validation.data.symbol,
          side: validation.data.side,
          quantity: validation.data.quantity,
          jobId,
        }),
      },
    });

    return NextResponse.json(
      { 
        signal,
        jobId,
        message: 'Signal created successfully. Orders will be executed for followers.',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create signal error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
