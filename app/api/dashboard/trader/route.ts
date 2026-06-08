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

    // Verify user is TRADER
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    if (user?.role !== 'TRADER') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get trader data
    const trader = await prisma.trader.findUnique({
      where: { userId }
    });

    if (!trader) {
      return NextResponse.json({ error: 'Trader not found' }, { status: 404 });
    }

    // Get followers count
    const followersCount = await prisma.follower.count({
      where: { traderId: trader.id }
    });

    // Get active signals
    const activeSignals = await prisma.tradeSignal.findMany({
      where: {
        traderId: trader.id,
        status: 'ACTIVE'
      },
      take: 10
    });

    // Get closed signals
    const closedSignals = await prisma.tradeSignal.findMany({
      where: {
        traderId: trader.id,
        status: 'CLOSED'
      },
      take: 10,
      orderBy: { closedAt: 'desc' }
    });

    // Get all copy trade executions for this trader's signals
    const executions = await prisma.copyTradeExecution.findMany({
      where: {
        traderId: trader.id,
        status: 'EXECUTED',
      },
      take: 300,
    });

    // Calculate win rate from execution records only
    let winRate = 0;
    if (executions.length > 0) {
      const profitable = executions.filter(
        (e) => (e.executionPrice || 0) > (e.signalPrice || 0)
      );
      winRate = Math.round((profitable.length / executions.length) * 100);
    }

    // Get subscribers (distinct clients with active subscriptions)
    const subscribers = await prisma.subscription.findMany({
      where: {
        traderId: trader.id,
        status: 'ACTIVE'
      },
      distinct: ['clientId']
    });

    const subscribersCount = subscribers.length;

    // Calculate monthly earnings from real active subscriptions
    const monthlyEarnings = subscribers.reduce((sum, sub) => sum + sub.monthlyFee, 0);

    return NextResponse.json({
      trader: {
        id: trader.id,
        winRate: Math.round(trader.winRate),
        totalTrades: trader.totalTrades,
        isVerified: trader.isVerified,
        rating: trader.rating,
        totalReturnPercentage: trader.totalReturnPercentage
      },
      stats: {
        followersCount,
        subscribersCount,
        activeSignals: activeSignals.length,
        closedSignals: closedSignals.length,
        winRate,
        monthlyEarnings,
        totalSignals: activeSignals.length + closedSignals.length
      },
      activeSignals,
      closedSignals
    }, { status: 200 });
  } catch (error) {
    console.error('Trader dashboard error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
