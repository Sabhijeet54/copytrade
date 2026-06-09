import { NextRequest, NextResponse } from 'next/server';
import { pollTraderOrders, pollAllTraders } from '@/services/trading/trader-order-poller';

/**
 * Trigger order polling for a specific trader or all traders
 * Called via webhook or cron job
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { traderId } = body;

    console.log('[POLL_ENDPOINT] Received poll request', { traderId });

    if (traderId) {
      // Poll specific trader
      const result = await pollTraderOrders(traderId);
      return NextResponse.json(result);
    } else {
      // Poll all traders
      await pollAllTraders();
      return NextResponse.json({ message: 'Polling all traders completed' });
    }
  } catch (error) {
    console.error('[POLL_ENDPOINT] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Polling failed' },
      { status: 500 }
    );
  }
}

/**
 * Also support GET for webhook compatibility
 */
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const traderId = url.searchParams.get('traderId');

    console.log('[POLL_ENDPOINT_GET] Received poll request', { traderId });

    if (traderId) {
      // Poll specific trader
      const result = await pollTraderOrders(traderId);
      return NextResponse.json(result);
    } else {
      // Poll all traders
      await pollAllTraders();
      return NextResponse.json({ message: 'Polling all traders completed' });
    }
  } catch (error) {
    console.error('[POLL_ENDPOINT_GET] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Polling failed' },
      { status: 500 }
    );
  }
}
