import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { BrokerType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';

const broadcastingSchema = z.object({
  brokerType: z.enum(['ZERODHA', 'ANGEL_ONE', 'DHAN', 'UPSTOX', 'FYERS']).default('ZERODHA'),
  apiKey: z.string().trim().min(8),
  apiSecret: z.string().trim().min(8),
});

async function getTraderUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) return null;

  const userId = await verifyToken(token);
  if (!userId) return null;

  return prisma.user.findUnique({
    where: { id: userId },
    include: {
      trader: true,
      brokerAccounts: {
        orderBy: { updatedAt: 'desc' },
        take: 1,
      },
    },
  });
}

export async function GET() {
  try {
    const user = await getTraderUser();

    if (!user || user.role !== 'TRADER' || !user.trader) {
      return NextResponse.json({ error: 'Unauthorized master' }, { status: 401 });
    }

    const broker = user.brokerAccounts[0] || null;

    return NextResponse.json({
      broadcastingActive: Boolean(broker?.isActive && broker.apiKey && broker.apiSecret),
      broker: broker
        ? {
            id: broker.id,
            brokerType: broker.brokerType,
            brokerUserId: broker.brokerUserId,
            isActive: broker.isActive,
            updatedAt: broker.updatedAt,
          }
        : null,
    });
  } catch (error) {
    console.error('Master broadcasting status error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getTraderUser();

    if (!user || user.role !== 'TRADER' || !user.trader) {
      return NextResponse.json({ error: 'Unauthorized master' }, { status: 401 });
    }

    const body = await request.json();
    const validation = broadcastingSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const brokerType = validation.data.brokerType as BrokerType;
    const brokerAccount = await prisma.brokerAccount.upsert({
      where: {
        userId_brokerType: {
          userId: user.id,
          brokerType,
        },
      },
      create: {
        userId: user.id,
        brokerType,
        brokerUserId: `MASTER_${brokerType}`,
        isActive: true,
      },
      update: {
        brokerUserId: `MASTER_${brokerType}`,
        isActive: true,
      },
    });

    await BrokerSessionManager.storeCredentials(
      brokerAccount.id,
      validation.data.apiKey,
      validation.data.apiSecret
    );

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'MASTER_BROADCASTING_CREDENTIALS_SAVED',
        entity: 'BROKER_ACCOUNT',
        entityId: brokerAccount.id,
        details: JSON.stringify({ brokerType }),
      },
    });

    return NextResponse.json({
      broadcastingActive: true,
      broker: {
        id: brokerAccount.id,
        brokerType: brokerAccount.brokerType,
        isActive: true,
      },
      message: 'Master broadcasting account linked',
    });
  } catch (error) {
    console.error('Master broadcasting save error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
