/**
 * Server-side Authentication Utilities
 *
 * Provides server-side session access for Server Components and API routes.
 * Implements getServerSession wrapper with graceful null handling.
 *
 * Requirements: 8.2, 8.4
 */

import { getServerSession as nextAuthGetServerSession } from 'next-auth';
import type { Session } from 'next-auth';
import { authOptions } from './auth-config';

/**
 * User data from the authenticated session
 */
export interface ServerAuthUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: 'admin' | 'staff' | 'client';
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  image?: string | null;
}

/**
 * Tenant context from the authenticated session
 */
export interface ServerTenantContext {
  id: string;
  slug: string;
  name: string;
}

/**
 * Server session result with typed user and tenant data
 */
export interface ServerSessionResult {
  /** The authenticated user, or null if not authenticated */
  user: ServerAuthUser | null;
  /** The tenant context, or null if not authenticated */
  tenant: ServerTenantContext | null;
  /** Whether the user is authenticated */
  isAuthenticated: boolean;
  /** The raw NextAuth session */
  session: Session | null;
}

/**
 * Get the current session on the server side
 *
 * This is a wrapper around NextAuth's getServerSession that provides
 * typed user and tenant data with graceful null handling.
 *
 * @returns The server session result with user and tenant data
 *
 * @example
 * ```tsx
 * // In a Server Component
 * import { getServerAuth } from '@/lib/server-auth';
 *
 * export default async function DashboardPage() {
 *   const { user, tenant, isAuthenticated } = await getServerAuth();
 *
 *   if (!isAuthenticated) {
 *     redirect('/login');
 *   }
 *
 *   return <div>Welcome, {user?.firstName}!</div>;
 * }
 * ```
 *
 * @example
 * ```ts
 * // In an API route
 * import { getServerAuth } from '@/lib/server-auth';
 *
 * export async function GET() {
 *   const { user, isAuthenticated } = await getServerAuth();
 *
 *   if (!isAuthenticated) {
 *     return new Response('Unauthorized', { status: 401 });
 *   }
 *
 *   return Response.json({ userId: user?.id });
 * }
 * ```
 */
export async function getServerAuth(): Promise<ServerSessionResult> {
  try {
    const session = await nextAuthGetServerSession(authOptions);

    // Handle null session gracefully (Requirements 8.4)
    if (!session?.user) {
      return {
        user: null,
        tenant: null,
        isAuthenticated: false,
        session: null,
      };
    }

    const { user } = session;

    // Runtime validation: ensure all required custom properties exist
    // These properties are added via NextAuth module augmentation in types/next-auth.d.ts
    if (
      !user.id ||
      !user.email ||
      !user.role ||
      !user.tenantId ||
      !user.tenantSlug ||
      !user.tenantName
    ) {
      console.error('Invalid session: missing required user properties', {
        hasId: !!user.id,
        hasEmail: !!user.email,
        hasRole: !!user.role,
        hasTenantId: !!user.tenantId,
        hasTenantSlug: !!user.tenantSlug,
        hasTenantName: !!user.tenantName,
      });
      return {
        user: null,
        tenant: null,
        isAuthenticated: false,
        session: null,
      };
    }

    // Extract typed user data
    const authUser: ServerAuthUser = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      tenantId: user.tenantId,
      tenantSlug: user.tenantSlug,
      tenantName: user.tenantName,
      image: user.image,
    };

    // Extract tenant context
    const tenant: ServerTenantContext = {
      id: user.tenantId,
      slug: user.tenantSlug,
      name: user.tenantName,
    };

    return {
      user: authUser,
      tenant,
      isAuthenticated: true,
      session,
    };
  } catch (error) {
    // Log error but don't throw - return null session gracefully
    console.error('Error getting server session:', error);
    return {
      user: null,
      tenant: null,
      isAuthenticated: false,
      session: null,
    };
  }
}

/**
 * Get the raw NextAuth session on the server side
 *
 * Use this when you need direct access to the NextAuth session object.
 * For most cases, prefer getServerAuth() which provides typed data.
 *
 * @returns The NextAuth session or null
 */
export async function getServerSession(): Promise<Session | null> {
  try {
    return await nextAuthGetServerSession(authOptions);
  } catch (error) {
    console.error('Error getting server session:', error);
    return null;
  }
}

/**
 * Check if the current request is authenticated on the server
 *
 * @returns true if authenticated, false otherwise
 */
export async function isAuthenticated(): Promise<boolean> {
  const session = await getServerSession();
  return !!session?.user;
}

/**
 * Get the current user's ID on the server
 *
 * @returns The user ID or null if not authenticated
 */
export async function getCurrentUserId(): Promise<string | null> {
  const session = await getServerSession();
  return session?.user?.id ?? null;
}

/**
 * Get the current tenant ID on the server
 *
 * @returns The tenant ID or null if not authenticated
 */
export async function getCurrentTenantId(): Promise<string | null> {
  const session = await getServerSession();
  return session?.user?.tenantId ?? null;
}

/**
 * Require authentication on the server
 *
 * Throws an error if not authenticated. Use this in API routes
 * where you want to enforce authentication.
 *
 * @returns The authenticated session
 * @throws Error if not authenticated
 */
export async function requireServerAuth(): Promise<ServerSessionResult & { user: ServerAuthUser; tenant: ServerTenantContext }> {
  const result = await getServerAuth();

  if (!result.isAuthenticated || !result.user || !result.tenant) {
    throw new Error('Authentication required');
  }

  return result as ServerSessionResult & { user: ServerAuthUser; tenant: ServerTenantContext };
}
