import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/utils/token';
import { z } from 'zod';

const subscriptionSchema = z.object({
  traderId: z.string().min(1),
  planType: z.enum(['BASIC', 'PRO', 'PREMIUM']),
});

// GET /api/subscriptions - Get user's subscriptions
export async function GET(request: NextRequest) {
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

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const skip = parseInt(searchParams.get('skip') || '0');
    const take = parseInt(searchParams.get('take') || '20');

    if (user?.role === 'TRADER') {
      const trader = await prisma.trader.findUnique({ where: { userId } });
      if (!trader) {
        return NextResponse.json({ error: 'Trader not found' }, { status: 404 });
      }

      const subscriptions = await prisma.subscription.findMany({
        where: {
          traderId: trader.id,
          ...(status ? { status: status as any } : {}),
        },
        include: {
          client: {
            include: {
              user: {
                select: {
                  name: true,
                  email: true,
                  avatar: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      return NextResponse.json({ subscriptions }, { status: 200 });
    }

    if (user?.role === 'ADMIN') {
      const subscriptions = await prisma.subscription.findMany({
        where: {
          ...(status ? { status: status as any } : {}),
        },
        skip,
        take,
        include: {
          client: {
            include: {
              user: {
                select: {
                  name: true,
                  email: true,
                },
              },
            },
          },
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      return NextResponse.json({ subscriptions }, { status: 200 });
    }

    const subscriptions = await prisma.subscription.findMany({
      where: {
        userId,
        ...(status ? { status: status as any } : {}),
      },
      include: {
        client: {
          include: {
            user: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const traderIds = subscriptions
      .map((sub) => sub.traderId)
      .filter((id): id is string => Boolean(id));

    const traders = traderIds.length
      ? await prisma.trader.findMany({
          where: { id: { in: traderIds } },
          include: {
            user: {
              select: {
                name: true,
                email: true,
                avatar: true,
              },
            },
          },
        })
      : [];

    const traderMap = new Map(traders.map((trader) => [trader.id, trader]));

    const enriched = subscriptions.map((subscription) => ({
      ...subscription,
      trader: subscription.traderId ? traderMap.get(subscription.traderId) : null,
    }));

    return NextResponse.json({ subscriptions: enriched }, { status: 200 });
  } catch (error) {
    console.error('Get subscriptions error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/subscriptions - Subscribe to a trader
export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const validation = subscriptionSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    // Get client
    const client = await prisma.client.findUnique({
      where: { userId },
    });

    if (!client) {
      return NextResponse.json({ error: 'Not a client' }, { status: 403 });
    }

    const existingSubscription = await prisma.subscription.findFirst({
      where: {
        userId,
        traderId: validation.data.traderId,
        status: 'ACTIVE',
      },
    });

    if (existingSubscription) {
      return NextResponse.json(
        { error: 'Already subscribed to this trader' },
        { status: 400 }
      );
    }

    const trader = await prisma.trader.findUnique({
      where: { id: validation.data.traderId },
      select: {
        id: true,
        basicPlanFee: true,
        proPlanFee: true,
        premiumPlanFee: true,
      },
    });

    if (!trader) {
      return NextResponse.json({ error: 'Trader not found' }, { status: 404 });
    }

    const monthlyFee =
      validation.data.planType === 'BASIC'
        ? trader.basicPlanFee
        : validation.data.planType === 'PRO'
        ? trader.proPlanFee
        : trader.premiumPlanFee;

    const subscription = await prisma.subscription.create({
      data: {
        userId,
        clientId: client.id,
        traderId: validation.data.traderId,
        planType: validation.data.planType,
        monthlyFee,
      },
    });

    // Log audit
    await prisma.auditLog.create({
      data: {
        userId,
        action: 'SUBSCRIPTION_CREATED',
        entity: 'SUBSCRIPTION',
        entityId: subscription.id,
      },
    });

    return NextResponse.json(
      { subscription, message: 'Subscription created successfully' },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create subscription error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
