import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/utils/token';
import { BrokerType } from '@prisma/client';
import { z } from 'zod';
import {
  buildClientAuthorizationUrl,
  encodeOAuthState,
} from '@/services/brokers/oauth';

const brokerSchema = z.object({
  brokerType: z.enum([
    'ZERODHA',
    'UPSTOX',
    'ANGEL_ONE',
    'DHAN',
    'FYERS',
    'FIVE_PAISA',
    'ALICE_BLUE',
    'KOTAK_NEO',
    'ICICI_DIRECT',
    'SHOONYA',
  ]),
});

// GET /api/brokers - Get connected brokers
export async function GET() {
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

    const brokers = await prisma.brokerAccount.findMany({
      where: { userId },
      select: {
        id: true,
        brokerType: true,
        brokerUserId: true,
        accountNumber: true,
        balance: true,
        isActive: true,
        connectedAt: true,
        user: {
          select: {
            name: true,
          },
        },
        _count: {
          select: {
            holdings: true,
            positions: true,
            orders: true,
          },
        },
        brokerSyncLogs: {
          orderBy: { executedAt: 'desc' },
          take: 1,
          select: {
            executedAt: true,
            status: true,
          },
        },
      },
    });

    return NextResponse.json({ brokers, brokerAccounts: brokers }, { status: 200 });
  } catch (error) {
    console.error('Get brokers error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/brokers - Start client broker OAuth without asking retail users for API secrets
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
    const validation = brokerSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const client = await prisma.client.findUnique({ where: { userId } });
    if (!client) {
      return NextResponse.json({ error: 'Only clients can connect brokers' }, { status: 403 });
    }

    const existing = await prisma.brokerAccount.findUnique({
      where: {
        userId_brokerType: {
          userId,
          brokerType: validation.data.brokerType as BrokerType,
        },
      },
    });

    if (existing?.isActive) {
      return NextResponse.json(
        { error: 'Broker already connected' },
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
            brokerType: validation.data.brokerType as BrokerType,
            brokerUserId: `PENDING_${validation.data.brokerType}`,
            isActive: false,
          },
        });

    const state = encodeOAuthState({
      userId,
      brokerAccountId: brokerAccount.id,
      brokerType: validation.data.brokerType as BrokerType,
      flow: 'CLIENT_CONNECT',
      ts: Date.now(),
    });

    const authUrl = buildClientAuthorizationUrl(
      validation.data.brokerType as BrokerType,
      state
    );

    await prisma.auditLog.create({
      data: {
        userId,
        action: 'BROKER_AUTH_INITIATED',
        entity: 'BROKER_ACCOUNT',
        entityId: brokerAccount.id,
        details: JSON.stringify({
          brokerType: validation.data.brokerType,
        }),
      },
    });

    return NextResponse.json(
      {
        brokerAccountId: brokerAccount.id,
        brokerType: brokerAccount.brokerType,
        authUrl,
        message: 'Broker authentication started',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Connect broker error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
