import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { BrokerFactory } from '@/services/brokers/factory';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';

const WEBHOOK_SECRET = 'MY_SUPER_SECRET_WEBHOOK_PASSWORD';

const signalSchema = z.object({
  secret_passphrase: z.string().min(1),
  action: z.enum(['BUY', 'SELL']),
  ticker: z.string().trim().min(1).max(30),
  quantity: z.coerce.number().int().positive(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validation = signalSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const payload = validation.data;

    if (payload.secret_passphrase !== WEBHOOK_SECRET) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const activeClients = await prisma.user.findMany({
      where: {
        role: 'CLIENT',
        isActive: true,
        client: {
          isNot: null,
        },
      },
      include: {
        client: {
          include: {
            brokerAccounts: {
              where: { isActive: true },
              orderBy: { updatedAt: 'desc' },
              take: 1,
            },
          },
        },
      },
    });

    if (activeClients.length === 0) {
      return NextResponse.json({ success: true, message: 'No active clients to copy' }, { status: 200 });
    }

    const settled = await Promise.allSettled(
      activeClients.map(async (clientUser) => {
        try {
          const brokerAccount = clientUser.client?.brokerAccounts[0];
          if (!brokerAccount) {
            throw new Error('No active broker account connected');
          }

          const multiplierCandidate = (clientUser as unknown as { multiplier?: number }).multiplier;
          const followerMultiplier =
            typeof multiplierCandidate === 'number' && Number.isFinite(multiplierCandidate)
              ? multiplierCandidate
              : 1;
          const followerQty = Math.floor(payload.quantity * followerMultiplier);
          const finalQty = Math.max(1, followerQty);

          console.log(
            `Live Copy Executing: Firing ${payload.action} order for ${clientUser.name} - ${finalQty} shares of ${payload.ticker}`
          );

          const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
            brokerAccount.id
          );

          if (!brokerData?.credentials.accessToken || brokerData.sessionExpired) {
            throw new Error('Broker access token missing or expired');
          }

          const adapter = BrokerFactory.createAdapter(
            brokerData.brokerAccount.brokerType,
            brokerData.credentials
          );

          await adapter.connect();
          const order = await adapter.placeOrder({
            symbol: payload.ticker.toUpperCase(),
            side: payload.action,
            quantity: finalQty,
            orderType: 'MARKET',
          });

          await prisma.auditLog.create({
            data: {
              userId: clientUser.id,
              action: 'WEBHOOK_COPY_ORDER_EXECUTED',
              entity: 'BROKER_ACCOUNT',
              entityId: brokerAccount.id,
              details: JSON.stringify({
                ticker: payload.ticker.toUpperCase(),
                action: payload.action,
                quantity: finalQty,
                brokerOrderId: order.orderId,
              }),
            },
          });

          return {
            userId: clientUser.id,
            name: clientUser.name,
            quantity: finalQty,
            success: true,
            brokerOrderId: order.orderId,
          };
        } catch (error) {
          const reason = error instanceof Error ? error.message : 'Unknown execution error';
          console.error(`Copy execution failed for ${clientUser.email}:`, reason);

          return {
            userId: clientUser.id,
            name: clientUser.name,
            quantity: payload.quantity,
            success: false,
            error: reason,
          };
        }
      })
    );

    const results = settled.map((result) =>
      result.status === 'fulfilled'
        ? result.value
        : {
            success: false,
            error: result.reason instanceof Error ? result.reason.message : 'Unhandled execution error',
          }
    );

    const successCount = results.filter((item) => item.success).length;
    const failureCount = results.length - successCount;

    return NextResponse.json({
      success: true,
      message: 'Webhook processed',
      ticker: payload.ticker.toUpperCase(),
      action: payload.action,
      totalClients: activeClients.length,
      successCount,
      failureCount,
      results,
    });
  } catch (error) {
    console.error('Webhook receiver error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
