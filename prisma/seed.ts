// prisma/seed.ts

import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { PrismaClient, Role, BrokerType, OrderSide } from "@prisma/client";

// Import from direct path instead of @ alias for seed execution
import * as crypto from 'crypto';
import { promisify } from 'util';

// Simple password hashing function for seed
async function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, 'salt', 64, (err, derivedKey) => {
      if (err) reject(err);
      resolve(derivedKey.toString('hex'));
    });
  });
}

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting database seed...");

  // Clean up existing data
  await prisma.auditLog.deleteMany();
  await prisma.copiedTrade.deleteMany();
  await prisma.tradeSignal.deleteMany();
  await prisma.follower.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.position.deleteMany();
  await prisma.holding.deleteMany();
  await prisma.order.deleteMany();
  await prisma.brokerAccount.deleteMany();
  await prisma.passwordReset.deleteMany();
  await prisma.client.deleteMany();
  await prisma.trader.deleteMany();
  await prisma.user.deleteMany();

  console.log("🗑️  Cleaned up existing data");

  // Create Admin User
  const adminPassword = await hashPassword("Admin@123");
  const admin = await prisma.user.create({
    data: {
      email: "admin@copytrade.dev",
      password: adminPassword,
      name: "Admin User",
      role: Role.ADMIN,
      avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=admin",
      phone: "+91-1234567890",
      isActive: true,
    },
  });
  console.log("✅ Admin created:", admin.email);

  // Create Traders
  const trader1Password = await hashPassword("Trader@123");
  const trader1 = await prisma.user.create({
    data: {
      email: "rajesh.trader@copytrade.dev",
      password: trader1Password,
      name: "Rajesh Kumar",
      role: Role.TRADER,
      avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=rajesh",
      phone: "+91-9876543210",
      isActive: true,
      trader: {
        create: {
          bio: "Senior trader with 8+ years experience in Indian stock market",
          experience: "8+ years",
          winRate: 72.5,
          totalTrades: 284,
          totalReturnPercentage: 145.3,
          isVerified: true,
          rating: 4.8,
        },
      },
    },
    include: { trader: true },
  });
  console.log("✅ Trader 1 created:", trader1.email);

  const trader2Password = await hashPassword("Trader@123");
  const trader2 = await prisma.user.create({
    data: {
      email: "priya.trader@copytrade.dev",
      password: trader2Password,
      name: "Priya Sharma",
      role: Role.TRADER,
      avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=priya",
      phone: "+91-9876543211",
      isActive: true,
      trader: {
        create: {
          bio: "Options specialist trading derivatives",
          experience: "5 years",
          winRate: 65.2,
          totalTrades: 156,
          totalReturnPercentage: 89.5,
          isVerified: true,
          rating: 4.5,
        },
      },
    },
    include: { trader: true },
  });
  console.log("✅ Trader 2 created:", trader2.email);

  // Create Test Trader (User's account)
  const testTraderPassword = await hashPassword("Test@123");
  const testTrader = await prisma.user.create({
    data: {
      email: "Sabhijeet548@gmail.com",
      password: testTraderPassword,
      name: "Abhijeet Rathore",
      role: Role.TRADER,
      avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=abhijeet",
      phone: "+91-9999999999",
      isActive: true,
      trader: {
        create: {
          bio: "Platform creator and test trader",
          experience: "10+ years",
          winRate: 68.0,
          totalTrades: 200,
          totalReturnPercentage: 120.5,
          isVerified: true,
          rating: 4.7,
        },
      },
    },
    include: { trader: true },
  });
  console.log("✅ Test Trader created:", testTrader.email);

  // Create Clients
  const client1Password = await hashPassword("Client@123");
  const client1 = await prisma.user.create({
    data: {
      email: "arvind.client@copytrade.dev",
      password: client1Password,
      name: "Arvind Patel",
      role: Role.CLIENT,
      avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=arvind",
      phone: "+91-9876543220",
      isActive: true,
      client: {
        create: {
          totalInvested: 500000,
          totalReturns: 75000,
          portfolioValue: 575000,
        },
      },
    },
    include: { client: true },
  });
  console.log("✅ Client 1 created:", client1.email);

  const client2Password = await hashPassword("Client@123");
  const client2 = await prisma.user.create({
    data: {
      email: "neha.client@copytrade.dev",
      password: client2Password,
      name: "Neha Singh",
      role: Role.CLIENT,
      avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=neha",
      phone: "+91-9876543221",
      isActive: true,
      client: {
        create: {
          totalInvested: 750000,
          totalReturns: 120000,
          portfolioValue: 870000,
        },
      },
    },
    include: { client: true },
  });
  console.log("✅ Client 2 created:", client2.email);

  // Create Broker Account for Client 1
  const brokerAccount = await prisma.brokerAccount.create({
    data: {
      userId: client1.id,
      clientId: client1.client!.id,
      brokerType: BrokerType.ZERODHA,
      brokerUserId: "zerodha_12345",
      accountNumber: "DP-AUTO-001",
      balance: 500000,
      isActive: true,
    },
  });
  console.log("✅ Broker account created for Client 1");

  // Create Holdings
  await prisma.holding.create({
    data: {
      brokerAccountId: brokerAccount.id,
      symbol: "RELIANCE",
      quantity: 10,
      averagePrice: 2500,
      currentPrice: 2650,
      value: 26500,
    },
  });

  await prisma.holding.create({
    data: {
      brokerAccountId: brokerAccount.id,
      symbol: "INFY",
      quantity: 50,
      averagePrice: 1800,
      currentPrice: 1900,
      value: 95000,
    },
  });
  console.log("✅ Holdings created");

  // Create Followers
  await prisma.follower.create({
    data: {
      traderId: trader1.trader!.id,
      clientId: client1.client!.id,
    },
  });

  await prisma.follower.create({
    data: {
      traderId: trader1.trader!.id,
      clientId: client2.client!.id,
    },
  });

  await prisma.follower.create({
    data: {
      traderId: trader2.trader!.id,
      clientId: client1.client!.id,
    },
  });
  console.log("✅ Follower relationships created");

  // Create Subscriptions
  await prisma.subscription.create({
    data: {
      userId: client1.id,
      clientId: client1.client!.id,
      traderId: trader1.trader!.id,
      planType: "PRO",
      monthlyFee: 2999,
      status: "ACTIVE",
      renewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.subscription.create({
    data: {
      userId: client2.id,
      clientId: client2.client!.id,
      traderId: trader1.trader!.id,
      planType: "BASIC",
      monthlyFee: 999,
      status: "ACTIVE",
      renewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  console.log("✅ Subscriptions created");

  // Create Trade Signals
  const signal1 = await prisma.tradeSignal.create({
    data: {
      traderId: trader1.trader!.id,
      symbol: "RELIANCE",
      side: OrderSide.BUY,
      quantity: 100,
      limitPrice: 2650,
      stopLoss: 2500,
      target: 2850,
      notes: "Strong bullish breakout on daily chart",
      status: "ACTIVE",
    },
  });
  console.log("✅ Trade Signal 1 created");

  const signal2 = await prisma.tradeSignal.create({
    data: {
      traderId: trader2.trader!.id,
      symbol: "INFY",
      side: OrderSide.SELL,
      quantity: 50,
      limitPrice: 1850,
      stopLoss: 1950,
      target: 1700,
      notes: "Resistance broken, expecting pullback",
      status: "ACTIVE",
    },
  });
  console.log("✅ Trade Signal 2 created");

  // Create Copied Trades
  await prisma.copiedTrade.create({
    data: {
      tradeSignalId: signal1.id,
      userId: client1.id,
      clientId: client1.client!.id,
      symbol: "RELIANCE",
      side: OrderSide.BUY,
      quantity: 100,
      limitPrice: 2650,
      stopLoss: 2500,
      target: 2850,
      status: "ACTIVE",
      executedPrice: 2648,
      executedAt: new Date(),
    },
  });

  await prisma.copiedTrade.create({
    data: {
      tradeSignalId: signal1.id,
      userId: client2.id,
      clientId: client2.client!.id,
      symbol: "RELIANCE",
      side: OrderSide.BUY,
      quantity: 100,
      limitPrice: 2650,
      stopLoss: 2500,
      target: 2850,
      status: "ACTIVE",
      executedPrice: 2649,
      executedAt: new Date(),
    },
  });
  console.log("✅ Copied Trades created");

  // Create Audit Log
  await prisma.auditLog.create({
    data: {
      userId: trader1.id,
      action: "SIGNAL_CREATED",
      entity: "TRADE_SIGNAL",
      entityId: signal1.id,
      details: JSON.stringify({
        symbol: "RELIANCE",
        side: "BUY",
        quantity: 100,
      }),
    },
  });
  console.log("✅ Audit log created");

  console.log("\n✨ Database seeding completed successfully!");
  console.log("\n📝 Test Credentials:");
  console.log("  Admin: admin@copytrade.dev / Admin@123");
  console.log("  Trader 1: rajesh.trader@copytrade.dev / Trader@123");
  console.log("  Trader 2: priya.trader@copytrade.dev / Trader@123");
  console.log("  Client 1: arvind.client@copytrade.dev / Client@123");
  console.log("  Client 2: neha.client@copytrade.dev / Client@123");
}

main()
  .catch((e) => {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
