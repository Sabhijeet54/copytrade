// services/brokers/dhan-adapter.ts
import {
  IBrokerAdapter,
  BrokerCredentials,
  BrokerProfile,
  BrokerHolding,
  BrokerPosition,
  BrokerOrder,
  PlaceOrderRequest,
} from './types';

interface DhanCredentials extends BrokerCredentials {
  apiKey: string;
  accessToken: string;
}

/**
 * Dhan API Adapter
 * Documentation: https://dhan.co/api-docs/
 */
export class DhanAdapter implements IBrokerAdapter {
  private credentials: DhanCredentials;
  private baseUrl = 'https://api.dhan.co/v2';
  private isConnected = false;

  constructor(credentials: BrokerCredentials) {
    this.credentials = credentials as DhanCredentials;
  }

  async connect(): Promise<void> {
    try {
      // Test connection by fetching user data
      const response = await fetch(`${this.baseUrl}/user`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Dhan connection failed: ${response.statusText}`);
      }

      this.isConnected = true;
      console.log('Connected to Dhan');
    } catch (error) {
      console.error('Dhan connection error:', error);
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
      const response = await fetch(`${this.baseUrl}/user`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch profile');
      const data = await response.json();
      const user = data.data;

      return {
        userId: user.client_id,
        name: user.name,
        email: user.email,
        balance: user.balance || 0,
        holdings: await this.getHoldings(),
        positions: await this.getPositions(),
      };
    } catch (error) {
      console.error('Dhan getProfile error:', error);
      throw error;
    }
  }

  async getFunds(): Promise<{ balance: number; free: number; used: number }> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/user`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch funds');
      const data = await response.json();
      const user = data.data;

      return {
        balance: user.balance || 0,
        free: user.free_cash || 0,
        used: (user.balance || 0) - (user.free_cash || 0),
      };
    } catch (error) {
      console.error('Dhan getFunds error:', error);
      throw error;
    }
  }

  async getHoldings(): Promise<BrokerHolding[]> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/portfolio/holdings`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch holdings');
      const data = await response.json();

      return data.data.map((holding: any) => ({
        symbol: holding.isin,
        quantity: holding.quantity,
        averagePrice: holding.avg_price,
        currentPrice: holding.current_price,
        value: holding.quantity * holding.current_price,
      }));
    } catch (error) {
      console.error('Dhan getHoldings error:', error);
      throw error;
    }
  }

  async getPositions(): Promise<BrokerPosition[]> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/portfolio/positions`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch positions');
      const data = await response.json();

      return data.data.map((position: any) => ({
        symbol: position.isin,
        quantity: position.quantity,
        averagePrice: position.avg_price,
        currentPrice: position.current_price,
        pnl: position.pnl,
        pnlPercentage: position.pnl_percentage || 0,
      }));
    } catch (error) {
      console.error('Dhan getPositions error:', error);
      throw error;
    }
  }

  async placeOrder(request: PlaceOrderRequest): Promise<BrokerOrder> {
    this.ensureConnected();

    try {
      const body = JSON.stringify({
        isin: request.symbol,
        transaction_type: request.side === 'BUY' ? 'BUY' : 'SELL',
        order_type: request.orderType || 'LIMIT',
        quantity: request.quantity,
        price: request.price || 0,
        product_type: 'MIS',
        validity: 'DAY',
      });

      const response = await fetch(`${this.baseUrl}/orders`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body,
      });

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
      console.error('Dhan placeOrder error:', error);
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
      });

      const response = await fetch(`${this.baseUrl}/orders/${orderId}`, {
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
      console.error('Dhan modifyOrder error:', error);
      throw error;
    }
  }

  async cancelOrder(orderId: string): Promise<void> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/orders/${orderId}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error('Failed to cancel order');
      }
    } catch (error) {
      console.error('Dhan cancelOrder error:', error);
      throw error;
    }
  }

  async getOrders(): Promise<BrokerOrder[]> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/orders`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch orders');
      const data = await response.json();

      return data.data.map((order: any) => ({
        orderId: order.order_id,
        symbol: order.isin,
        side: order.transaction_type === 'BUY' ? 'BUY' : 'SELL',
        quantity: order.quantity,
        price: order.price,
        status: this.mapOrderStatus(order.status),
        filledQuantity: order.filled_quantity || 0,
        executedPrice: order.average_price,
      }));
    } catch (error) {
      console.error('Dhan getOrders error:', error);
      throw error;
    }
  }

  private getAuthHeaders() {
    return {
      'Authorization': `Bearer ${this.credentials.accessToken}`,
      'Content-Type': 'application/json',
      'X-API-Key': this.credentials.apiKey,
    };
  }

  private mapOrderStatus(status: string): string {
    const statusMap: Record<string, string> = {
      PENDING: 'PENDING',
      OPEN: 'EXECUTED',
      EXECUTED: 'EXECUTED',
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
