import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';

async function getClientUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) return null;

  const userId = await verifyToken(token);
  if (!userId) return null;

  return prisma.user.findUnique({
    where: { id: userId },
    include: {
      client: true,
      brokerAccounts: {
        orderBy: { connectedAt: 'desc' },
        take: 1,
        include: { brokerSession: true },
      },
    },
  });
}

export async function GET() {
  try {
    const user = await getClientUser();

    if (!user || user.role !== 'CLIENT' || !user.client) {
      return NextResponse.json({ error: 'Unauthorized client' }, { status: 401 });
    }

    const broker = user.brokerAccounts[0] || null;

    return NextResponse.json({
      user: {
        name: user.name,
        email: user.email,
      },
      broker: broker
        ? {
            id: broker.id,
            brokerType: broker.brokerType,
            brokerUserId: broker.brokerUserId,
            balance: broker.balance,
            isActive: broker.isActive,
            connectedAt: broker.connectedAt,
            hasValidToken:
              broker.brokerSession?.status === 'ACTIVE' &&
              broker.brokerSession.tokenExpiresAt > new Date(),
          }
        : null,
    });
  } catch (error) {
    console.error('Client broker status error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const user = await getClientUser();

    if (!user || user.role !== 'CLIENT' || !user.client) {
      return NextResponse.json({ error: 'Unauthorized client' }, { status: 401 });
    }

    const broker = user.brokerAccounts[0];
    if (!broker) {
      return NextResponse.json({ message: 'No broker connected' });
    }

    await prisma.brokerAccount.update({
      where: { id: broker.id },
      data: {
        isActive: false,
        balance: 0,
      },
    });

    if (broker.brokerSession) {
      await BrokerSessionManager.revokeSession(broker.id);
    }

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'CLIENT_BROKER_DISCONNECTED',
        entity: 'BROKER_ACCOUNT',
        entityId: broker.id,
        details: JSON.stringify({ brokerType: broker.brokerType }),
      },
    });

    return NextResponse.json({ message: 'Broker disconnected' });
  } catch (error) {
    console.error('Client broker disconnect error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
