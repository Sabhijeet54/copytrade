import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';
import { BrokerType } from '@prisma/client';
import { buildAuthorizationUrl, encodeOAuthState } from '@/services/brokers/oauth';

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const userId = await verifyToken(token);
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const client = await prisma.client.findUnique({ where: { userId } });
    if (!client) {
      return NextResponse.json(
        { success: false, error: 'Only clients can connect broker' },
        { status: 403 }
      );
    }

    const config = await prisma.masterConfig.findUnique({
      where: { brokerName: 'ZERODHA' },
    });

    if (!config || !config.apiKey || !config.apiSecret) {
      return NextResponse.json(
        {
          success: false,
          error: 'Broker config missing in DB. Save Master settings first.',
        },
        { status: 400 }
      );
    }

    const existing = await prisma.brokerAccount.findUnique({
      where: {
        userId_brokerType: {
          userId,
          brokerType: BrokerType.ZERODHA,
        },
      },
    });

    if (existing?.isActive) {
      return NextResponse.json(
        { success: false, error: 'Broker already connected' },
        { status: 400 }
      );
    }

    const brokerAccount = existing
      ? await prisma.brokerAccount.update({
          where: { id: existing.id },
          data: {
            isActive: false,
            balance: 0,
          },
        })
      : await prisma.brokerAccount.create({
          data: {
            userId,
            clientId: client.id,
            brokerType: BrokerType.ZERODHA,
            brokerUserId: 'PENDING_ZERODHA',
            isActive: false,
          },
        });

    const state = encodeOAuthState({
      userId,
      brokerAccountId: brokerAccount.id,
      brokerType: BrokerType.ZERODHA,
      flow: 'CLIENT_CONNECT',
      ts: Date.now(),
    });

    const loginUrl = buildAuthorizationUrl(BrokerType.ZERODHA, state, {
      apiKey: config.apiKey,
      apiSecret: config.apiSecret,
    });

    await prisma.auditLog.create({
      data: {
        userId,
        action: 'BROKER_AUTH_INITIATED',
        entity: 'BROKER_ACCOUNT',
        entityId: brokerAccount.id,
        details: JSON.stringify({ brokerType: BrokerType.ZERODHA }),
      },
    });

    return NextResponse.json({
      success: true,
      url: loginUrl,
    });
  } catch (error) {
    console.error('Client broker OAuth start error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
