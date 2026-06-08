// lib/schemas/broker.ts

import { z } from "zod";
import { BrokerType } from "@/types";

export const connectBrokerSchema = z.object({
  brokerType: z.enum([
    "ZERODHA",
    "UPSTOX",
    "ANGEL_ONE",
    "DHAN",
    "FYERS",
    "FIVE_PAISA",
    "ALICE_BLUE",
    "KOTAK_NEO",
    "ICICI_DIRECT",
    "SHOONYA",
  ] as const),
  brokerUserId: z.string().min(1, "Broker user ID is required"),
  apiKey: z.string().optional(),
  apiSecret: z.string().optional(),
  accountNumber: z.string().optional(),
});

export const updateBrokerAccountSchema = z.object({
  brokerAccountId: z.string().min(1, "Broker account ID is required"),
  isActive: z.boolean().optional(),
});

export const disconnectBrokerSchema = z.object({
  brokerAccountId: z.string().min(1, "Broker account ID is required"),
});

export type ConnectBrokerInput = z.infer<typeof connectBrokerSchema>;
export type UpdateBrokerAccountInput = z.infer<typeof updateBrokerAccountSchema>;
export type DisconnectBrokerInput = z.infer<typeof disconnectBrokerSchema>;
