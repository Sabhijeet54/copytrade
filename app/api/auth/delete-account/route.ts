import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { verifyPassword } from '@/lib/utils/password';
import { verifyToken } from '@/lib/utils/token';
import { cookies } from 'next/headers';

const deleteAccountSchema = {
  password: (val: unknown) => typeof val === 'string' && val.length > 0,
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { password } = body;

    // Validate password provided
    if (!password || typeof password !== 'string') {
      return NextResponse.json(
        { error: 'Password is required' },
        { status: 400 }
      );
    }

    // Get auth token from cookie
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Verify token
    const userId = await verifyToken(token);
    if (!userId) {
      return NextResponse.json(
        { error: 'Invalid or expired token' },
        { status: 401 }
      );
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Verify password
    const isPasswordValid = await verifyPassword(password, user.password);
    if (!isPasswordValid) {
      console.warn('[AUTH] delete account failed - invalid password', { userId });
      return NextResponse.json(
        { error: 'Invalid password' },
        { status: 401 }
      );
    }

    // Delete all user-related data in correct order (respecting foreign keys)
    console.info('[AUTH] deleting account', { userId, email: user.email });

    // Delete in order of dependencies
    if (user.role === 'TRADER') {
      // Delete trader's orders and copies
      const traderOrders = await prisma.traderOrder.findMany({
        where: { traderId: user.id },
      });
      
      for (const order of traderOrders) {
        await prisma.copiedOrder.deleteMany({
          where: { traderOrderId: order.id },
        });
      }

      await prisma.traderOrder.deleteMany({
        where: { traderId: user.id },
      });

      // Delete copy trade executions
      await prisma.copyTradeExecution.deleteMany({
        where: { traderId: user.id },
      });

      // Delete signal execution logs
      await prisma.signalExecutionLog.deleteMany({
        where: { traderId: user.id },
      });

      // Delete trade signals
      await prisma.tradeSignal.deleteMany({
        where: { traderId: user.id },
      });

      // Delete followers
      await prisma.follower.deleteMany({
        where: { traderId: user.id },
      });

      // Delete trader record
      await prisma.trader.deleteMany({
        where: { userId: user.id },
      });
    } else if (user.role === 'CLIENT') {
      // Delete copied orders
      await prisma.copiedOrder.deleteMany({
        where: { clientId: user.id },
      });

      // Delete copy trade executions
      await prisma.copyTradeExecution.deleteMany({
        where: { clientId: user.id },
      });

      // Delete followers
      await prisma.follower.deleteMany({
        where: { clientId: user.id },
      });

      // Delete copy settings
      await prisma.clientCopySettings.deleteMany({
        where: { clientId: user.id },
      });

      // Delete client record
      await prisma.client.deleteMany({
        where: { userId: user.id },
      });
    }

    // Delete broker accounts and related data
    const brokerAccounts = await prisma.brokerAccount.findMany({
      where: { userId: user.id },
    });

    for (const account of brokerAccounts) {
      // Delete order executions
      await prisma.orderExecution.deleteMany({
        where: { brokerAccountId: account.id },
      });

      // Delete broker sync logs
      await prisma.brokerSyncLog.deleteMany({
        where: { brokerAccountId: account.id },
      });

      // Delete positions
      await prisma.position.deleteMany({
        where: { brokerAccountId: account.id },
      });

      // Delete holdings
      await prisma.holding.deleteMany({
        where: { brokerAccountId: account.id },
      });

      // Delete orders
      await prisma.order.deleteMany({
        where: { brokerAccountId: account.id },
      });

      // Delete broker session
      await prisma.brokerSession.deleteMany({
        where: { brokerAccountId: account.id },
      });
    }

    // Delete broker accounts
    await prisma.brokerAccount.deleteMany({
      where: { userId: user.id },
    });

    // Delete subscriptions
    await prisma.subscription.deleteMany({
      where: { userId: user.id },
    });

    // Delete copied trades
    await prisma.copiedTrade.deleteMany({
      where: { userId: user.id },
    });

    // Delete password resets
    await prisma.passwordReset.deleteMany({
      where: { email: user.email },
    });

    // Delete audit logs
    await prisma.auditLog.deleteMany({
      where: { userId: user.id },
    });

    // Finally, delete the user
    await prisma.user.delete({
      where: { id: user.id },
    });

    // Clear auth cookie
    const newCookieStore = await cookies();
    newCookieStore.delete('auth_token');

    console.info('[AUTH] account deleted successfully', { userId, email: user.email });

    return NextResponse.json(
      { message: 'Account deleted successfully' },
      { status: 200 }
    );
  } catch (error) {
    console.error('[AUTH] delete account error', error);
    return NextResponse.json(
      { error: 'Failed to delete account' },
      { status: 500 }
    );
  }
}
