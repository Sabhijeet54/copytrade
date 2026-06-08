// services/brokers/types.ts

export interface BrokerCredentials {
  userId: string;
  apiKey?: string;
  apiSecret?: string;
  accessToken?: string;
  refreshToken?: string;
}

export interface BrokerProfile {
  userId: string;
  name: string;
  email: string;
  balance: number;
  holdings: BrokerHolding[];
  positions: BrokerPosition[];
}

export interface BrokerHolding {
  symbol: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  value: number;
}

export interface BrokerPosition {
  symbol: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  pnl: number;
  pnlPercentage: number;
}

export interface BrokerOrder {
  orderId: string;
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  price?: number;
  status: "PENDING" | "EXECUTED" | "PARTIALLY_FILLED" | "REJECTED" | "CANCELLED";
  filledQuantity: number;
  executedPrice?: number;
}

export interface PlaceOrderRequest {
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  price?: number; // Limit price, if market order, this should be null
  orderType?: "LIMIT" | "MARKET";
}

export interface BrokerProvider {
  // Connection
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  refreshToken(): Promise<string | null>;

  // Account
  getProfile(): Promise<BrokerProfile>;
  getFunds(): Promise<{ balance: number; free: number; used: number }>;

  // Holdings and Positions
  getHoldings(): Promise<BrokerHolding[]>;
  getPositions(): Promise<BrokerPosition[]>;

  // Orders
  placeOrder(request: PlaceOrderRequest): Promise<BrokerOrder>;
  modifyOrder(orderId: string, request: PlaceOrderRequest): Promise<BrokerOrder>;
  cancelOrder(orderId: string): Promise<void>;
  getOrders(): Promise<BrokerOrder[]>;
}

export type IBrokerAdapter = BrokerProvider;
