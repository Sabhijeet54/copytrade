import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { BrokerType } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { BrokerFactory } from '@/services/brokers/factory';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';
import {
  decodeOAuthState,
  exchangeBrokerToken,
  isStateFresh,
} from '@/services/brokers/oauth';

function parseBrokerType(brokerParam: string): BrokerType {
  const normalized = brokerParam.toUpperCase();
  switch (normalized) {
    case 'ZERODHA':
      return BrokerType.ZERODHA;
    case 'UPSTOX':
      return BrokerType.UPSTOX;
    case 'ANGEL_ONE':
    case 'ANGEL':
      return BrokerType.ANGEL_ONE;
    case 'DHAN':
      return BrokerType.DHAN;
    case 'FYERS':
      return BrokerType.FYERS;
    default:
      throw new Error('Unsupported broker callback route');
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ broker: string }> }
) {
  const appUrl = process.env.APP_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000';

  try {
    const { broker } = await params;
    const brokerType = parseBrokerType(broker);
    const url = new URL(request.url);
    const searchParams = url.searchParams;
    const cookieStore = await cookies();

    // Log all callback details
    console.log('[BROKER_CALLBACK] Zerodha OAuth callback received', {
      broker,
      brokerType,
      requestToken: searchParams.get('request_token')?.substring(0, 20) + '...',
      status: searchParams.get('status'),
      action: searchParams.get('action'),
    });

    // Try to get state from URL params first (standard OAuth2 providers)
    let state = searchParams.get('state');

    // If state not in URL, try to get from HTTP-only cookie (Zerodha workaround)
    // Zerodha doesn't return state parameter in callback, so we store it server-side
    if (!state) {
      // Try to find broker_oauth_state cookie
      // The cookie name pattern is broker_oauth_state_{brokerAccountId}
      // We'll try common patterns and all available cookies
      const allCookies = cookieStore.getAll();
      console.log('[BROKER_CALLBACK] Looking for state in cookies. Available cookies:', allCookies.map(c => c.name));
      
      const oauthCookie = allCookies.find(c => c.name.startsWith('broker_oauth_state'));
      
      if (oauthCookie) {
        state = oauthCookie.value;
        // Clean up the cookie after reading
        cookieStore.delete(oauthCookie.name);
        console.log(`[BROKER_CALLBACK] ✅ State retrieved from cookie: ${oauthCookie.name}`);
      } else {
        console.warn('[BROKER_CALLBACK] ❌ No state cookie found');
      }
    } else {
      console.log('[BROKER_CALLBACK] ✅ State retrieved from URL parameter');
    }

    if (!state) {
      console.warn('[BROKER_CALLBACK] ❌ No state found in URL or cookies - redirecting with missing_state');
      return NextResponse.redirect(`${appUrl}/dashboard/client/brokers?status=failed&reason=missing_state`);
    }

    const payload = decodeOAuthState(state);
    if (!isStateFresh(payload.ts)) {
      console.warn('[BROKER_CALLBACK] ❌ State expired', { age: Date.now() - payload.ts });
      return NextResponse.redirect(`${appUrl}/dashboard/client/brokers?status=failed&reason=expired_state`);
    }

    if (payload.brokerType !== brokerType) {
      console.warn('[BROKER_CALLBACK] ❌ Broker type mismatch', { expected: brokerType, received: payload.brokerType });
      return NextResponse.redirect(`${appUrl}/dashboard/client/brokers?status=failed&reason=broker_mismatch`);
    }

    console.log('[BROKER_CALLBACK] ✅ State validated successfully');

    const brokerAccount = await prisma.brokerAccount.findUnique({
      where: { id: payload.brokerAccountId },
      include: {
        user: true,
      },
    });

    if (!brokerAccount || brokerAccount.userId !== payload.userId) {
      return NextResponse.redirect(`${appUrl}/dashboard/client/brokers?status=failed&reason=invalid_broker_account`);
    }

    // Get broker API credentials from MasterConfig (not from BrokerAccount)
    // MasterConfig contains the app-level API credentials set by admin
    const config = await prisma.masterConfig.findUnique({
      where: { brokerName: 'ZERODHA' },
    });

    if (!config || !config.apiKey || !config.apiSecret) {
      console.warn('[BROKER_CALLBACK] MasterConfig missing or incomplete', { brokerName: 'ZERODHA' });
      throw new Error(
        'Broker API configuration is missing. Please ask admin to save Master settings first.'
      );
    }

    const apiKey = config.apiKey;
    const apiSecret = config.apiSecret;

    console.log('[BROKER_CALLBACK] Using MasterConfig credentials', { apiKey: apiKey.substring(0, 10) + '...' });

    const tokenResult = await exchangeBrokerToken(brokerType, searchParams, {
      apiKey,
      apiSecret,
    });

    if (!tokenResult.accessToken) {
      throw new Error('Broker token exchange did not return access token');
    }

    await BrokerSessionManager.saveSession(
      brokerAccount.id,
      brokerType,
      tokenResult.accessToken,
      tokenResult.refreshToken || null,
      tokenResult.expiresInSeconds || 24 * 60 * 60
    );

    const adapter = BrokerFactory.createAdapter(brokerType, {
      userId: brokerAccount.brokerUserId,
      apiKey,
      apiSecret,
      accessToken: tokenResult.accessToken,
      refreshToken: tokenResult.refreshToken || undefined,
    });

    await adapter.connect();
    const [profile, funds, holdings, positions] = await Promise.all([
      adapter.getProfile(),
      adapter.getFunds(),
      adapter.getHoldings(),
      adapter.getPositions(),
    ]);

    // Extract balance - Zerodha returns as object {cash, adhoc_margin, ...}
    let balanceAmount: number = 0;
    if (typeof funds.balance === 'object' && funds.balance !== null) {
      balanceAmount = (funds.balance as any).cash || 0;
    } else if (typeof funds.balance === 'number') {
      balanceAmount = funds.balance;
    }

    await prisma.$transaction(async (tx) => {
      await tx.brokerAccount.update({
        where: { id: brokerAccount.id },
        data: {
          brokerUserId: profile.userId,
          accountNumber: profile.userId,
          balance: balanceAmount,
          isActive: true,
          connectedAt: new Date(),
        },
      });

      await tx.holding.deleteMany({ where: { brokerAccountId: brokerAccount.id } });
      if (holdings.length > 0) {
        await tx.holding.createMany({
          data: holdings.map((holding) => ({
            brokerAccountId: brokerAccount.id,
            symbol: holding.symbol,
            quantity: holding.quantity,
            averagePrice: holding.averagePrice,
            currentPrice: holding.currentPrice,
            value: holding.value,
          })),
        });
      }

      await tx.position.deleteMany({ where: { brokerAccountId: brokerAccount.id } });
      if (positions.length > 0) {
        await Promise.all(
          positions.map((position) =>
            tx.position.create({
              data: {
                brokerAccountId: brokerAccount.id,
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

      await tx.auditLog.create({
        data: {
          userId: brokerAccount.userId,
          action: 'BROKER_CONNECTED',
          entity: 'BROKER_ACCOUNT',
          entityId: brokerAccount.id,
          details: JSON.stringify({
            brokerType,
            brokerUserId: profile.userId,
            balance: funds.balance,
          }),
        },
      });
    });

    return NextResponse.redirect(`${appUrl}/dashboard/client/brokers?status=connected&broker=${brokerType}`);
  } catch (error) {
    console.error('Broker callback failed:', error);
    return NextResponse.redirect(`${appUrl}/dashboard/client/brokers?status=failed&reason=auth_failed`);
  }
}
