import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/utils/token';

// GET /api/followers - Get followers count for trader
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

    // Get trader profile
    const trader = await prisma.trader.findUnique({
      where: { userId },
      include: {
        followers: {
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
        },
      },
    });

    if (!trader) {
      return NextResponse.json({ error: 'Not a trader' }, { status: 403 });
    }

    return NextResponse.json({ followers: trader.followers }, { status: 200 });
  } catch (error) {
    console.error('Get followers error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/followers - Follow a trader (for clients)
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
    const { traderId } = body;

    // Get client profile
    const client = await prisma.client.findUnique({
      where: { userId },
    });

    if (!client) {
      return NextResponse.json({ error: 'Not a client' }, { status: 403 });
    }

    // Check if already following
    const existingFollow = await prisma.follower.findUnique({
      where: { traderId_clientId: { traderId, clientId: client.id } },
    });

    if (existingFollow) {
      return NextResponse.json(
        { error: 'Already following this trader' },
        { status: 400 }
      );
    }

    // Create follow relationship
    const follower = await prisma.follower.create({
      data: {
        traderId,
        clientId: client.id,
      },
    });

    // Log audit
    await prisma.auditLog.create({
      data: {
        userId,
        action: 'TRADER_FOLLOWED',
        entity: 'FOLLOWER',
        entityId: follower.id,
      },
    });

    return NextResponse.json(
      { follower, message: 'Following trader successfully' },
      { status: 201 }
    );
  } catch (error) {
    console.error('Follow trader error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
