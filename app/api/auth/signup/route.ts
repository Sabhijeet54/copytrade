import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { signUpSchema } from '@/lib/schemas/auth';
import { hashPassword } from '@/lib/utils/password';
import { Role } from '@prisma/client';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate input
    const validation = signUpSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, email, password, role } = validation.data;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'Email already registered' },
        { status: 400 }
      );
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        name,
        password: hashedPassword,
        role: role as Role,
      },
    });

    // Create trader or client profile
    if (role === 'TRADER') {
      await prisma.trader.create({
        data: {
          userId: user.id,
        },
      });
    } else if (role === 'CLIENT') {
      const client = await prisma.client.create({
        data: {
          userId: user.id,
        },
      });

      await prisma.clientCopySettings.create({
        data: {
          clientId: client.id,
          autoCopyEnabled: false,
          capitalAllocation: 100,
          maxTradeAmount: 0,
          maxDailyLoss: 0,
        },
      });
    }

    // Return user without password
    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
        message: 'Account created successfully',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Signup error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
