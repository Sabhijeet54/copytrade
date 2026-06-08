#!/usr/bin/env node

/**
 * Verify Supabase connection and database setup
 */

import { prisma } from "@/lib/db/prisma";

async function verifyDatabase() {
  console.log("🔍 Verifying Supabase database connection...\n");

  try {
    // Test 1: Connect to database
    console.log("1️⃣  Testing database connection...");
    const users = await prisma.user.count();
    console.log(`   ✅ Connected! Found ${users} users\n`);

    // Test 2: Check tables exist
    console.log("2️⃣  Checking tables...");
    const tables = [
      "User",
      "Trader",
      "Client",
      "TradeSignal",
      "CopiedTrade",
      "BrokerAccount",
      "Follower",
      "Subscription",
      "Order",
      "Position",
      "Holding",
      "PasswordReset",
      "AuditLog",
    ];

    for (const table of tables) {
      try {
        await (prisma as any)[table.charAt(0).toLowerCase() + table.slice(1)].count();
        console.log(`   ✅ ${table}`);
      } catch (error) {
        console.log(`   ❌ ${table} - NOT FOUND`);
      }
    }

    console.log("\n3️⃣  Sample data:");
    const sampleUser = await prisma.user.findFirst();
    if (sampleUser) {
      console.log(`   ✅ First user: ${sampleUser.email} (${sampleUser.role})`);
    } else {
      console.log(`   ℹ️  No users found - run 'npm run seed' to create demo data`);
    }

    console.log("\n✅ Database verification complete!");
    process.exit(0);
  } catch (error) {
    console.error("\n❌ Database connection failed:");
    console.error(error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

verifyDatabase();
