import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/utils/token';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';
import { BrokerFactory } from '@/services/brokers/factory';

async function getAuthenticatedUserId() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) return null;
  const userId = await verifyToken(token);
  return userId || null;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const broker = await prisma.brokerAccount.findUnique({ where: { id } });

    if (!broker) {
      return NextResponse.json({ error: 'Broker account not found' }, { status: 404 });
    }

    if (broker.userId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(id);
    if (!brokerData?.credentials?.accessToken || !brokerData?.credentials?.apiKey) {
      return NextResponse.json(
        { error: 'Broker verification failed. Missing active session.' },
        { status: 400 }
      );
    }

    const adapter = BrokerFactory.createAdapter(
      brokerData.brokerAccount.brokerType,
      brokerData.credentials
    );

    await adapter.connect();
    const [profile, funds, holdings, positions] = await Promise.all([
      adapter.getProfile(),
      adapter.getFunds(),
      adapter.getHoldings(),
      adapter.getPositions(),
    ]);

    await prisma.$transaction(async (tx) => {
      await tx.brokerAccount.update({
        where: { id },
        data: {
          brokerUserId: profile.userId,
          accountNumber: profile.userId,
          balance: funds.balance,
          isActive: true,
          connectedAt: new Date(),
        },
      });

      await tx.holding.deleteMany({ where: { brokerAccountId: id } });
      if (holdings.length > 0) {
        await tx.holding.createMany({
          data: holdings.map((holding) => ({
            brokerAccountId: id,
            symbol: holding.symbol,
            quantity: holding.quantity,
            averagePrice: holding.averagePrice,
            currentPrice: holding.currentPrice,
            value: holding.value,
          })),
        });
      }

      await tx.position.deleteMany({ where: { brokerAccountId: id } });
      if (positions.length > 0) {
        await Promise.all(
          positions.map((position) =>
            tx.position.create({
              data: {
                brokerAccountId: id,
                symbol: position.symbol,
                quantity: position.quantity,
                averagePrice: position.averagePrice,
                currentPrice: position.currentPrice,
                PnL: position.pnl,
                PnLPercentage: position.pnlPercentage,
              },
            })
          )
        );
      }

      await tx.brokerSyncLog.create({
        data: {
          brokerAccountId: id,
          syncType: 'PROFILE',
          status: 'SUCCESS',
          itemsCount: holdings.length + positions.length,
        },
      });
    });

    return NextResponse.json({ message: 'Broker refreshed successfully' }, { status: 200 });
  } catch (error) {
    console.error('Refresh broker error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Broker verification failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const broker = await prisma.brokerAccount.findUnique({ where: { id } });
    if (!broker) {
      return NextResponse.json({ error: 'Broker account not found' }, { status: 404 });
    }

    if (broker.userId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await prisma.brokerAccount.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        userId,
        action: 'BROKER_DISCONNECTED',
        entity: 'BROKER_ACCOUNT',
        entityId: id,
      },
    });

    return NextResponse.json({ message: 'Broker account removed successfully' }, { status: 200 });
  } catch (error) {
    console.error('Delete broker error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
