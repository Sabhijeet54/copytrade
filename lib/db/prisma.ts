// lib/db/prisma.ts

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = global as unknown as { prisma: PrismaClient | null };

function getPrismaClient() {
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }

  // Create the adapter with PrismaPg (handles connection pooling internally)
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });

  // Create PrismaClient with the adapter
  const prisma = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["info", "warn", "error"] : ["error"],
  });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prisma;
  }

  return prisma;
}

export const prisma = getPrismaClient();
