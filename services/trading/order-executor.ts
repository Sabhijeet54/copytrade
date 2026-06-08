// services/trading/order-executor.ts
import { prisma } from '@/lib/db/prisma';
import { BrokerFactory } from '@/services/brokers/factory';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';
import { OrderSide, ExecutionStatus } from '@prisma/client';

export interface OrderExecutionRequest {
  brokerAccountId: string;
  symbol: string;
  side: OrderSide;
  quantity: number;
  price?: number;
  orderType?: 'LIMIT' | 'MARKET';
}

export class OrderExecutor {
  /**
   * Execute order on broker and track in database
   */
  static async executeOrder(request: OrderExecutionRequest) {
    const executionId = `exec-${Date.now()}`;

    try {
      // Create execution record
      const execution = await prisma.orderExecution.create({
        data: {
          brokerAccountId: request.brokerAccountId,
          symbol: request.symbol,
          side: request.side,
          quantity: request.quantity,
          price: request.price,
          orderType: request.orderType || 'LIMIT',
          status: 'EXECUTING',
        },
      });

      // Get broker account with credentials
      const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
        request.brokerAccountId
      );

      if (!brokerData) {
        throw new Error('Broker account not found');
      }

      // Create adapter and connect
      const adapter = BrokerFactory.createAdapter(
        brokerData.brokerAccount.brokerType,
        brokerData.credentials
      );

      await adapter.connect();

      // Place order on broker
      const brokerOrder = await adapter.placeOrder({
        symbol: request.symbol,
        side: request.side,
        quantity: request.quantity,
        price: request.price,
        orderType: request.orderType || 'LIMIT',
      });

      // Update execution record with broker order details
      await prisma.orderExecution.update({
        where: { id: execution.id },
        data: {
          brokerOrderId: brokerOrder.orderId,
          status: 'EXECUTED',
          filledQuantity: brokerOrder.filledQuantity,
          averagePrice: brokerOrder.executedPrice,
          executedAt: new Date(),
        },
      });

      // Create audit log
      await prisma.auditLog.create({
        data: {
          action: 'ORDER_EXECUTED',
          entity: 'ORDER_EXECUTION',
          entityId: execution.id,
          details: JSON.stringify({
            brokerOrderId: brokerOrder.orderId,
            symbol: request.symbol,
            quantity: request.quantity,
            executedPrice: brokerOrder.executedPrice,
          }),
        },
      });

      return {
        success: true,
        executionId: execution.id,
        brokerOrderId: brokerOrder.orderId,
        filledQuantity: brokerOrder.filledQuantity,
        executedPrice: brokerOrder.executedPrice,
      };
    } catch (error) {
      console.error(`Order execution failed (${executionId}):`, error);

      // Update execution record with error
      try {
        await prisma.orderExecution.updateMany({
          where: {
            brokerAccountId: request.brokerAccountId,
            status: 'EXECUTING',
          },
          data: {
            status: 'FAILED',
            errorMessage: error instanceof Error ? error.message : 'Unknown error',
          },
        });
      } catch (updateError) {
        console.error('Error updating execution record:', updateError);
      }

      throw error;
    }
  }

  /**
   * Modify existing order
   */
  static async modifyOrder(
    brokerAccountId: string,
    brokerOrderId: string,
    newQuantity: number,
    newPrice?: number
  ) {
    try {
      const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
        brokerAccountId
      );

      if (!brokerData) {
        throw new Error('Broker account not found');
      }

      const adapter = BrokerFactory.createAdapter(
        brokerData.brokerAccount.brokerType,
        brokerData.credentials
      );

      await adapter.connect();

      await adapter.modifyOrder(brokerOrderId, {
        symbol: '', // Symbol not needed for modify
        side: 'BUY', // Dummy value
        quantity: newQuantity,
        price: newPrice,
      });

      await prisma.auditLog.create({
        data: {
          action: 'ORDER_MODIFIED',
          entity: 'BROKER_ORDER',
          entityId: brokerOrderId,
        },
      });

      return { success: true, message: 'Order modified successfully' };
    } catch (error) {
      console.error('Order modification failed:', error);
      throw error;
    }
  }

  /**
   * Cancel existing order
   */
  static async cancelOrder(brokerAccountId: string, brokerOrderId: string) {
    try {
      const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
        brokerAccountId
      );

      if (!brokerData) {
        throw new Error('Broker account not found');
      }

      const adapter = BrokerFactory.createAdapter(
        brokerData.brokerAccount.brokerType,
        brokerData.credentials
      );

      await adapter.connect();
      await adapter.cancelOrder(brokerOrderId);

      await prisma.auditLog.create({
        data: {
          action: 'ORDER_CANCELLED',
          entity: 'BROKER_ORDER',
          entityId: brokerOrderId,
        },
      });

      return { success: true, message: 'Order cancelled successfully' };
    } catch (error) {
      console.error('Order cancellation failed:', error);
      throw error;
    }
  }

  /**
   * Sync order status from broker
   */
  static async syncOrderStatus(brokerAccountId: string) {
    try {
      const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
        brokerAccountId
      );

      if (!brokerData) {
        throw new Error('Broker account not found');
      }

      const adapter = BrokerFactory.createAdapter(
        brokerData.brokerAccount.brokerType,
        brokerData.credentials
      );

      await adapter.connect();
      const orders = await adapter.getOrders();

      // Batch update order executions
      for (const order of orders) {
        await prisma.orderExecution.updateMany({
          where: {
            brokerAccountId,
            brokerOrderId: order.orderId,
          },
          data: {
            status: this.mapBrokerStatusToExecutionStatus(order.status),
            filledQuantity: order.filledQuantity,
            averagePrice: order.executedPrice,
            updatedAt: new Date(),
          },
        });
      }

      return { synced: orders.length, brokerAccountId };
    } catch (error) {
      console.error('Order sync failed:', error);
      throw error;
    }
  }

  private static mapBrokerStatusToExecutionStatus(brokerStatus: string): ExecutionStatus {
    const statusMap: Record<string, ExecutionStatus> = {
      PENDING: 'PENDING',
      EXECUTING: 'EXECUTING',
      EXECUTED: 'EXECUTED',
      FAILED: 'FAILED',
      REJECTED: 'REJECTED',
      CANCELLED: 'CANCELLED',
    };
    return statusMap[brokerStatus] || 'PENDING';
  }
}
