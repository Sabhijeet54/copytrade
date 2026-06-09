import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';
import { BrokerType } from '@prisma/client';
import { buildAuthorizationUrl, encodeOAuthState } from '@/services/brokers/oauth';

export async function POST() {
  console.log('[BROKER_START] POST request received');
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    console.log('[BROKER_START] Auth token present:', !!token);

    if (!token) {
      console.warn('[BROKER_START] Missing auth token');
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const userId = await verifyToken(token);
    console.log('[BROKER_START] User verified:', { userId });
    if (!userId) {
      console.warn('[BROKER_START] Token verification failed');
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // Get user to check role (TRADER or CLIENT)
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    console.log('[BROKER_START] User role check:', { userId, role: user.role });

    // Supports both TRADER and CLIENT roles
    const isTrader = user.role === 'TRADER';
    const isClient = user.role === 'CLIENT';

    if (!isTrader && !isClient) {
      console.warn('[BROKER_START] Role check failed:', { role: user.role, isTrader, isClient });
      return NextResponse.json(
        { success: false, error: 'Only traders and clients can connect broker' },
        { status: 403 }
      );
    }

    // For clients, also fetch the client record
    let clientId: string | undefined = undefined;
    if (isClient) {
      const client = await prisma.client.findUnique({ where: { userId } });
      if (!client) {
        return NextResponse.json({ success: false, error: 'Client profile not found' }, { status: 404 });
      }
      clientId = client.id;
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
            clientId,  // Only set for clients, undefined for traders
            brokerType: BrokerType.ZERODHA,
            brokerUserId: 'PENDING_ZERODHA',
            isActive: false,
          },
        });

    const state = encodeOAuthState({
      userId,
      brokerAccountId: brokerAccount.id,
      brokerType: BrokerType.ZERODHA,
      flow: 'CLIENT_CONNECT', // Both traders and clients use the same OAuth flow
      ts: Date.now(),
    });

    const loginUrl = buildAuthorizationUrl(BrokerType.ZERODHA, state, {
      apiKey: config.apiKey,
      apiSecret: config.apiSecret,
    });

    console.log('[BROKER_START] Zerodha OAuth initiated', {
      userId,
      brokerAccountId: brokerAccount.id,
      stateEncoded: state.substring(0, 50) + '...',
      redirectUri: `${process.env.APP_URL || process.env.NEXTAUTH_URL}/api/brokers/callback/zerodha`,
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

    // Store state in HTTP-only cookie for Zerodha callback
    // (Zerodha doesn't return state param like standard OAuth2 providers)
    const response = NextResponse.json({
      success: true,
      url: loginUrl,
    });

    response.cookies.set('broker_oauth_state', state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60,
      path: '/',
    });

    console.log('[BROKER_START] Cookie set: broker_oauth_state (HTTP-only)');
    return response;
  } catch (error) {
    console.error('Client broker OAuth start error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
