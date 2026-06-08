// services/brokers/upstox-adapter.ts
import {
  IBrokerAdapter,
  BrokerCredentials,
  BrokerProfile,
  BrokerHolding,
  BrokerPosition,
  BrokerOrder,
  PlaceOrderRequest,
} from './types';

interface UpstoxCredentials extends BrokerCredentials {
  apiKey: string;
  accessToken: string;
}

/**
 * Upstox REST API Adapter
 * Documentation: https://upstox.com/
 */
export class UpstoxAdapter implements IBrokerAdapter {
  private credentials: UpstoxCredentials;
  private baseUrl = 'https://api.upstox.com/v2';
  private isConnected = false;

  constructor(credentials: BrokerCredentials) {
    this.credentials = credentials as UpstoxCredentials;
  }

  async connect(): Promise<void> {
    try {
      // Test connection by fetching profile
      const response = await fetch(`${this.baseUrl}/user/profile`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Upstox connection failed: ${response.statusText}`);
      }

      this.isConnected = true;
      console.log('Connected to Upstox');
    } catch (error) {
      console.error('Upstox connection error:', error);
      throw error;
    }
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

    try {
      const response = await fetch(`${this.baseUrl}/user/profile`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch profile');
      const data = await response.json();
      const profile = data.data;

      return {
        userId: profile.email,
        name: profile.name,
        email: profile.email,
        balance: profile.equity?.available || 0,
        holdings: await this.getHoldings(),
        positions: await this.getPositions(),
      };
    } catch (error) {
      console.error('Upstox getProfile error:', error);
      throw error;
    }
  }

  async getFunds(): Promise<{ balance: number; free: number; used: number }> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/user/get-funds-and-margin`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch funds');
      const data = await response.json();

      const equity = data.data.equity;
      return {
        balance: equity.available,
        free: equity.available,
        used: equity.used,
      };
    } catch (error) {
      console.error('Upstox getFunds error:', error);
      throw error;
    }
  }

  async getHoldings(): Promise<BrokerHolding[]> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/portfolio/long-term-holdings`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch holdings');
      const data = await response.json();

      return data.data.map((holding: any) => ({
        symbol: holding.isin,
        quantity: holding.quantity_held,
        averagePrice: holding.average_price,
        currentPrice: holding.last_price,
        value: holding.quantity_held * holding.last_price,
      }));
    } catch (error) {
      console.error('Upstox getHoldings error:', error);
      throw error;
    }
  }

  async getPositions(): Promise<BrokerPosition[]> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/portfolio/short-term-positions`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch positions');
      const data = await response.json();

      return data.data.map((position: any) => ({
        symbol: position.isin,
        quantity: position.quantity_held,
        averagePrice: position.average_price,
        currentPrice: position.last_price,
        pnl: position.pnl,
        pnlPercentage: position.pnl_percentage || 0,
      }));
    } catch (error) {
      console.error('Upstox getPositions error:', error);
      throw error;
    }
  }

  async placeOrder(request: PlaceOrderRequest): Promise<BrokerOrder> {
    this.ensureConnected();

    try {
      const body = JSON.stringify({
        quantity: request.quantity,
        price: request.price || 0,
        product: 'MIS',
        order_side: request.side === 'BUY' ? 'BUY' : 'SELL',
        order_type: request.orderType || 'LIMIT',
        validity: 'DAY',
      });

      const response = await fetch(
        `${this.baseUrl}/order/place?instrument_token=${request.symbol}`,
        {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body,
        }
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Failed to place order: ${error}`);
      }

      const data = await response.json();
      const orderId = data.data.order_id;

      return {
        orderId,
        symbol: request.symbol,
        side: request.side,
        quantity: request.quantity,
        price: request.price,
        status: 'EXECUTED',
        filledQuantity: request.quantity,
        executedPrice: request.price,
      };
    } catch (error) {
      console.error('Upstox placeOrder error:', error);
      throw error;
    }
  }

  async modifyOrder(orderId: string, request: PlaceOrderRequest): Promise<BrokerOrder> {
    this.ensureConnected();

    try {
      const body = JSON.stringify({
        quantity: request.quantity,
        price: request.price || 0,
        order_type: request.orderType || 'LIMIT',
        validity: 'DAY',
      });

      const response = await fetch(`${this.baseUrl}/order/modify/${orderId}`, {
        method: 'PUT',
        headers: this.getAuthHeaders(),
        body,
      });

      if (!response.ok) {
        throw new Error('Failed to modify order');
      }

      return {
        orderId,
        symbol: request.symbol,
        side: request.side,
        quantity: request.quantity,
        price: request.price,
        status: 'EXECUTED',
        filledQuantity: request.quantity,
        executedPrice: request.price,
      };
    } catch (error) {
      console.error('Upstox modifyOrder error:', error);
      throw error;
    }
  }

  async cancelOrder(orderId: string): Promise<void> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/order/cancel/${orderId}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error('Failed to cancel order');
      }
    } catch (error) {
      console.error('Upstox cancelOrder error:', error);
      throw error;
    }
  }

  async getOrders(): Promise<BrokerOrder[]> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/order/retrieve-all`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch orders');
      const data = await response.json();

      return data.data.map((order: any) => ({
        orderId: order.order_id,
        symbol: order.isin,
        side: order.order_side === 'BUY' ? 'BUY' : 'SELL',
        quantity: order.quantity,
        price: order.price,
        status: this.mapOrderStatus(order.status),
        filledQuantity: order.filled_quantity || 0,
        executedPrice: order.average_price,
      }));
    } catch (error) {
      console.error('Upstox getOrders error:', error);
      throw error;
    }
  }

  private getAuthHeaders() {
    return {
      'Accept': 'application/json',
      'Authorization': `Bearer ${this.credentials.accessToken}`,
      'Content-Type': 'application/json',
    };
  }

  private mapOrderStatus(status: string): string {
    const statusMap: Record<string, string> = {
      PENDING: 'PENDING',
      OPEN: 'EXECUTED',
      COMPLETE: 'EXECUTED',
      REJECTED: 'REJECTED',
      CANCELLED: 'CANCELLED',
    };
    return statusMap[status] || 'PENDING';
  }

  private ensureConnected(): void {
    if (!this.isConnected) {
      throw new Error('Broker adapter is not connected');
    }
  }
}
