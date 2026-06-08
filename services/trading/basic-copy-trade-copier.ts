import { prisma } from '@/lib/db/prisma';
import { BrokerFactory } from '@/services/brokers/factory';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';
import { ExecutionStatus, OrderSide } from '@prisma/client';

type CopyTradeRequest = {
  traderId: string;
  userId: string;
  stockSymbol: string;
  transactionType: OrderSide;
  quantity: number;
  price?: number;
  orderType?: 'MARKET' | 'LIMIT' | 'SL-MARKET';
  productType?: 'MIS' | 'CNC';
};

type FollowerExecutionResult = {
  clientId: string;
  brokerAccountId?: string;
  quantity: number;
  brokerOrderId?: string;
  executedPrice?: number;
  error?: string;
};

function brokerOrderType(orderType?: CopyTradeRequest['orderType']) {
  return orderType === 'LIMIT' ? 'LIMIT' : 'MARKET';
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unknown broker error';
}

export class BasicCopyTradeCopier {
  static async copyTrade(request: CopyTradeRequest) {
    const startedAt = Date.now();

    const signal = await prisma.tradeSignal.create({
      data: {
        traderId: request.traderId,
        symbol: request.stockSymbol.toUpperCase(),
        side: request.transactionType,
        quantity: request.quantity,
        limitPrice: request.orderType === 'LIMIT' ? request.price : undefined,
        notes: 'Master Broker Terminal order',
      },
    });

    const followers = await prisma.follower.findMany({
      where: {
        traderId: request.traderId,
        status: 'ACTIVE',
      },
      include: {
        client: {
          include: {
            copySettings: true,
            brokerAccounts: {
              where: { isActive: true },
              orderBy: { connectedAt: 'desc' },
              take: 1,
            },
          },
        },
      },
    });

    const settled = await Promise.allSettled(
      followers.map(async (follower): Promise<FollowerExecutionResult> => {
        try {
          const brokerAccount = follower.client.brokerAccounts[0];
          const multiplier = follower.quantityMultiplier || 1;
          const followerQuantity = Math.max(1, Math.floor(request.quantity * multiplier));

          if (!follower.client.copySettings?.autoCopyEnabled) {
            throw new Error('Auto-copy is disabled for this follower');
          }

          if (!brokerAccount) {
            throw new Error('No active broker account connected');
          }

          const execution = await prisma.copyTradeExecution.create({
            data: {
              signalId: signal.id,
              traderId: request.traderId,
              clientId: follower.clientId,
              brokerAccountId: brokerAccount.id,
              symbol: signal.symbol,
              side: request.transactionType,
              signalQuantity: request.quantity,
              executionQuantity: followerQuantity,
              signalPrice: request.price,
              status: ExecutionStatus.EXECUTING,
              riskPercentage: 0,
            },
          });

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

          const brokerOrder = await adapter.placeOrder({
            symbol: signal.symbol,
            side: request.transactionType,
            quantity: followerQuantity,
            price: request.orderType === 'LIMIT' ? request.price : undefined,
            orderType: brokerOrderType(request.orderType),
          });

          await prisma.copyTradeExecution.update({
            where: { id: execution.id },
            data: {
              status: ExecutionStatus.EXECUTED,
              brokerOrderId: brokerOrder.orderId,
              executionPrice: brokerOrder.executedPrice,
              executedAt: new Date(),
            },
          });

          return {
            clientId: follower.clientId,
            brokerAccountId: brokerAccount.id,
            quantity: followerQuantity,
            brokerOrderId: brokerOrder.orderId,
            executedPrice: brokerOrder.executedPrice,
          };
        } catch (error) {
          await prisma.copyTradeExecution.updateMany({
            where: {
              signalId: signal.id,
              clientId: follower.clientId,
              status: ExecutionStatus.EXECUTING,
            },
            data: {
              status: ExecutionStatus.FAILED,
              errorMessage: errorMessage(error),
            },
          });

          return {
            clientId: follower.clientId,
            brokerAccountId: follower.client.brokerAccounts[0]?.id,
            quantity: Math.max(1, Math.floor(request.quantity * (follower.quantityMultiplier || 1))),
            error: errorMessage(error),
          };
        }
      })
    );

    const successes: FollowerExecutionResult[] = [];
    const failures: FollowerExecutionResult[] = [];

    settled.forEach((result, index) => {
      if (result.status === 'fulfilled' && !result.value.error) {
        successes.push(result.value);
        return;
      }

      failures.push({
        clientId:
          result.status === 'fulfilled'
            ? result.value.clientId
            : followers[index]?.clientId || 'unknown',
        brokerAccountId: result.status === 'fulfilled' ? result.value.brokerAccountId : undefined,
        quantity: result.status === 'fulfilled' ? result.value.quantity : request.quantity,
        error: result.status === 'fulfilled' ? result.value.error : errorMessage(result.reason),
      });
    });

    await prisma.signalExecutionLog.create({
      data: {
        signalId: signal.id,
        traderId: request.traderId,
        totalFollowers: followers.length,
        successCount: successes.length,
        failureCount: failures.length,
        status: 'COMPLETED',
        executionDuration: Date.now() - startedAt,
        completedAt: new Date(),
        errorMessage: failures.length ? JSON.stringify(failures) : null,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: request.userId,
        action: 'MASTER_COPY_TRADE_EXECUTED',
        entity: 'TRADE_SIGNAL',
        entityId: signal.id,
        details: JSON.stringify({
          symbol: signal.symbol,
          side: request.transactionType,
          quantity: request.quantity,
          totalFollowers: followers.length,
          successCount: successes.length,
          failureCount: failures.length,
          failures,
        }),
      },
    });

    return {
      signal,
      totalFollowers: followers.length,
      successCount: successes.length,
      failureCount: failures.length,
      successRate:
        followers.length === 0 ? 0 : Math.round((successes.length / followers.length) * 100),
      successes,
      failures,
    };
  }
}
