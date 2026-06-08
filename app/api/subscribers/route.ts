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

    const trader = await prisma.trader.findUnique({ where: { userId } });
    if (!trader) {
      return NextResponse.json({ error: 'Not a trader' }, { status: 403 });
    }

    const subscriptions = await prisma.subscription.findMany({
      where: {
        traderId: trader.id,
        status: 'ACTIVE',
      },
      include: {
        client: {
          include: {
            user: {
              select: {
                name: true,
                email: true,
                avatar: true,
              },
            },
            copySettings: {
              select: {
                autoCopyEnabled: true,
                capitalAllocation: true,
                maxTradeAmount: true,
                lastActivityAt: true,
              },
            },
            brokerAccounts: {
              where: { isActive: true },
              select: {
                id: true,
                brokerType: true,
                brokerUserId: true,
                accountNumber: true,
                isActive: true,
                updatedAt: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ subscriptions }, { status: 200 });
  } catch (error) {
    console.error('Get subscribers error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
