'use client';

/**
 * useAuth Hook
 *
 * Wraps NextAuth useSession hook to provide typed user, tenant, and role data.
 * Implements signIn and signOut functions for authentication.
 *
 * Requirements: 8.1, 8.3
 */

import { useSession, signIn as nextAuthSignIn, signOut as nextAuthSignOut } from 'next-auth/react';
import type { Session } from 'next-auth';
import { useCallback, useMemo } from 'react';

/**
 * User data from the authenticated session
 */
export interface AuthUser {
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
export interface TenantContext {
  id: string;
  slug: string;
  name: string;
}

/**
 * Credentials for email/password sign in
 */
export interface SignInCredentials {
  email: string;
  password: string;
  tenantSlug?: string;
}

/**
 * Result of a sign in attempt
 */
export interface SignInResult {
  ok: boolean;
  error?: string;
}

/**
 * Return type for the useAuth hook
 */
export interface UseAuthReturn {
  /** The authenticated user, or null if not authenticated */
  user: AuthUser | null;
  /** Whether the session is currently loading */
  isLoading: boolean;
  /** Whether the user is authenticated */
  isAuthenticated: boolean;
  /** The tenant context, or null if not authenticated */
  tenant: TenantContext | null;
  /** Sign in with email and password */
  signIn: (credentials: SignInCredentials) => Promise<SignInResult>;
  /** Sign out the current user */
  signOut: () => Promise<void>;
  /** The raw NextAuth session */
  session: Session | null;
}

/**
 * Extract user data from session with runtime validation
 */
function extractUser(session: Session | null): AuthUser | null {
  if (!session?.user) {
    return null;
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
    return null;
  }

  return {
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
}

/**
 * Extract tenant context from session with runtime validation
 */
function extractTenant(session: Session | null): TenantContext | null {
  if (!session?.user) {
    return null;
  }

  const { user } = session;

  // Runtime validation: ensure all required tenant properties exist
  if (!user.tenantId || !user.tenantSlug || !user.tenantName) {
    console.error('Invalid session: missing required tenant properties', {
      hasTenantId: !!user.tenantId,
      hasTenantSlug: !!user.tenantSlug,
      hasTenantName: !!user.tenantName,
    });
    return null;
  }

  return {
    id: user.tenantId,
    slug: user.tenantSlug,
    name: user.tenantName,
  };
}

/**
 * useAuth hook - provides authentication state and actions
 *
 * @returns Authentication state and functions
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { user, isAuthenticated, signIn, signOut, tenant } = useAuth();
 *
 *   if (!isAuthenticated) {
 *     return <LoginForm onSubmit={signIn} />;
 *   }
 *
 *   return (
 *     <div>
 *       <p>Welcome, {user?.firstName}!</p>
 *       <p>Tenant: {tenant?.name}</p>
 *       <button onClick={signOut}>Sign Out</button>
 *     </div>
 *   );
 * }
 * ```
 */
export function useAuth(): UseAuthReturn {
  const { data: session, status } = useSession();

  const isLoading = status === 'loading';
  const isAuthenticated = status === 'authenticated' && !!session?.user;

  // Memoize user and tenant extraction to avoid unnecessary re-renders
  const user = useMemo(() => extractUser(session), [session]);
  const tenant = useMemo(() => extractTenant(session), [session]);

  /**
   * Sign in with email and password credentials
   */
  const signIn = useCallback(async (credentials: SignInCredentials): Promise<SignInResult> => {
    try {
      const result = await nextAuthSignIn('credentials', {
        email: credentials.email,
        password: credentials.password,
        tenantSlug: credentials.tenantSlug,
        redirect: false,
      });

      if (result?.error) {
        return {
          ok: false,
          error: 'Invalid email or password',
        };
      }

      return { ok: true };
    } catch (error) {
      console.error('Sign in error:', error);
      return {
        ok: false,
        error: 'An unexpected error occurred. Please try again.',
      };
    }
  }, []);

  /**
   * Sign out the current user
   */
  const signOut = useCallback(async (): Promise<void> => {
    await nextAuthSignOut({ redirect: false });
  }, []);

  return {
    user,
    isLoading,
    isAuthenticated,
    tenant,
    signIn,
    signOut,
    session,
  };
}

export default useAuth;
