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

    // Verify user is ADMIN
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    if (user?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get system stats
    const totalUsers = await prisma.user.count();
    const totalTraders = await prisma.trader.count();
    const totalClients = await prisma.client.count();
    const totalSignals = await prisma.tradeSignal.count();
    const activeSignals = await prisma.tradeSignal.count({
      where: { status: 'ACTIVE' }
    });
    const totalSubscriptions = await prisma.subscription.count();
    const activeSubscriptions = await prisma.subscription.count({
      where: { status: 'ACTIVE' }
    });
    const totalConnections = await prisma.brokerAccount.count();
    const activeConnections = await prisma.brokerAccount.count({
      where: { isActive: true }
    });

    // Get recent users
    const recentUsers = await prisma.user.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true
      }
    });

    // Get top traders
    const topTraders = await prisma.trader.findMany({
      take: 5,
      orderBy: { winRate: 'desc' },
      include: {
        user: {
          select: {
            name: true,
            email: true
          }
        },
        _count: {
          select: { followers: true }
        }
      }
    });

    // Get recent signals
    const recentSignals = await prisma.tradeSignal.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: {
        trader: {
          select: {
            user: {
              select: { name: true }
            }
          }
        }
      }
    });

    // Get revenue from subscriptions
    const subscriptionRevenue = await prisma.subscription.findMany({
      select: { monthlyFee: true }
    });
    const totalRevenue = subscriptionRevenue.reduce((sum, sub) => sum + sub.monthlyFee, 0);

    // Get broker stats
    const brokerStats = await prisma.brokerAccount.groupBy({
      by: ['brokerType'],
      _count: true
    });

    return NextResponse.json({
      stats: {
        totalUsers,
        totalTraders,
        totalClients,
        totalSignals,
        activeSignals,
        totalSubscriptions,
        activeSubscriptions,
        totalConnections,
        activeConnections,
        monthlyRevenue: totalRevenue
      },
      recentUsers,
      topTraders,
      recentSignals,
      brokerStats
    }, { status: 200 });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
