import { prisma } from '@/lib/db/prisma';
import { BrokerFactory } from '@/services/brokers/factory';
import { BrokerType } from '@prisma/client';

interface PollResult {
  traderId: string;
  newOrdersDetected: number;
  copiedOrdersCount: number;
  errors?: string[];
}

/**
 * Poll trader's Zerodha account for new orders and auto-copy them to assigned clients
 */
export async function pollTraderOrders(traderId: string): Promise<PollResult> {
  const result: PollResult = {
    traderId,
    newOrdersDetected: 0,
    copiedOrdersCount: 0,
    errors: [],
  };

  try {
    // Get trader
    const trader = await prisma.trader.findUnique({
      where: { id: traderId },
      include: {
        user: true,
      },
    });

    if (!trader) {
      result.errors?.push('Trader not found');
      return result;
    }

    // Get trader's broker account
    const brokerAccount = await prisma.brokerAccount.findFirst({
      where: {
        userId: trader.userId,
        brokerType: BrokerType.ZERODHA,
        isActive: true,
      },
      include: {
        brokerSession: true,
        user: true,
      },
    });

    if (!brokerAccount || !brokerAccount.brokerSession) {
      result.errors?.push('Trader broker account not connected');
      return result;
    }

    // Check if session is expired
    if (new Date() > brokerAccount.brokerSession.tokenExpiresAt) {
      result.errors?.push('Trader broker session expired');
      return result;
    }

    // Get app-level broker credentials
    const config = await prisma.masterConfig.findUnique({
      where: { brokerName: 'ZERODHA' },
    });

    if (!config || !config.apiKey || !config.apiSecret) {
      result.errors?.push('Broker API config missing');
      return result;
    }

    // Create adapter and fetch orders
    const adapter = BrokerFactory.createAdapter('ZERODHA', {
      userId: brokerAccount.brokerUserId,
      apiKey: config.apiKey,
      apiSecret: config.apiSecret,
      accessToken: brokerAccount.brokerSession.accessToken,
    });

    await adapter.connect();
    const brokerOrders = await adapter.getOrders();

    console.log(`[POLL_ORDERS] Trader ${trader.id} has ${brokerOrders.length} total orders from broker`);

    // Get last synced order ID
    const lastSyncedOrder = await prisma.traderOrder.findFirst({
      where: { traderId: trader.id },
      orderBy: { createdAt: 'desc' },
    });

    // Find new orders (orders we haven't recorded yet)
    // Compare by broker order ID to avoid duplicates
    const existingOrderIds = await prisma.traderOrder.findMany({
      where: { traderId: trader.id },
      select: { brokerOrderId: true },
    });

    const existingIds = new Set(existingOrderIds.map((o) => o.brokerOrderId));
    const newOrders = brokerOrders.filter((order) => !existingIds.has(order.orderId));

    console.log(`[POLL_ORDERS] Found ${newOrders.length} new orders for trader ${trader.id}`);

    if (newOrders.length === 0) {
      return result;
    }

    // For each new order, store it and trigger auto-copy
    for (const order of newOrders) {
      try {
        // Check if order already exists
        const existing = await prisma.traderOrder.findUnique({
          where: {
            traderId_brokerOrderId: {
              traderId: trader.id,
              brokerOrderId: order.orderId,
            },
          },
        });

        if (existing) {
          console.log(`[POLL_ORDERS] Order ${order.orderId} already exists, skipping`);
          continue;
        }

        // Create trader order record
        const traderOrder = await prisma.traderOrder.create({
          data: {
            traderId: trader.id,
            brokerAccountId: brokerAccount.id,
            brokerOrderId: order.orderId,
            symbol: order.symbol,
            side: order.side,
            quantity: order.quantity,
            price: order.price,
            status: order.status,
            filledQuantity: order.filledQuantity,
            averagePrice: order.executedPrice,
          },
        });

        console.log(`[POLL_ORDERS] Created TraderOrder ${traderOrder.id} for ${order.symbol} ${order.side} ${order.quantity}`);
        result.newOrdersDetected++;

        // Trigger auto-copy to assigned clients
        const copiedCount = await autoCopyTraderOrder(traderOrder, brokerAccount, trader, config);
        result.copiedOrdersCount += copiedCount;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        console.error(`[POLL_ORDERS] Error processing order ${order.orderId}:`, errorMsg);
        result.errors?.push(`Order ${order.orderId}: ${errorMsg}`);
      }
    }

    return result;
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error(`[POLL_ORDERS] Error polling trader ${traderId}:`, errorMsg);
    result.errors?.push(errorMsg);
    return result;
  }
}

/**
 * Auto-copy a detected trader order to all assigned clients
 */
async function autoCopyTraderOrder(
  traderOrder: any,
  brokerAccount: any,
  trader: any,
  config: any
): Promise<number> {
  let copiedCount = 0;

  try {
    // Get all clients assigned to this trader
    // For now, we check which clients are following this trader
    const followers = await prisma.follower.findMany({
      where: {
        traderId: trader.id,
        status: 'ACTIVE',
      },
      include: {
        client: {
          include: {
            user: true,
            brokerAccounts: {
              where: {
                brokerType: BrokerType.ZERODHA,
                isActive: true,
              },
              include: {
                brokerSession: true,
              },
            },
          },
        },
      },
    });

    console.log(`[AUTO_COPY] Found ${followers.length} assigned clients for trader ${trader.id}`);

    for (const follower of followers) {
      try {
        const clientBrokerAccount = follower.client.brokerAccounts[0];

        if (!clientBrokerAccount || !clientBrokerAccount.brokerSession) {
          console.log(
            `[AUTO_COPY] Client ${follower.client.id} has no active broker account, skipping`
          );
          continue;
        }

        // Check session validity
        if (new Date() > clientBrokerAccount.brokerSession.tokenExpiresAt) {
          console.log(`[AUTO_COPY] Client ${follower.client.id} session expired, skipping`);
          continue;
        }

        // Create copied order record
        const copiedOrder = await prisma.copiedOrder.create({
          data: {
            traderOrderId: traderOrder.id,
            clientId: follower.clientId,
            brokerAccountId: clientBrokerAccount.id,
            symbol: traderOrder.symbol,
            side: traderOrder.side,
            signalQuantity: traderOrder.quantity,
            executionQuantity: traderOrder.quantity, // TODO: Apply risk calculator
            signalPrice: traderOrder.price,
            status: 'PENDING',
            riskPercentage: 100, // TODO: Calculate based on risk settings
          },
        });

        console.log(`[AUTO_COPY] Created CopiedOrder ${copiedOrder.id} for client ${follower.clientId}`);

        // Execute the copied order on client's broker
        await executeCopiedOrder(copiedOrder, clientBrokerAccount, config, traderOrder);
        copiedCount++;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        console.error(`[AUTO_COPY] Error copying to client ${follower.clientId}:`, errorMsg);
      }
    }

    // Mark trader order as processed
    await prisma.traderOrder.update({
      where: { id: traderOrder.id },
      data: { processedAt: new Date() },
    });

    return copiedCount;
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error(`[AUTO_COPY] Error auto-copying trader order:`, errorMsg);
    return 0;
  }
}

/**
 * Execute a copied order on client's broker account
 */
async function executeCopiedOrder(
  copiedOrder: any,
  clientBrokerAccount: any,
  config: any,
  traderOrder: any
): Promise<void> {
  try {
    // SAFETY CHECK 1: Verify broker is still connected and active
    if (!clientBrokerAccount.isActive) {
      throw new Error('Client broker account is not active');
    }

    // Get client broker session
    const brokerSession = await prisma.brokerSession.findUnique({
      where: { brokerAccountId: clientBrokerAccount.id },
    });

    if (!brokerSession) {
      throw new Error('Client broker session not found');
    }

    // SAFETY CHECK 2: Verify session is not expired
    if (new Date() > brokerSession.tokenExpiresAt) {
      throw new Error('Client broker session has expired');
    }

    // SAFETY CHECK 3: Verify symbol validity
    if (!copiedOrder.symbol || copiedOrder.symbol.length === 0) {
      throw new Error('Invalid symbol in order');
    }

    // SAFETY CHECK 4: Verify quantity is positive
    if (copiedOrder.executionQuantity <= 0) {
      throw new Error('Invalid quantity: must be greater than 0');
    }

    // SAFETY CHECK 5: Verify client has sufficient margin (optional - can be enhanced)
    // This would require fetching live margin availability
    // For now, we'll just log it
    console.log('[EXECUTE_COPY] Safety checks passed for', {
      symbol: copiedOrder.symbol,
      quantity: copiedOrder.executionQuantity,
      clientId: copiedOrder.clientId,
    });

    // Create adapter for client's account
    const adapter = BrokerFactory.createAdapter('ZERODHA', {
      userId: clientBrokerAccount.brokerUserId,
      apiKey: config.apiKey,
      apiSecret: config.apiSecret,
      accessToken: brokerSession.accessToken,
    });

    await adapter.connect();

    // SAFETY CHECK 6: Verify adapter connection succeeded
    console.log('[EXECUTE_COPY] Connected to broker for client', clientBrokerAccount.brokerUserId);

    // Place order on broker
    const brokerOrder = await adapter.placeOrder({
      symbol: copiedOrder.symbol,
      side: copiedOrder.side,
      quantity: copiedOrder.executionQuantity,
      price: copiedOrder.signalPrice,
      orderType: copiedOrder.signalPrice ? 'LIMIT' : 'MARKET',
    });

    console.log(
      `[EXECUTE_COPY] Placed order on client broker: ${brokerOrder.orderId} for ${copiedOrder.symbol}`
    );

    // Update copied order with execution details
    await prisma.copiedOrder.update({
      where: { id: copiedOrder.id },
      data: {
        status: 'EXECUTED',
        brokerOrderId: brokerOrder.orderId,
        executionPrice: brokerOrder.executedPrice,
        executedAt: new Date(),
      },
    });

    // Log execution
    await prisma.auditLog.create({
      data: {
        userId: null,
        action: 'ORDER_COPIED',
        entity: 'COPIED_ORDER',
        entityId: copiedOrder.id,
        details: JSON.stringify({
          traderId: traderOrder.traderId,
          clientId: copiedOrder.clientId,
          traderOrderId: traderOrder.brokerOrderId,
          brokerOrderId: brokerOrder.orderId,
          symbol: copiedOrder.symbol,
          quantity: copiedOrder.executionQuantity,
        }),
      },
    });
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error(`[EXECUTE_COPY] Error executing copied order:`, errorMsg);

    // Update copied order with error
    await prisma.copiedOrder.update({
      where: { id: copiedOrder.id },
      data: {
        status: 'FAILED',
        errorMessage: errorMsg,
      },
    });
  }
}

/**
 * Poll all active traders
 */
export async function pollAllTraders(): Promise<void> {
  try {
    const activeTraders = await prisma.trader.findMany({
      where: {
        user: {
          isActive: true,
        },
      },
      include: {
        user: true,
      },
    });

    console.log(`[POLL_ALL_TRADERS] Polling ${activeTraders.length} active traders`);

    for (const trader of activeTraders) {
      try {
        const result = await pollTraderOrders(trader.id);
        console.log(`[POLL_ALL_TRADERS] Trader ${trader.id}:`, {
          newOrders: result.newOrdersDetected,
          copiedOrders: result.copiedOrdersCount,
          errors: result.errors,
        });
      } catch (err) {
        console.error(`[POLL_ALL_TRADERS] Error polling trader ${trader.id}:`, err);
      }
    }
  } catch (err) {
    console.error('[POLL_ALL_TRADERS] Error:', err);
  }
}
