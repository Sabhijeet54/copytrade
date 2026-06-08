// services/brokers/zerodha-adapter.ts
import {
  IBrokerAdapter,
  BrokerCredentials,
  BrokerProfile,
  BrokerHolding,
  BrokerPosition,
  BrokerOrder,
  PlaceOrderRequest,
} from './types';

interface ZerodhaCredentials extends BrokerCredentials {
  apiKey: string;
  accessToken: string;
}

/**
 * Zerodha Kite Connect API Adapter
 * Documentation: https://kite.trade/
 */
export class ZerodhaAdapter implements IBrokerAdapter {
  private credentials: ZerodhaCredentials;
  private baseUrl = 'https://api.kite.trade';
  private isConnected = false;

  constructor(credentials: BrokerCredentials) {
    this.credentials = credentials as ZerodhaCredentials;
  }

  async connect(): Promise<void> {
    try {
      // Validate that accessToken is available
      if (!this.credentials.accessToken) {
        throw new Error('Access token required for Zerodha connection');
      }

      // Test connection by fetching user profile
      const response = await fetch(`${this.baseUrl}/user/profile`, {
        method: 'GET',
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Zerodha connection failed: ${response.statusText}`);
      }

      this.isConnected = true;
      console.log('Connected to Zerodha');
    } catch (error) {
      console.error('Zerodha connection error:', error);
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

      return {
        userId: data.data.user_id,
        name: data.data.name,
        email: data.data.email,
        balance: data.data.equity?.available || 0,
        holdings: await this.getHoldings(),
        positions: await this.getPositions(),
      };
    } catch (error) {
      console.error('Zerodha getProfile error:', error);
      throw error;
    }
  }

  async getFunds(): Promise<{ balance: number; free: number; used: number }> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/user/margins`, {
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
      console.error('Zerodha getFunds error:', error);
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
        symbol: holding.tradingsymbol,
        quantity: holding.quantity,
        averagePrice: holding.average_price,
        currentPrice: holding.last_price,
        value: holding.quantity * holding.last_price,
      }));
    } catch (error) {
      console.error('Zerodha getHoldings error:', error);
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

      return data.data.net.map((position: any) => ({
        symbol: position.tradingsymbol,
        quantity: position.quantity,
        averagePrice: position.average_price,
        currentPrice: position.last_price,
        pnl: position.pnl,
        pnlPercentage: position.pnl_percentage || 0,
      }));
    } catch (error) {
      console.error('Zerodha getPos error:', error);
      throw error;
    }
  }

  async placeOrder(request: PlaceOrderRequest): Promise<BrokerOrder> {
    this.ensureConnected();

    try {
      const body = new URLSearchParams({
        tradingsymbol: request.symbol,
        exchange: 'NSE',
        transaction_type: request.side.toUpperCase(),
        order_type: request.orderType || 'REGULAR',
        quantity: request.quantity.toString(),
        price: (request.price || 0).toString(),
        validity: 'DAY',
        product: 'MIS',
      });

      const response = await fetch(`${this.baseUrl}/orders/regular`, {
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

      // Fetch order details
      const orderResponse = await fetch(`${this.baseUrl}/orders/${orderId}`, {
        headers: this.getAuthHeaders(),
      });

      const orderData = await orderResponse.json();
      const order = orderData.data;

      return {
        orderId: order.order_id,
        symbol: order.tradingsymbol,
        side: order.transaction_type === 'BUY' ? 'BUY' : 'SELL',
        quantity: order.quantity,
        price: order.price,
        status: this.mapOrderStatus(order.status),
        filledQuantity: order.filled_quantity || 0,
        executedPrice: order.average_price,
      };
    } catch (error) {
      console.error('Zerodha placeOrder error:', error);
      throw error;
    }
  }

  async modifyOrder(orderId: string, request: PlaceOrderRequest): Promise<BrokerOrder> {
    this.ensureConnected();

    try {
      const body = new URLSearchParams({
        order_id: orderId,
        quantity: request.quantity.toString(),
        price: (request.price || 0).toString(),
      });

      const response = await fetch(`${this.baseUrl}/orders/${orderId}`, {
        method: 'PUT',
        headers: this.getAuthHeaders(),
        body,
      });

      if (!response.ok) {
        throw new Error('Failed to modify order');
      }

      const data = await response.json();
      const updatedOrder = data.data;

      return {
        orderId: updatedOrder.order_id,
        symbol: updatedOrder.tradingsymbol,
        side: updatedOrder.transaction_type === 'BUY' ? 'BUY' : 'SELL',
        quantity: updatedOrder.quantity,
        price: updatedOrder.price,
        status: this.mapOrderStatus(updatedOrder.status),
        filledQuantity: updatedOrder.filled_quantity || 0,
        executedPrice: updatedOrder.average_price,
      };
    } catch (error) {
      console.error('Zerodha modifyOrder error:', error);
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
      console.error('Zerodha cancelOrder error:', error);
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
        symbol: order.tradingsymbol,
        side: order.transaction_type === 'BUY' ? 'BUY' : 'SELL',
        quantity: order.quantity,
        price: order.price,
        status: this.mapOrderStatus(order.status),
        filledQuantity: order.filled_quantity || 0,
        executedPrice: order.average_price,
      }));
    } catch (error) {
      console.error('Zerodha getOrders error:', error);
      throw error;
    }
  }

  private getAuthHeaders() {
    return {
      'X-Kite-Version': '3',
      'Authorization': `token ${this.credentials.apiKey}:${this.credentials.accessToken}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    };
  }

  private mapOrderStatus(status: string): BrokerOrder['status'] {
    const statusMap: Record<string, BrokerOrder['status']> = {
      PENDING: 'PENDING',
      OPEN: 'EXECUTED',
      COMPLETE: 'EXECUTED',
      CANCELLED: 'CANCELLED',
      REJECTED: 'REJECTED',
      FAILED: 'REJECTED',
    };
    return statusMap[status] || 'PENDING';
  }

  private ensureConnected(): void {
    if (!this.isConnected) {
      throw new Error('Broker adapter is not connected');
    }
  }
}
