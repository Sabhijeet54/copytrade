import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { BrokerFactory } from '@/services/brokers/factory';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';
import {
  decodeOAuthState,
  exchangeBrokerToken,
  BrokerClientCredentials,
  getBrokerAppCredentials,
  isStateFresh,
} from '@/services/brokers/oauth';
import { BrokerType } from '@prisma/client';

function redirectUrl(path: string) {
  const appUrl = process.env.APP_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000';
  return `${appUrl}${path}`;
}

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const state = url.searchParams.get('state');

    if (!state) {
      return NextResponse.redirect(
        redirectUrl('/dashboard/client?broker=failed&reason=missing_state')
      );
    }

    const payload = decodeOAuthState(state);
    if (!isStateFresh(payload.ts)) {
      return NextResponse.redirect(
        redirectUrl('/dashboard/client?broker=failed&reason=expired_state')
      );
    }

    if (payload.flow !== 'CLIENT_CONNECT') {
      return NextResponse.redirect(
        redirectUrl('/dashboard/client?broker=failed&reason=invalid_flow')
      );
    }

    const brokerAccount = await prisma.brokerAccount.findUnique({
      where: { id: payload.brokerAccountId },
      include: {
        user: { include: { client: true } },
      },
    });

    if (
      !brokerAccount ||
      brokerAccount.userId !== payload.userId ||
      brokerAccount.brokerType !== payload.brokerType ||
      brokerAccount.user.role !== 'CLIENT' ||
      !brokerAccount.user.client
    ) {
      return NextResponse.redirect(
        redirectUrl('/dashboard/client?broker=failed&reason=invalid_account')
      );
    }

    let appCredentials: BrokerClientCredentials;

    if (payload.brokerType === BrokerType.ZERODHA) {
      const masterConfig = await prisma.masterConfig.findUnique({
        where: { brokerName: 'ZERODHA' },
      });

      if (!masterConfig?.apiKey || !masterConfig?.apiSecret) {
        return NextResponse.redirect(
          redirectUrl('/dashboard/client?broker=failed&reason=missing_master_credentials')
        );
      }

      appCredentials = {
        apiKey: masterConfig.apiKey,
        apiSecret: masterConfig.apiSecret,
      };
    } else {
      appCredentials = getBrokerAppCredentials(payload.brokerType);
    }

    const tokenResult = await exchangeBrokerToken(
      payload.brokerType,
      url.searchParams,
      appCredentials
    );

    if (!tokenResult.accessToken) {
      throw new Error('Broker token exchange did not return an access token');
    }

    await BrokerSessionManager.saveSession(
      brokerAccount.id,
      payload.brokerType,
      tokenResult.accessToken,
      tokenResult.refreshToken || null,
      tokenResult.expiresInSeconds || 24 * 60 * 60
    );

    const adapter = BrokerFactory.createAdapter(payload.brokerType, {
      userId: brokerAccount.brokerUserId,
      apiKey: appCredentials.apiKey,
      apiSecret: appCredentials.apiSecret || undefined,
      accessToken: tokenResult.accessToken,
      refreshToken: tokenResult.refreshToken || undefined,
    });

    await adapter.connect();
    const [profile, funds, positions] = await Promise.all([
      adapter.getProfile(),
      adapter.getFunds(),
      adapter.getPositions(),
    ]);

    await prisma.$transaction(async (tx) => {
      await tx.brokerAccount.update({
        where: { id: brokerAccount.id },
        data: {
          brokerUserId: profile.userId,
          accountNumber: profile.userId,
          balance: funds.free,
          isActive: true,
          connectedAt: new Date(),
        },
      });

      await tx.position.deleteMany({ where: { brokerAccountId: brokerAccount.id } });
      if (positions.length > 0) {
        await tx.position.createMany({
          data: positions.map((position) => ({
            brokerAccountId: brokerAccount.id,
            symbol: position.symbol,
            quantity: position.quantity,
            averagePrice: position.averagePrice,
            currentPrice: position.currentPrice,
            PnL: position.pnl,
            PnLPercentage: position.pnlPercentage,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          userId: brokerAccount.userId,
          action: 'CLIENT_BROKER_CONNECTED',
          entity: 'BROKER_ACCOUNT',
          entityId: brokerAccount.id,
          details: JSON.stringify({
            brokerType: payload.brokerType,
            brokerUserId: profile.userId,
            availableMargin: funds.free,
          }),
        },
      });
    });

    return NextResponse.redirect(
      redirectUrl(`/dashboard/client?broker=connected&type=${payload.brokerType}`)
    );
  } catch (error) {
    console.error('OAuth callback error:', error);
    return NextResponse.redirect(
      redirectUrl('/dashboard/client?broker=failed&reason=token_exchange_failed')
    );
  }
}
