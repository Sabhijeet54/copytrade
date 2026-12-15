// lib/utils/delete-user.ts
// Shared cascade delete for a user (master/TRADER or client/CLIENT).
// Used by self-delete (/api/auth/delete-account) and admin delete (/api/admin/users/[id]).

import { prisma } from '@/lib/db/prisma';
import type { User } from '@prisma/client';

export async function deleteUserCascade(user: User): Promise<void> {
  const userId = user.id;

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
}
