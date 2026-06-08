import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';

export async function GET() {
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

    const trader = await prisma.trader.findUnique({
      where: { userId },
      include: {
        followers: {
          where: { status: 'ACTIVE' },
          include: {
            client: {
              include: {
                copySettings: true,
                brokerAccounts: {
                  where: { isActive: true },
                  select: { balance: true },
                },
              },
            },
          },
        },
      },
    });

    if (!trader) {
      return NextResponse.json({ error: 'Not a trader' }, { status: 403 });
    }

    const activeFollowers = trader.followers.filter(
      (follower) =>
        follower.client.copySettings?.autoCopyEnabled &&
        follower.client.brokerAccounts.length > 0
    );

    const cumulativeCapital = activeFollowers.reduce((total, follower) => {
      const balance = follower.client.brokerAccounts[0]?.balance || 0;
      return total + balance;
    }, 0);

    const broadcastingAccount = await prisma.brokerAccount.findFirst({
      where: {
        userId,
        isActive: true,
        apiKey: { not: null },
        apiSecret: { not: null },
      },
      select: { id: true },
    });

    return NextResponse.json({
      connected: Boolean(broadcastingAccount),
      broadcastingActive: Boolean(broadcastingAccount),
      activeFollowers: activeFollowers.length,
      cumulativeCapital,
    });
  } catch (error) {
    console.error('Master status error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
