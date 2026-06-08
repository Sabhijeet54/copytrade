import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/utils/token';
import { z } from 'zod';

const updateSignalSchema = z.object({
  symbol: z.string().min(1).max(10).optional(),
  side: z.enum(['BUY', 'SELL']).optional(),
  quantity: z.number().min(1).optional(),
  limitPrice: z.number().nullable().optional(),
  stopLoss: z.number().nullable().optional(),
  target: z.number().nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  status: z.enum(['ACTIVE', 'CLOSED', 'CANCELLED']).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = await verifyToken(token);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const trader = await prisma.trader.findUnique({ where: { userId } });
    if (!trader) {
      return NextResponse.json({ error: 'Not a trader' }, { status: 403 });
    }

    const signal = await prisma.tradeSignal.findUnique({ where: { id } });
    if (!signal) {
      return NextResponse.json({ error: 'Signal not found' }, { status: 404 });
    }

    if (signal.traderId !== trader.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const validation = updateSignalSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const updatedSignal = await prisma.tradeSignal.update({
      where: { id },
      data: {
        ...validation.data,
        symbol: validation.data.symbol?.toUpperCase(),
        closedAt:
          validation.data.status === 'CLOSED' || validation.data.status === 'CANCELLED'
            ? new Date()
            : undefined,
      },
    });

    return NextResponse.json({ signal: updatedSignal }, { status: 200 });
  } catch (error) {
    console.error('Update signal error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = await verifyToken(token);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const trader = await prisma.trader.findUnique({ where: { userId } });
    if (!trader) {
      return NextResponse.json({ error: 'Not a trader' }, { status: 403 });
    }

    const signal = await prisma.tradeSignal.findUnique({ where: { id } });
    if (!signal) {
      return NextResponse.json({ error: 'Signal not found' }, { status: 404 });
    }

    if (signal.traderId !== trader.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await prisma.tradeSignal.delete({ where: { id } });

    return NextResponse.json({ message: 'Signal deleted successfully' }, { status: 200 });
  } catch (error) {
    console.error('Delete signal error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
