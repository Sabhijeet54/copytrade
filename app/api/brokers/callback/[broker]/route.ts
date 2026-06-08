import { NextRequest, NextResponse } from 'next/server';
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

    const state = searchParams.get('state');
    if (!state) {
      return NextResponse.redirect(`${appUrl}/dashboard/client/brokers?status=failed&reason=missing_state`);
    }

    const payload = decodeOAuthState(state);
    if (!isStateFresh(payload.ts)) {
      return NextResponse.redirect(`${appUrl}/dashboard/client/brokers?status=failed&reason=expired_state`);
    }

    if (payload.brokerType !== brokerType) {
      return NextResponse.redirect(`${appUrl}/dashboard/client/brokers?status=failed&reason=broker_mismatch`);
    }

    const brokerAccount = await prisma.brokerAccount.findUnique({
      where: { id: payload.brokerAccountId },
      include: {
        user: true,
      },
    });

    if (!brokerAccount || brokerAccount.userId !== payload.userId) {
      return NextResponse.redirect(`${appUrl}/dashboard/client/brokers?status=failed&reason=invalid_broker_account`);
    }

    const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
      brokerAccount.id
    );

    const apiKey = brokerData?.credentials?.apiKey;
    const apiSecret = brokerData?.credentials?.apiSecret;

    if (!apiKey || !apiSecret) {
      throw new Error('Broker credentials are missing. Please verify broker credentials again.');
    }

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

    await prisma.$transaction(async (tx) => {
      await tx.brokerAccount.update({
        where: { id: brokerAccount.id },
        data: {
          brokerUserId: profile.userId,
          accountNumber: profile.userId,
          balance: funds.balance,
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
