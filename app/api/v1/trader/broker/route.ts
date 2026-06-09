import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';
import { BrokerFactory } from '@/services/brokers/factory';

async function getTraderUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) return null;
  const userId = await verifyToken(token);
  if (!userId) return null;
  return prisma.user.findUnique({
    where: { id: userId },
    include: { trader: true },
  });
}

export async function GET(request: NextRequest) {
  try {
    const user = await getTraderUser();
    if (!user || user.role !== 'TRADER' || !user.trader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = user.id;

    const trader = user.trader;

    if (!trader) {
      return NextResponse.json({ error: 'Trader not found' }, { status: 404 });
    }

    // Get trader's Zerodha broker account
    const brokerAccount = await prisma.brokerAccount.findFirst({
      where: {
        userId: userId,
        brokerType: 'ZERODHA',
      },
      include: {
        brokerSession: true,
      },
    });

    if (!brokerAccount || !brokerAccount.isActive) {
      return NextResponse.json({
        connected: false,
      });
    }

    // Get broker session and verify it's still valid
    const session_data = brokerAccount.brokerSession;
    const isExpired = session_data?.tokenExpiresAt ? new Date() > session_data.tokenExpiresAt : true;

    if (isExpired) {
      return NextResponse.json({
        connected: false,
        message: 'Session expired. Please reconnect.',
      });
    }

    // Get MasterConfig for API credentials
    const config = await prisma.masterConfig.findUnique({
      where: { brokerName: 'ZERODHA' },
    });

    if (!config || !config.apiKey || !config.apiSecret) {
      return NextResponse.json({ error: 'Broker configuration missing' }, { status: 500 });
    }

    // Count connected clients
    const connectedClients = await prisma.follower.count({
      where: {
        traderId: trader.id,
        status: 'ACTIVE',
      },
    });

    // Create adapter to fetch latest data
    const adapter = BrokerFactory.createAdapter('ZERODHA', {
      userId: brokerAccount.brokerUserId,
      apiKey: config.apiKey,
      apiSecret: config.apiSecret,
      accessToken: session_data?.accessToken,
    });

    await adapter.connect();
    const [profile, funds, holdings, positions] = await Promise.all([
      adapter.getProfile(),
      adapter.getFunds(),
      adapter.getHoldings().catch(() => []),
      adapter.getPositions().catch(() => []),
    ]);

    // Extract balance safely
    let balanceAmount: number = 0;
    if (typeof funds.balance === 'object' && funds.balance !== null) {
      balanceAmount = (funds.balance as any).cash || 0;
    } else if (typeof funds.balance === 'number') {
      balanceAmount = funds.balance;
    }

    return NextResponse.json({
      connected: true,
      brokerType: brokerAccount.brokerType,
      brokerUserId: profile.userId,
      balance: balanceAmount,
      marginAvailable: (funds as any).margin_available || 0,
      holdings: holdings,
      positions: positions,
      connectedClients,
    });
  } catch (error) {
    console.error('[TRADER_BROKER] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch broker status' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getTraderUser();
    if (!user || user.role !== 'TRADER' || !user.trader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Delete trader's broker account
    await prisma.brokerAccount.deleteMany({
      where: {
        userId: user.id,
        brokerType: 'ZERODHA',
      },
    });

    return NextResponse.json({ message: 'Broker disconnected successfully' });
  } catch (error) {
    console.error('[TRADER_BROKER_DELETE] Error:', error);
    return NextResponse.json(
      { error: 'Failed to disconnect broker' },
      { status: 500 }
    );
  }
}
