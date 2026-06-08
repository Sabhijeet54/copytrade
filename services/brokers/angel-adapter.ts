// services/brokers/angel-adapter.ts
import {
  IBrokerAdapter,
  BrokerCredentials,
  BrokerProfile,
  BrokerHolding,
  BrokerPosition,
  BrokerOrder,
  PlaceOrderRequest,
} from './types';

interface AngelCredentials extends BrokerCredentials {
  apiKey: string;
  clientCode?: string;
  password?: string;
  accessToken?: string;
}

/**
 * Angel One SmartAPI Adapter
 * Documentation: https://smartapi.angelbroking.com/
 */
export class AngelAdapter implements IBrokerAdapter {
  private credentials: AngelCredentials;
  private baseUrl = 'https://api.smartapi.angelbroking.com';
  private isConnected = false;
  private authToken: string = '';
  private feedToken: string = '';

  constructor(credentials: BrokerCredentials) {
    this.credentials = credentials as AngelCredentials;
  }

  async connect(): Promise<void> {
    try {
      if (this.credentials.accessToken) {
        this.authToken = this.credentials.accessToken;

        const profileResponse = await fetch(`${this.baseUrl}/secure/angelbroking/user/profile`, {
          headers: this.getAuthHeaders(),
        });

        if (!profileResponse.ok) {
          throw new Error(`Angel connection failed: ${profileResponse.statusText}`);
        }

        this.isConnected = true;
        console.log('Connected to Angel Broking with access token');
        return;
      }

      if (!this.credentials.clientCode || !this.credentials.password) {
        throw new Error('Angel credentials are incomplete');
      }

      // Login to get auth token
      const body = JSON.stringify({
        clientcode: this.credentials.clientCode,
        password: this.credentials.password,
        totp: process.env.ANGEL_ONE_TOTP || '',
      });

      const response = await fetch(`${this.baseUrl}/secure/clientlogin`, {
        method: 'POST',
        headers: this.getDefaultHeaders(),
        body,
      });

      if (!response.ok) {
        throw new Error(`Angel connection failed: ${response.statusText}`);
      }

      const data = await response.json();
      if (!data.data || !data.data.jwtToken) {
        throw new Error('Failed to obtain auth token');
      }

      this.authToken = data.data.jwtToken;
      this.feedToken = data.data.feedToken;
      this.isConnected = true;

      console.log('Connected to Angel Broking');
    } catch (error) {
      console.error('Angel connection error:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    this.isConnected = false;
    this.authToken = '';
    this.feedToken = '';
  }

  async refreshToken(): Promise<string | null> {
    if (!this.credentials.refreshToken) return null;
    return this.authToken || null;
  }

  async getProfile(): Promise<BrokerProfile> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/secure/angelbroking/user/profile`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch profile');
      const data = await response.json();
      const profile = data.data;

      return {
        userId: profile.clientcode,
        name: profile.name,
        email: profile.email,
        balance: profile.equityamount || 0,
        holdings: await this.getHoldings(),
        positions: await this.getPositions(),
      };
    } catch (error) {
      console.error('Angel getProfile error:', error);
      throw error;
    }
  }

  async getFunds(): Promise<{ balance: number; free: number; used: number }> {
    this.ensureConnected();

    try {
      const response = await fetch(`${this.baseUrl}/secure/angelbroking/user/profile`, {
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to fetch funds');
      const data = await response.json();
      const profile = data.data;

      return {
        balance: profile.equityamount || 0,
        free: profile.equityamount || 0,
        used: 0,
      };
    } catch (error) {
      console.error('Angel getFunds error:', error);
      throw error;
    }
  }

  async getHoldings(): Promise<BrokerHolding[]> {
    this.ensureConnected();

    try {
      const response = await fetch(
        `${this.baseUrl}/secure/angelbroking/portfolio/getholding`,
        {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({}),
        }
      );

      if (!response.ok) throw new Error('Failed to fetch holdings');
      const data = await response.json();

      return data.data.map((holding: any) => ({
        symbol: holding.tradingsymbol,
        quantity: holding.holdingQty,
        averagePrice: holding.avgPrice,
        currentPrice: holding.ltp,
        value: holding.holdingQty * holding.ltp,
      }));
    } catch (error) {
      console.error('Angel getHoldings error:', error);
      throw error;
    }
  }

  async getPositions(): Promise<BrokerPosition[]> {
    this.ensureConnected();

    try {
      const response = await fetch(
        `${this.baseUrl}/secure/angelbroking/market/orderbook`,
        {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({}),
        }
      );

      if (!response.ok) throw new Error('Failed to fetch positions');
      const data = await response.json();

      // Filter only filled orders
      return data.data
        .filter((order: any) => order.status === 'COMPLETE')
        .map((order: any) => ({
          symbol: order.tradingsymbol,
          quantity: order.fillqty,
          averagePrice: order.avgprice,
          currentPrice: order.ltp || order.avgprice,
          pnl: (order.ltp - order.avgprice) * order.fillqty,
          pnlPercentage:
            ((order.ltp - order.avgprice) / order.avgprice) * 100,
        }));
    } catch (error) {
      console.error('Angel getPositions error:', error);
      throw error;
    }
  }

  async placeOrder(request: PlaceOrderRequest): Promise<BrokerOrder> {
    this.ensureConnected();

    try {
      const body = JSON.stringify({
        mode: 'FULL',
        exchangeTokens: request.symbol,
        transactionType: request.side === 'BUY' ? 'BUY' : 'SELL',
        orderType: request.orderType || 'LIMIT',
        qty: request.quantity,
        price: request.price,
        productType: 'MIS',
        validity: 'DAY',
      });

      const response = await fetch(
        `${this.baseUrl}/secure/angelbroking/order/placeorder`,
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
      const orderId = data.data.orderid;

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
      console.error('Angel placeOrder error:', error);
      throw error;
    }
  }

  async modifyOrder(orderId: string, request: PlaceOrderRequest): Promise<BrokerOrder> {
    this.ensureConnected();

    try {
      const body = JSON.stringify({
        orderid: orderId,
        ordertype: request.orderType || 'LIMIT',
        quantity: request.quantity,
        price: request.price,
        validity: 'DAY',
      });

      const response = await fetch(
        `${this.baseUrl}/secure/angelbroking/order/modifyorder`,
        {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body,
        }
      );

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
      console.error('Angel modifyOrder error:', error);
      throw error;
    }
  }

  async cancelOrder(orderId: string): Promise<void> {
    this.ensureConnected();

    try {
      const body = JSON.stringify({
        orderid: orderId,
      });

      const response = await fetch(
        `${this.baseUrl}/secure/angelbroking/order/cancelorder`,
        {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body,
        }
      );

      if (!response.ok) {
        throw new Error('Failed to cancel order');
      }
    } catch (error) {
      console.error('Angel cancelOrder error:', error);
      throw error;
    }
  }

  async getOrders(): Promise<BrokerOrder[]> {
    this.ensureConnected();

    try {
      const response = await fetch(
        `${this.baseUrl}/secure/angelbroking/market/orderbook`,
        {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({}),
        }
      );

      if (!response.ok) throw new Error('Failed to fetch orders');
      const data = await response.json();

      return data.data.map((order: any) => ({
        orderId: order.orderid,
        symbol: order.tradingsymbol,
        side: order.transactiontype === 'BUY' ? 'BUY' : 'SELL',
        quantity: order.qty,
        price: order.price,
        status: this.mapOrderStatus(order.status),
        filledQuantity: order.fillqty || 0,
        executedPrice: order.avgprice,
      }));
    } catch (error) {
      console.error('Angel getOrders error:', error);
      throw error;
    }
  }

  private getDefaultHeaders() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.credentials.apiKey}`,
    };
  }

  private getAuthHeaders() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.authToken}`,
      'X-UserType': 'USER',
      'X-SourceID': 'WEB',
      'X-ClientLocalIP': '127.0.0.1',
      'X-ClientPublicIP': '127.0.0.1',
      'X-MACAddress': '00:00:00:00:00:00',
    };
  }

  private mapOrderStatus(status: string): string {
    const statusMap: Record<string, string> = {
      PENDING: 'PENDING',
      OPEN: 'EXECUTED',
      COMPLETE: 'EXECUTED',
      REJECT: 'REJECTED',
      CANCEL: 'CANCELLED',
    };
    return statusMap[status] || 'PENDING';
  }

  private ensureConnected(): void {
    if (!this.isConnected) {
      throw new Error('Broker adapter is not connected');
    }
  }
}
