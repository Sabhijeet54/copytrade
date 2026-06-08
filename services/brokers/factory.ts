// services/brokers/factory.ts

import { BrokerType } from '@prisma/client';
import { IBrokerAdapter, BrokerCredentials } from "./types";
import { ZerodhaAdapter } from "./zerodha-adapter";
import { AngelAdapter } from "./angel-adapter";
import { UpstoxAdapter } from "./upstox-adapter";
import { DhanAdapter } from "./dhan-adapter";
import { FyersAdapter } from '@/services/brokers/fyers-adapter';

/**
 * Factory for creating broker adapters
 * Routes to real broker implementations based on broker type
 */
export class BrokerFactory {
  static createAdapter(
    brokerType: BrokerType,
    credentials: BrokerCredentials
  ): IBrokerAdapter {
    switch (brokerType) {
      case BrokerType.ZERODHA:
        return new ZerodhaAdapter(credentials);
      case BrokerType.ANGEL_ONE:
        return new AngelAdapter(credentials);
      case BrokerType.UPSTOX:
        return new UpstoxAdapter(credentials);
      case BrokerType.DHAN:
        return new DhanAdapter(credentials);
      case BrokerType.FYERS:
        return new FyersAdapter(credentials);
      default:
        throw new Error(`Unsupported broker type: ${brokerType}`);
    }
  }

  static getBrokerName(brokerType: BrokerType): string {
    const names: Record<BrokerType, string> = {
      [BrokerType.ZERODHA]: "Zerodha",
      [BrokerType.UPSTOX]: "Upstox",
      [BrokerType.ANGEL_ONE]: "Angel One",
      [BrokerType.DHAN]: "Dhan",
      [BrokerType.FYERS]: "Fyers",
      [BrokerType.FIVE_PAISA]: "5Paisa",
      [BrokerType.ALICE_BLUE]: "Alice Blue",
      [BrokerType.KOTAK_NEO]: "Kotak Neo",
      [BrokerType.ICICI_DIRECT]: "ICICI Direct Breeze",
      [BrokerType.SHOONYA]: "Shoonya",
    };

    return names[brokerType] || "Unknown";
  }
}
