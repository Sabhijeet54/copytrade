import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { verifyToken } from '@/lib/utils/token';

const updateSchema = z.object({
  autoCopyEnabled: z.boolean(),
  capitalAllocation: z.number().min(1).max(100),
  maxTradeAmount: z.number().min(0),
  maxDailyLoss: z.number().min(0),
});

async function resolveClientId() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) return null;
  const userId = await verifyToken(token);
  if (!userId) return null;

  const client = await prisma.client.findUnique({ where: { userId } });
  if (!client) return null;

  return { userId, clientId: client.id };
}

export async function GET() {
  try {
    const auth = await resolveClientId();
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const settings = await prisma.clientCopySettings.upsert({
      where: { clientId: auth.clientId },
      update: {},
      create: {
        clientId: auth.clientId,
      },
      select: {
        autoCopyEnabled: true,
        capitalAllocation: true,
        maxTradeAmount: true,
        maxDailyLoss: true,
        lastActivityAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ settings }, { status: 200 });
  } catch (error) {
    console.error('Get client settings error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await resolveClientId();
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = updateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const settings = await prisma.clientCopySettings.upsert({
      where: { clientId: auth.clientId },
      update: validation.data,
      create: {
        clientId: auth.clientId,
        ...validation.data,
      },
      select: {
        autoCopyEnabled: true,
        capitalAllocation: true,
        maxTradeAmount: true,
        maxDailyLoss: true,
        lastActivityAt: true,
        updatedAt: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.userId,
        action: 'CLIENT_SETTINGS_UPDATED',
        entity: 'CLIENT_COPY_SETTINGS',
        entityId: auth.clientId,
      },
    });

    return NextResponse.json({ settings, message: 'Settings updated' }, { status: 200 });
  } catch (error) {
    console.error('Update client settings error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
