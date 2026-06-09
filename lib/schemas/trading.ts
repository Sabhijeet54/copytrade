// lib/schemas/trading.ts

import { z } from "zod";

// Removed manual signal creation - copy trading is automatic order detection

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

export type FollowTraderInput = z.infer<typeof followTraderSchema>;
export type SubscribeToTraderInput = z.infer<typeof subscribeToTraderSchema>;

