// services/trading/copy-trading-engine.ts

import { prisma } from "@/lib/db/prisma";
import { OrderSide } from "@/types";

/**
 * Copy Trading Engine
 * 
 * Phase 1: Simulation Only
 * - No real order execution
 * - All trades are recorded in database
 * - Future phases will integrate with real brokers
 */
export class CopyTradingEngine {
  /**
   * Create a trade signal from a trader
   */
  static async createTradeSignal(
    traderId: string,
    symbol: string,
    side: OrderSide,
    quantity: number,
    limitPrice?: number,
    stopLoss?: number,
    target?: number,
    notes?: string
  ) {
    const signal = await prisma.tradeSignal.create({
      data: {
        traderId,
        symbol: symbol.toUpperCase(),
        side,
        quantity,
        limitPrice,
        stopLoss,
        target,
        notes,
        status: "ACTIVE",
      },
      include: {
        trader: {
          include: {
            user: true,
          },
        },
      },
    });

    return signal;
  }

  /**
   * Copy a trade signal to all followers of the trader
   * This creates simulated copied trades for each follower
   */
  static async copyTradeToFollowers(tradeSignalId: string) {
    const signal = await prisma.tradeSignal.findUnique({
      where: { id: tradeSignalId },
      include: {
        trader: {
          include: {
            followers: {
              include: {
                client: true,
              },
            },
          },
        },
      },
    });

    if (!signal) {
      throw new Error("Trade signal not found");
    }

    const copiedTrades = [];

    // For each follower, create a copied trade
    for (const follower of signal.trader.followers) {
      const copiedTrade = await prisma.copiedTrade.create({
        data: {
          tradeSignalId,
          userId: follower.client.userId,
          clientId: follower.clientId,
          symbol: signal.symbol,
          side: signal.side,
          quantity: signal.quantity,
          limitPrice: signal.limitPrice,
          stopLoss: signal.stopLoss,
          target: signal.target,
          status: "ACTIVE",
          // Simulate execution
          executedPrice: signal.limitPrice || (Math.random() * 5000 + 1000),
          executedAt: new Date(),
        },
      });

      copiedTrades.push(copiedTrade);
    }

    return copiedTrades;
  }

  /**
   * Close a trade signal and all its copied trades
   */
  static async closeTradeSignal(
    tradeSignalId: string,
    closingPrice: number
  ) {
    const signal = await prisma.tradeSignal.update({
      where: { id: tradeSignalId },
      data: {
        status: "CLOSED",
        closedAt: new Date(),
      },
    });

    // Update all copied trades
    const copiedTrades = await prisma.copiedTrade.findMany({
      where: {
        tradeSignalId,
        status: "ACTIVE",
      },
    });

    for (const trade of copiedTrades) {
      const executedPrice = trade.executedPrice || 0;
      const pnl =
        trade.side === "BUY"
          ? (closingPrice - executedPrice) * trade.quantity
          : (executedPrice - closingPrice) * trade.quantity;
      const pnlPercentage =
        ((pnl / (executedPrice * trade.quantity)) * 100).toFixed(2);

      await prisma.copiedTrade.update({
        where: { id: trade.id },
        data: {
          status: "CLOSED",
          closedAt: new Date(),
          PnL: parseFloat(pnlPercentage),
        },
      });
    }

    return signal;
  }

  /**
   * Get all active signals from a trader
   */
  static async getTraderActiveSignals(traderId: string) {
    const signals = await prisma.tradeSignal.findMany({
      where: {
        traderId,
        status: "ACTIVE",
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return signals;
  }

  /**
   * Get all copied trades for a client
   */
  static async getClientCopiedTrades(clientId: string) {
    const trades = await prisma.copiedTrade.findMany({
      where: { clientId },
      include: {
        tradeSignal: {
          include: {
            trader: {
              include: {
                user: {
                  select: {
                    name: true,
                    email: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return trades;
  }

  /**
   * Get trader statistics
   */
  static async getTraderStats(traderId: string) {
    const signals = await prisma.tradeSignal.findMany({
      where: { traderId },
    });

    const copiedTrades = await prisma.copiedTrade.findMany({
      where: {
        tradeSignal: {
          traderId,
        },
      },
    });

    const closedTrades = copiedTrades.filter((t) => t.status === "CLOSED");
    const profitableTrades = closedTrades.filter((t) => (t.PnL || 0) > 0);
    const winRate =
      closedTrades.length > 0
        ? (profitableTrades.length / closedTrades.length) * 100
        : 0;

    return {
      totalSignals: signals.length,
      activeSignals: signals.filter((s) => s.status === "ACTIVE").length,
      closedSignals: signals.filter((s) => s.status === "CLOSED").length,
      totalCopiedTrades: copiedTrades.length,
      closedCopiedTrades: closedTrades.length,
      profitableTrades: profitableTrades.length,
      winRate: parseFloat(winRate.toFixed(2)),
    };
  }
}
