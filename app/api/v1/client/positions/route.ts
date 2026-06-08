import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';
import { BrokerFactory } from '@/services/brokers/factory';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';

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

    const client = await prisma.client.findUnique({
      where: { userId },
      include: {
        brokerAccounts: {
          where: { isActive: true },
          orderBy: { connectedAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!client) {
      return NextResponse.json({ error: 'Not a client' }, { status: 403 });
    }

    const brokerAccount = client.brokerAccounts[0];
    if (!brokerAccount) {
      return NextResponse.json({ positions: [], brokerAccount: null }, { status: 200 });
    }

    const { searchParams } = new URL(request.url);
    const refresh = searchParams.get('refresh') === 'true';

    if (refresh) {
      const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
        brokerAccount.id
      );

      if (brokerData?.credentials.accessToken) {
        const adapter = BrokerFactory.createAdapter(
          brokerData.brokerAccount.brokerType,
          brokerData.credentials
        );

        await adapter.connect();
        const livePositions = await adapter.getPositions();

        for (const position of livePositions) {
          await prisma.position.upsert({
            where: {
              brokerAccountId_symbol: {
                brokerAccountId: brokerAccount.id,
                symbol: position.symbol,
              },
            },
            create: {
              brokerAccountId: brokerAccount.id,
              symbol: position.symbol,
              quantity: position.quantity,
              averagePrice: position.averagePrice,
              currentPrice: position.currentPrice,
              PnL: position.pnl,
              PnLPercentage: position.pnlPercentage,
            },
            update: {
              quantity: position.quantity,
              averagePrice: position.averagePrice,
              currentPrice: position.currentPrice,
              PnL: position.pnl,
              PnLPercentage: position.pnlPercentage,
            },
          });
        }
      }
    }

    const brokerPositions = await prisma.position.findMany({
      where: { brokerAccountId: brokerAccount.id },
      select: {
        symbol: true,
        PnL: true,
      },
    });
    const pnlBySymbol = new Map(
      brokerPositions.map((position) => [position.symbol, position.PnL])
    );

    const copiedTrades = await prisma.copyTradeExecution.findMany({
      where: {
        clientId: client.id,
        brokerAccountId: brokerAccount.id,
        status: 'EXECUTED',
      },
      orderBy: { executedAt: 'desc' },
      select: {
        id: true,
        symbol: true,
        side: true,
        executionQuantity: true,
        executionPrice: true,
        signalPrice: true,
        executedAt: true,
      },
      take: 100,
    });

    return NextResponse.json({
      brokerAccount: {
        id: brokerAccount.id,
        brokerType: brokerAccount.brokerType,
        hasToken: true,
        isActive: brokerAccount.isActive,
      },
      positions: copiedTrades.map((trade) => ({
        id: trade.id,
        symbol: trade.symbol,
        side: trade.side,
        averagePrice: trade.executionPrice || trade.signalPrice || 0,
        quantity: trade.executionQuantity,
        PnL: pnlBySymbol.get(trade.symbol) || 0,
        updatedAt: trade.executedAt,
      })),
    });
  } catch (error) {
    console.error('Client positions error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
