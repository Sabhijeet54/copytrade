// types/index.ts

export enum Role {
  ADMIN = "ADMIN",
  TRADER = "TRADER",
  CLIENT = "CLIENT",
}

export enum BrokerType {
  ZERODHA = "ZERODHA",
  UPSTOX = "UPSTOX",
  ANGEL_ONE = "ANGEL_ONE",
  DHAN = "DHAN",
  FYERS = "FYERS",
  FIVE_PAISA = "FIVE_PAISA",
  ALICE_BLUE = "ALICE_BLUE",
  KOTAK_NEO = "KOTAK_NEO",
  ICICI_DIRECT = "ICICI_DIRECT",
  SHOONYA = "SHOONYA",
}

export enum OrderSide {
  BUY = "BUY",
  SELL = "SELL",
}

export enum SignalStatus {
  ACTIVE = "ACTIVE",
  CLOSED = "CLOSED",
  CANCELLED = "CANCELLED",
}

export enum OrderStatus {
  PENDING = "PENDING",
  EXECUTED = "EXECUTED",
  PARTIALLY_FILLED = "PARTIALLY_FILLED",
  REJECTED = "REJECTED",
  CANCELLED = "CANCELLED",
}

export enum SubscriptionStatus {
  ACTIVE = "ACTIVE",
  PAUSED = "PAUSED",
  CANCELLED = "CANCELLED",
  EXPIRED = "EXPIRED",
}

// User Session Type
export interface UserSession {
  id: string;
  email: string;
  name: string;
  role: Role;
  avatar?: string;
}

// Trade Signal DTO
export interface TradeSignalDTO {
  symbol: string;
  side: OrderSide;
  quantity: number;
  limitPrice?: number;
  stopLoss?: number;
  target?: number;
  notes?: string;
}

// Broker Account DTO
export interface BrokerAccountDTO {
  brokerType: BrokerType;
  brokerUserId: string;
  apiKey?: string;
  apiSecret?: string;
  accountNumber?: string;
}

// Subscription DTO
export interface SubscriptionDTO {
  traderId: string;
  planType: string;
  monthlyFee: number;
}

// Pagination
export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

// API Response
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

// Broker Adapte DTO
export interface BrokerProfile {
  userId: string;
  name: string;
  email: string;
  balance: number;
  holdings: Holding[];
  positions: Position[];
}

export interface Holding {
  symbol: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  value: number;
}

export interface Position {
  symbol: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  pnl: number;
  pnlPercentage: number;
}

export interface OrderResponse {
  orderId: string;
  symbol: string;
  status: OrderStatus;
  side: OrderSide;
  quantity: number;
  filledQuantity: number;
  price?: number;
  executedPrice?: number;
}
