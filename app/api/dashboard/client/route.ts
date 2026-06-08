import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/utils/token';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = await verifyToken(token);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify user is CLIENT
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    if (user?.role !== 'CLIENT') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get client data
    const client = await prisma.client.findUnique({
      where: { userId }
    });

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    // Get broker accounts
    const brokerAccounts = await prisma.brokerAccount.findMany({
      where: { userId },
      select: {
        id: true,
        brokerType: true,
        brokerUserId: true,
        balance: true,
        isActive: true,
        connectedAt: true,
        _count: {
          select: {
            holdings: true,
            positions: true,
            orders: true
          }
        }
      }
    });

    // Get active subscriptions
    const subscriptions = await prisma.subscription.findMany({
      where: { 
        clientId: client.id,
        status: 'ACTIVE'
      },
      include: {
        user: {
          select: {
            name: true,
            email: true
          }
        }
      },
      take: 5
    });

    // Calculate total portfolio value
    const totalPortfolioValue = brokerAccounts.reduce((sum, account) => sum + account.balance, 0);

    // Get active copy trades
    const activeTrades = await prisma.copiedTrade.findMany({
      where: {
        clientId: client.id,
        status: 'ACTIVE'
      },
      include: {
        tradeSignal: {
          select: {
            symbol: true,
            side: true,
            trader: {
              select: {
                user: {
                  select: { name: true }
                }
              }
            }
          }
        }
      },
      take: 10
    });

    // Get trading history (closed trades)
    const closedTrades = await prisma.copiedTrade.findMany({
      where: {
        clientId: client.id,
        status: 'CLOSED'
      },
      take: 10,
      orderBy: { closedAt: 'desc' }
    });

    // Calculate P&L from closed trades
    const totalPnL = closedTrades.reduce((sum, trade) => sum + (trade.PnL || 0), 0);
    const winRate = closedTrades.length > 0 
      ? (closedTrades.filter(t => (t.PnL || 0) > 0).length / closedTrades.length) * 100
      : 0;

    return NextResponse.json({
      portfolio: {
        totalValue: totalPortfolioValue,
        totalInvested: client.totalInvested,
        totalReturns: client.totalReturns,
        totalPnL,
        winRate: Math.round(winRate)
      },
      brokers: brokerAccounts,
      subscriptions,
      activeTrades,
      closedTrades,
      stats: {
        connectedBrokers: brokerAccounts.length,
        activeSubscriptions: subscriptions.length,
        activeTrades: activeTrades.length,
        totalTrades: activeTrades.length + closedTrades.length
      }
    }, { status: 200 });
  } catch (error) {
    console.error('Dashboard error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
