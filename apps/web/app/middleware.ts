/**
 * Next.js Middleware for Authentication
 *
 * Implements route protection for App Router pages.
 * Redirects unauthenticated users to login page.
 *
 * Implements Requirement 7.1: Protected page redirect
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

/**
 * Public paths that don't require authentication
 */
const PUBLIC_PATHS = [
  '/',
  '/login',
  '/signup',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/error',
  '/booking',
  '/api/auth',
  '/api/v1',
  '/_next',
  '/static',
  '/favicon.ico',
];

/**
 * Check if a path is public (doesn't require authentication)
 */
function isPublicPath(pathname: string): boolean {
  // Exact match for root
  if (pathname === '/') {
    return true;
  }

  // Check if path starts with any public path prefix
  return PUBLIC_PATHS.some((publicPath) => {
    if (publicPath === '/') {
      return false; // Already handled above
    }
    return pathname === publicPath || pathname.startsWith(`${publicPath}/`);
  });
}

/**
 * Check if path is a tenant-specific route (e.g., /acme/dashboard)
 */
function isTenantRoute(pathname: string): boolean {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length < 2) {
    return false;
  }

  // Check if second segment is a known tenant route
  const tenantRoutes = ['dashboard', 'settings', 'bookings', 'calendar'];
  return tenantRoutes.includes(segments[1]);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public paths
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Get JWT token from NextAuth
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  // Redirect unauthenticated users to login (Requirement 7.1)
  if (!token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // For tenant routes, verify user belongs to the tenant
  if (isTenantRoute(pathname)) {
    const segments = pathname.split('/').filter(Boolean);
    const urlTenantSlug = segments[0];

    // Validate URL tenant slug is non-empty and matches allowed pattern
    if (!urlTenantSlug || typeof urlTenantSlug !== 'string' || urlTenantSlug.trim() === '') {
      // Invalid tenant slug in URL - redirect to login
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('error', 'invalid_tenant');
      return NextResponse.redirect(loginUrl);
    }

    // Validate tenant slug format (alphanumeric, hyphens, underscores only)
    const validSlugPattern = /^[a-z0-9_-]+$/i;
    if (!validSlugPattern.test(urlTenantSlug)) {
      // Invalid tenant slug format - redirect to login
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('error', 'invalid_tenant');
      return NextResponse.redirect(loginUrl);
    }

    // Validate user has a valid tenant slug in their token
    if (
      !token.tenantSlug ||
      typeof token.tenantSlug !== 'string' ||
      token.tenantSlug.trim() === '' ||
      !validSlugPattern.test(token.tenantSlug)
    ) {
      // User token missing valid tenant - treat as unauthorized
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('error', 'missing_tenant');
      loginUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Perform strict equality comparison between validated slugs
    if (token.tenantSlug !== urlTenantSlug) {
      // User belongs to different tenant - redirect to their correct tenant dashboard
      const correctUrl = new URL(`/${encodeURIComponent(token.tenantSlug)}/dashboard`, request.url);
      return NextResponse.redirect(correctUrl);
    }
  }

  return NextResponse.next();
}

/**
 * Configure which paths the middleware runs on
 */
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
