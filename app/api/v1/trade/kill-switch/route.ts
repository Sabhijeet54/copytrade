import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';
import { BrokerFactory } from '@/services/brokers/factory';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';

export async function POST() {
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
    const exitResults: Array<{
      symbol: string;
      side: 'BUY' | 'SELL';
      quantity: number;
      success: boolean;
      brokerOrderId?: string;
      error?: string;
    }> = [];

    if (brokerAccount) {
      const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
        brokerAccount.id
      );

      if (brokerData?.credentials.accessToken && !brokerData.sessionExpired) {
        const adapter = BrokerFactory.createAdapter(
          brokerData.brokerAccount.brokerType,
          brokerData.credentials
        );

        await adapter.connect();
        const positions = await adapter.getPositions();

        const settledExits = await Promise.allSettled(
          positions
            .filter((position) => position.quantity !== 0)
            .map(async (position) => {
              const side: 'BUY' | 'SELL' = position.quantity > 0 ? 'SELL' : 'BUY';
              const quantity = Math.abs(position.quantity);

              try {
                const order = await adapter.placeOrder({
                  symbol: position.symbol,
                  side,
                  quantity,
                  orderType: 'MARKET',
                });

                return {
                  symbol: position.symbol,
                  side,
                  quantity,
                  success: true,
                  brokerOrderId: order.orderId,
                };
              } catch (error) {
                return {
                  symbol: position.symbol,
                  side,
                  quantity,
                  success: false,
                  error: error instanceof Error ? error.message : 'Exit order failed',
                };
              }
            })
        );

        settledExits.forEach((result) => {
          if (result.status === 'fulfilled') {
            exitResults.push(result.value);
          } else {
            exitResults.push({
              symbol: 'UNKNOWN',
              side: 'SELL',
              quantity: 0,
              success: false,
              error: result.reason instanceof Error ? result.reason.message : 'Exit order failed',
            });
          }
        });
      } else {
        exitResults.push({
          symbol: 'ALL',
          side: 'SELL',
          quantity: 0,
          success: false,
          error: 'Broker access token missing or expired',
        });
      }
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { isActive: false },
      }),
      prisma.follower.updateMany({
        where: { clientId: client.id },
        data: { status: 'INACTIVE' },
      }),
      prisma.clientCopySettings.upsert({
        where: { clientId: client.id },
        create: {
          clientId: client.id,
          autoCopyEnabled: false,
          lastActivityAt: new Date(),
        },
        update: {
          autoCopyEnabled: false,
          lastActivityAt: new Date(),
        },
      }),
    ]);

    await prisma.auditLog.create({
      data: {
        userId,
        action: 'KILL_SWITCH_TRIGGERED',
        entity: 'CLIENT',
        entityId: client.id,
        details: JSON.stringify({ exitResults }),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Kill switch executed. Account is now inactive and exit orders were sent.',
      exitResults,
    });
  } catch (error) {
    console.error('Kill switch error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
