// lib/schemas/trading.ts

import { z } from "zod";
import { OrderSide } from "@/types";

export const createTradeSignalSchema = z.object({
  symbol: z
    .string()
    .min(1, "Symbol is required")
    .max(10, "Symbol must be 10 characters or less")
    .toUpperCase(),
  side: z.enum(["BUY", "SELL"]),
  quantity: z
    .number()
    .int("Quantity must be an integer")
    .positive("Quantity must be greater than 0"),
  limitPrice: z.number().positive().optional(),
  stopLoss: z.number().positive().optional(),
  target: z.number().positive().optional(),
  notes: z.string().max(500).optional(),
});

export const followTraderSchema = z.object({
  traderId: z.string().min(1, "Trader ID is required"),
});

export const subscribeToTraderSchema = z.object({
  traderId: z.string().min(1, "Trader ID is required"),
  planType: z.string().min(1, "Plan type is required"),
  monthlyFee: z
    .number()
    .positive("Monthly fee must be greater than 0"),
});

export const closeTradeSignalSchema = z.object({
  tradeSignalId: z.string().min(1, "Trade signal ID is required"),
  closingPrice: z
    .number()
    .positive("Closing price must be greater than 0"),
});

export type CreateTradeSignalInput = z.infer<typeof createTradeSignalSchema>;
export type FollowTraderInput = z.infer<typeof followTraderSchema>;
export type SubscribeToTraderInput = z.infer<typeof subscribeToTraderSchema>;
export type CloseTradeSignalInput = z.infer<typeof closeTradeSignalSchema>;
