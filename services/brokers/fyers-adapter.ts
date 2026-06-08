// services/brokers/fyers-adapter.ts
import {
  IBrokerAdapter,
  BrokerCredentials,
  BrokerProfile,
  BrokerHolding,
  BrokerPosition,
  BrokerOrder,
  PlaceOrderRequest,
} from './types';

interface FyersCredentials extends BrokerCredentials {
  apiKey: string;
  accessToken: string;
}

export class FyersAdapter implements IBrokerAdapter {
  private credentials: FyersCredentials;
  private baseUrl = 'https://api.fyers.in/api/v2';
  private isConnected = false;

  constructor(credentials: BrokerCredentials) {
    this.credentials = credentials as FyersCredentials;
  }

  async connect(): Promise<void> {
    const response = await fetch(`${this.baseUrl}/profile`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Fyers connection failed: ${response.statusText}`);
    }

    this.isConnected = true;
  }

  async disconnect(): Promise<void> {
    this.isConnected = false;
  }

  async refreshToken(): Promise<string | null> {
    if (!this.credentials.refreshToken) return null;
    return this.credentials.accessToken || null;
  }

  async getProfile(): Promise<BrokerProfile> {
    this.ensureConnected();

    const response = await fetch(`${this.baseUrl}/profile`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) throw new Error('Failed to fetch profile');
    const data = await response.json();

    return {
      userId: data?.data?.fy_id || this.credentials.userId,
      name: data?.data?.name || this.credentials.userId,
      email: data?.data?.email || `${this.credentials.userId}@fyers.local`,
      balance: 0,
      holdings: await this.getHoldings(),
      positions: await this.getPositions(),
    };
  }

  async getFunds(): Promise<{ balance: number; free: number; used: number }> {
    this.ensureConnected();
    const response = await fetch(`${this.baseUrl}/funds`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) throw new Error('Failed to fetch funds');
    const data = await response.json();
    const equity = data?.fund_limit?.[0] || {};

    const balance = Number(equity?.equityAmount || equity?.available || 0);
    const free = Number(equity?.available || balance);
    const used = Math.max(0, balance - free);

    return { balance, free, used };
  }

  async getHoldings(): Promise<BrokerHolding[]> {
    this.ensureConnected();
    const response = await fetch(`${this.baseUrl}/holdings`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) throw new Error('Failed to fetch holdings');
    const data = await response.json();

    const holdings = data?.holdings || [];
    return holdings.map((holding: any) => ({
      symbol: holding.symbol,
      quantity: Number(holding.qty || 0),
      averagePrice: Number(holding.costPrice || 0),
      currentPrice: Number(holding.ltp || 0),
      value: Number(holding.marketVal || 0),
    }));
  }

  async getPositions(): Promise<BrokerPosition[]> {
    this.ensureConnected();
    const response = await fetch(`${this.baseUrl}/positions`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) throw new Error('Failed to fetch positions');
    const data = await response.json();

    const positions = data?.netPositions || [];
    return positions.map((position: any) => ({
      symbol: position.symbol,
      quantity: Number(position.qty || 0),
      averagePrice: Number(position.avgPrice || 0),
      currentPrice: Number(position.ltp || 0),
      pnl: Number(position.pl || 0),
      pnlPercentage: Number(position.plPercent || 0),
    }));
  }

  async placeOrder(request: PlaceOrderRequest): Promise<BrokerOrder> {
    this.ensureConnected();

    const body = JSON.stringify({
      symbol: request.symbol,
      qty: request.quantity,
      type: request.orderType === 'MARKET' ? 2 : 1,
      side: request.side === 'BUY' ? 1 : -1,
      productType: 'INTRADAY',
      limitPrice: request.price || 0,
      stopPrice: 0,
      validity: 'DAY',
      disclosedQty: 0,
      offlineOrder: 'False',
      stopLoss: 0,
      takeProfit: 0,
    });

    const response = await fetch(`${this.baseUrl}/orders`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to place order: ${text}`);
    }

    const data = await response.json();
    const orderId = data?.id || data?.orderId || `FY-${Date.now()}`;

    return {
      orderId,
      symbol: request.symbol,
      side: request.side,
      quantity: request.quantity,
      price: request.price,
      status: 'PENDING',
      filledQuantity: 0,
      executedPrice: undefined,
    };
  }

  async modifyOrder(orderId: string, request: PlaceOrderRequest): Promise<BrokerOrder> {
    this.ensureConnected();

    const response = await fetch(`${this.baseUrl}/orders/${orderId}`, {
      method: 'PUT',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        id: orderId,
        qty: request.quantity,
        limitPrice: request.price || 0,
      }),
    });

    if (!response.ok) throw new Error('Failed to modify order');

    return {
      orderId,
      symbol: request.symbol,
      side: request.side,
      quantity: request.quantity,
      price: request.price,
      status: 'PENDING',
      filledQuantity: 0,
      executedPrice: undefined,
    };
  }

  async cancelOrder(orderId: string): Promise<void> {
    this.ensureConnected();
    const response = await fetch(`${this.baseUrl}/orders`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ id: orderId }),
    });

    if (!response.ok) throw new Error('Failed to cancel order');
  }

  async getOrders(): Promise<BrokerOrder[]> {
    this.ensureConnected();
    const response = await fetch(`${this.baseUrl}/orders`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) throw new Error('Failed to fetch orders');
    const data = await response.json();

    const orders = data?.orderBook || [];
    return orders.map((order: any) => ({
      orderId: order.id,
      symbol: order.symbol,
      side: Number(order.side) === 1 ? 'BUY' : 'SELL',
      quantity: Number(order.qty || 0),
      price: Number(order.limitPrice || 0),
      status: 'PENDING',
      filledQuantity: Number(order.filledQty || 0),
      executedPrice: Number(order.avgPrice || 0) || undefined,
    }));
  }

  private ensureConnected(): void {
    if (!this.isConnected) {
      throw new Error('Fyers adapter is not connected');
    }
  }

  private getAuthHeaders(): HeadersInit {
    return {
      'Content-Type': 'application/json',
      Authorization: `${this.credentials.apiKey}:${this.credentials.accessToken}`,
    };
  }
}
