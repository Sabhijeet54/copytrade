import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const secret = new TextEncoder().encode(
  process.env.NEXTAUTH_SECRET || 'dev-secret-change-in-production'
);

export async function proxy(request: NextRequest) {
  const token = request.cookies.get('auth_token')?.value;
  const { pathname } = request.nextUrl;

  const publicRoutes = ['/', '/auth/login', '/auth/signup'];
  const isPublicRoute = publicRoutes.includes(pathname);
  const isProtected = pathname.startsWith('/dashboard');

  if (isProtected && !isPublicRoute && !token) {
    console.warn('[AUTH] session missing', { pathname, reason: 'no_auth_cookie' });
    return NextResponse.redirect(new URL('/auth/login', request.url));
  }

  if (!pathname.startsWith('/dashboard') || !token) {
    if (token && !pathname.startsWith('/dashboard')) {
      console.info('[AUTH] session found', { pathname, reason: 'public_or_non_dashboard' });
    }
    return NextResponse.next();
  }

  try {
    const verified = await jwtVerify(token, secret);
    const payload = verified.payload as { role?: string; userId?: string };
    const role = payload?.role;

    const roleHome: Record<string, string> = {
      CLIENT: '/dashboard/client',
      TRADER: '/dashboard/trader',
      ADMIN: '/dashboard/admin',
    };

    if (!role) {
      console.warn('[AUTH] session missing', { pathname, reason: 'token_without_role_claim' });
      return NextResponse.redirect(new URL('/auth/login', request.url));
    }

    console.info('[AUTH] session found', { pathname, role });
    console.info('[AUTH] role detected', { pathname, role });

    if (pathname.startsWith('/dashboard/client') && role !== 'CLIENT') {
      console.warn('[AUTH] redirect reason', {
        pathname,
        role,
        reason: 'role_mismatch_client_route',
        redirectTo: roleHome[role] || '/auth/login',
      });
      return NextResponse.redirect(new URL(roleHome[role] || '/auth/login', request.url));
    }

    if (pathname.startsWith('/dashboard/trader') && role !== 'TRADER') {
      console.warn('[AUTH] redirect reason', {
        pathname,
        role,
        reason: 'role_mismatch_trader_route',
        redirectTo: roleHome[role] || '/auth/login',
      });
      return NextResponse.redirect(new URL(roleHome[role] || '/auth/login', request.url));
    }

    if (pathname.startsWith('/dashboard/admin') && role !== 'ADMIN') {
      console.warn('[AUTH] redirect reason', {
        pathname,
        role,
        reason: 'role_mismatch_admin_route',
        redirectTo: roleHome[role] || '/auth/login',
      });
      return NextResponse.redirect(new URL(roleHome[role] || '/auth/login', request.url));
    }
  } catch (error) {
    console.warn('[AUTH] redirect reason', {
      pathname,
      reason: 'token_verification_failed',
      error: error instanceof Error ? error.message : 'unknown',
    });
    return NextResponse.redirect(new URL('/auth/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*'],
};
