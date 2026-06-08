import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

export async function POST(req: NextRequest) {
  try {
    const { apiKey, apiSecret } = await req.json();

    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { success: false, error: 'apiKey and apiSecret are required' },
        { status: 400 }
      );
    }
    console.log('Received Master Config:',Object.keys(prisma));

    await prisma.masterConfig.upsert({
      where: { brokerName: 'ZERODHA' },
      update: { apiKey, apiSecret, updatedAt: new Date() },
      create: { brokerName: 'ZERODHA', apiKey, apiSecret },
    });

    return NextResponse.json({
      success: true,
      message: 'Credentials upserted in PostgreSQL successfully',
    });
  } catch (error) {
    console.error('Master config upsert error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to save master config' },
      { status: 500 }
    );
  }
}
