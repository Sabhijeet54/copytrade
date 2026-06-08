// services/trading/copy-trade-executor.ts
import { prisma } from '@/lib/db/prisma';
import { OrderExecutor } from './order-executor';
import { RiskCalculator, DEFAULT_RISK_CONFIG } from '@/services/risk-management/risk-calculator';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';
import { BrokerFactory } from '@/services/brokers/factory';
import { OrderSide } from '@prisma/client';

export class CopyTradeExecutor {
  /**
   * Execute a trade signal for all active subscribers
   */
  static async executeSignalForSubscribers(signalId: string) {
    const startTime = Date.now();
    let successCount = 0;
    let failureCount = 0;

    try {
      // Create execution log
      const executionLog = await prisma.signalExecutionLog.create({
        data: {
          signalId,
          traderId: '',
          status: 'IN_PROGRESS',
          executionDuration: 0,
        },
      });

      // Fetch signal details
      const signal = await prisma.tradeSignal.findUnique({
        where: { id: signalId },
        include: {
          trader: {
            include: {
              user: true,
            },
          },
        },
      });

      if (!signal) {
        throw new Error('Signal not found');
      }

      // Update execution log with trader
      await prisma.signalExecutionLog.update({
        where: { id: executionLog.id },
        data: { traderId: signal.traderId },
      });

      // Get all active subscriptions for this trader
      const subscriptions = await prisma.subscription.findMany({
        where: {
          traderId: signal.traderId,
          status: 'ACTIVE',
        },
        include: {
          client: {
            include: {
              copySettings: true,
              brokerAccounts: {
                where: { isActive: true },
              },
            },
          },
        },
      });

      const totalFollowers = subscriptions.length;

      // Execute trade for each active subscription
      const executionPromises = subscriptions.map((subscription) =>
        this.executeTradeForSubscriber(signal, subscription)
          .then(() => {
            successCount++;
          })
          .catch((error) => {
            console.error(`Trade execution failed for client ${subscription.clientId}:`, error);
            failureCount++;
          })
      );

      await Promise.allSettled(executionPromises);

      // Update execution log
      const duration = Date.now() - startTime;
      await prisma.signalExecutionLog.update({
        where: { id: executionLog.id },
        data: {
          totalFollowers,
          successCount,
          failureCount,
          status: 'COMPLETED',
          executionDuration: duration,
          completedAt: new Date(),
        },
      });

      return {
        signalId,
        totalFollowers,
        successCount,
        failureCount,
        duration,
      };
    } catch (error) {
      console.error('Signal execution failed:', error);
      throw error;
    }
  }

  /**
   * Execute trade for a single follower
   */
  private static async executeTradeForSubscriber(
    signal: any,
    subscription: any
  ) {
    const brokerAccount = subscription.client?.brokerAccounts?.[0];
    const copySettings = subscription.client?.copySettings;

    if (!copySettings?.autoCopyEnabled) {
      await prisma.auditLog.create({
        data: {
          userId: null,
          action: 'COPY_TRADE_SKIPPED',
          entity: 'COPY_TRADE_EXECUTION',
          entityId: signal.id,
          details: JSON.stringify({
            signalId: signal.id,
            clientId: subscription.clientId,
            reason: 'Auto copy disabled',
          }),
        },
      });
      throw new Error(`Auto copy disabled for client ${subscription.clientId}`);
    }

    if (!brokerAccount) {
      await prisma.auditLog.create({
        data: {
          userId: null,
          action: 'COPY_TRADE_SKIPPED',
          entity: 'COPY_TRADE_EXECUTION',
          entityId: signal.id,
          details: JSON.stringify({
            signalId: signal.id,
            clientId: subscription.clientId,
            reason: 'No active broker account connected',
          }),
        },
      });
      throw new Error(`No broker account connected for client ${subscription.clientId}`);
    }

    // Get broker account with balance
    const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
      brokerAccount.id
    );

    if (!brokerData) {
      throw new Error('Broker account data not found');
    }

    // Calculate risk and quantity
    const effectiveBalance =
      (brokerAccount.balance * (copySettings.capitalAllocation || 100)) / 100;

    const riskCalculation = RiskCalculator.calculateTradeQuantity(
      {
        quantity: signal.quantity,
        stopLoss: signal.stopLoss,
        limitPrice: signal.limitPrice,
      },
      {
        balance: effectiveBalance,
        dailyLoss: 0,
      },
      DEFAULT_RISK_CONFIG
    );

    let finalQuantity = riskCalculation.calculatedQuantity;

    if (copySettings.maxTradeAmount > 0 && signal.limitPrice) {
      const maxAllowedByAmount = Math.floor(copySettings.maxTradeAmount / signal.limitPrice);
      finalQuantity = Math.min(finalQuantity, maxAllowedByAmount);
    }

    if (finalQuantity === 0) {
      throw new Error(riskCalculation.message);
    }

    // Save pending execution record before placing order
    const executionRecord = await prisma.copyTradeExecution.create({
      data: {
        signalId: signal.id,
        traderId: signal.traderId,
        clientId: subscription.clientId,
        brokerAccountId: brokerAccount.id,
        symbol: signal.symbol,
        side: signal.side,
        signalQuantity: signal.quantity,
        executionQuantity: finalQuantity,
        signalPrice: signal.limitPrice,
        status: 'PENDING',
        riskPercentage: riskCalculation.riskPercentage,
      },
    });

    try {
      await prisma.copyTradeExecution.update({
        where: { id: executionRecord.id },
        data: {
          status: 'EXECUTING',
        },
      });

      // Execute order
      const executionResult = await OrderExecutor.executeOrder({
        brokerAccountId: brokerAccount.id,
        symbol: signal.symbol,
        side: signal.side,
        quantity: finalQuantity,
        price: signal.limitPrice,
        orderType: signal.limitPrice ? 'LIMIT' : 'MARKET',
      });

      await prisma.copyTradeExecution.update({
        where: { id: executionRecord.id },
        data: {
          executionPrice: executionResult.executedPrice,
          status: 'EXECUTED',
          brokerOrderId: executionResult.brokerOrderId,
          executedAt: new Date(),
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: null,
          action: 'COPY_TRADE_EXECUTED',
          entity: 'COPY_TRADE_EXECUTION',
          entityId: executionRecord.id,
          details: JSON.stringify({
            signalId: signal.id,
            clientId: subscription.clientId,
            brokerOrderId: executionResult.brokerOrderId,
          }),
        },
      });

      await prisma.clientCopySettings.updateMany({
        where: { clientId: subscription.clientId },
        data: { lastActivityAt: new Date() },
      });

      return {
        success: true,
        clientId: subscription.clientId,
        executionResult,
        riskCalculation,
      };
    } catch (error) {
      await prisma.copyTradeExecution.update({
        where: { id: executionRecord.id },
        data: {
          status: 'FAILED',
          errorMessage: error instanceof Error ? error.message : 'Execution failed',
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: null,
          action: 'COPY_TRADE_FAILED',
          entity: 'COPY_TRADE_EXECUTION',
          entityId: executionRecord.id,
          details: JSON.stringify({
            signalId: signal.id,
            clientId: subscription.clientId,
            error: error instanceof Error ? error.message : 'Execution failed',
          }),
        },
      });

      throw error;
    }
  }

  /**
   * Close all copied trades for a signal
   */
  static async closeSignalTrades(signalId: string) {
    try {
      // Get all active copied trades for this signal
      const copiedTrades = await prisma.copyTradeExecution.findMany({
        where: {
          signalId,
          status: 'EXECUTED',
        },
        include: {
          brokerAccount: true,
        },
      });

      let closedCount = 0;

      for (const trade of copiedTrades) {
        try {
          if (trade.brokerOrderId) {
            await OrderExecutor.cancelOrder(
              trade.brokerAccountId,
              trade.brokerOrderId
            );
          }

          await prisma.copyTradeExecution.update({
            where: { id: trade.id },
            data: {
              status: 'CANCELLED',
            },
          });

          closedCount++;
        } catch (error) {
          console.error(`Failed to close trade ${trade.id}:`, error);
        }
      }

      await prisma.tradeSignal.update({
        where: { id: signalId },
        data: {
          status: 'CLOSED',
          closedAt: new Date(),
        },
      });

      return { closedCount, totalTrades: copiedTrades.length };
    } catch (error) {
      console.error('Failed to close signal trades:', error);
      throw error;
    }
  }
}
