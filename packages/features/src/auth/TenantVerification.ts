/**
 * Tenant Verification Middleware
 *
 * Provides utilities for verifying user-tenant associations and
 * resolving tenant context from requests.
 *
 * Implements Requirements 6.2, 6.3, 6.5 for multi-tenant access control.
 */

import { ErrorWithCode } from '../shared/errors';
import type { AuthUser } from './types';

/**
 * Error thrown when cross-tenant access is attempted
 */
export class TenantAccessDeniedError extends ErrorWithCode {
  public readonly userTenantId: string;
  public readonly requestedTenantId: string;

  constructor(userTenantId: string, requestedTenantId: string) {
    super(
      'Access denied: User does not belong to the requested tenant',
      'TENANT_ACCESS_DENIED',
      403
    );
    this.name = 'TenantAccessDeniedError';
    this.userTenantId = userTenantId;
    this.requestedTenantId = requestedTenantId;
  }
}

/**
 * Error thrown when tenant context cannot be resolved
 */
export class TenantContextError extends ErrorWithCode {
  constructor(message: string) {
    super(message, 'TENANT_CONTEXT_ERROR', 400);
    this.name = 'TenantContextError';
  }
}

/**
 * Request context for tenant resolution
 */
export interface TenantResolutionContext {
  /** Subdomain from the request host (e.g., "acme" from "acme.avabooking.com") */
  subdomain?: string;
  /** Tenant slug from route parameter (e.g., "/acme/dashboard") */
  routeSlug?: string;
  /** Tenant ID from query parameter or header */
  tenantId?: string;
}

/**
 * Resolved tenant context
 */
export interface ResolvedTenantContext {
  tenantId: string;
  tenantSlug: string;
  source: 'subdomain' | 'route' | 'explicit';
}

/**
 * Tenant lookup function type
 */
export type TenantLookupFn = (
  identifier: { slug?: string; subdomain?: string; id?: string }
) => Promise<{ id: string; slug: string } | null>;

/**
 * Verify that a user belongs to the requested tenant
 *
 * @param user - Authenticated user with tenant association
 * @param requestedTenantId - The tenant ID being accessed
 * @returns true if user belongs to tenant
 * @throws TenantAccessDeniedError if user doesn't belong to tenant (Requirements 6.2, 6.3)
 */
export function verifyUserTenantAccess(
  user: AuthUser,
  requestedTenantId: string
): boolean {
  if (user.tenantId !== requestedTenantId) {
    throw new TenantAccessDeniedError(user.tenantId, requestedTenantId);
  }
  return true;
}

/**
 * Check if a user belongs to a tenant without throwing
 *
 * @param user - Authenticated user with tenant association
 * @param requestedTenantId - The tenant ID being accessed
 * @returns true if user belongs to tenant, false otherwise
 */
export function userBelongsToTenant(
  user: AuthUser,
  requestedTenantId: string
): boolean {
  return user.tenantId === requestedTenantId;
}

/**
 * Extract subdomain from a hostname
 *
 * @param hostname - Full hostname (e.g., "acme.avabooking.com")
 * @param baseDomain - Base domain to strip (e.g., "avabooking.com")
 * @returns Subdomain or null if not found
 */
export function extractSubdomain(
  hostname: string,
  baseDomain: string
): string | null {
  // Normalize inputs
  const normalizedHost = hostname.toLowerCase().trim();
  const normalizedBase = baseDomain.toLowerCase().trim();

  // Handle localhost and IP addresses
  if (
    normalizedHost === 'localhost' ||
    normalizedHost.startsWith('localhost:') ||
    /^\d+\.\d+\.\d+\.\d+/.test(normalizedHost)
  ) {
    return null;
  }

  // Check if hostname ends with base domain
  if (!normalizedHost.endsWith(normalizedBase)) {
    return null;
  }

  // Extract subdomain
  const subdomain = normalizedHost
    .slice(0, normalizedHost.length - normalizedBase.length)
    .replace(/\.$/, ''); // Remove trailing dot

  // Return null for empty subdomain or www
  if (!subdomain || subdomain === 'www') {
    return null;
  }

  return subdomain;
}

/**
 * Extract tenant slug from a route path
 *
 * @param path - URL path (e.g., "/acme/dashboard")
 * @returns Tenant slug or null if not found
 */
export function extractTenantFromRoute(path: string): string | null {
  // Normalize path
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  // Split path into segments
  const segments = normalizedPath.split('/').filter(Boolean);

  // First segment is the tenant slug if it exists
  if (segments.length > 0) {
    const potentialSlug = segments[0];

    // Skip known non-tenant routes
    const nonTenantRoutes = [
      'api',
      'auth',
      'login',
      'signup',
      'booking',
      '_next',
      'static',
      'favicon.ico',
    ];

    if (!nonTenantRoutes.includes(potentialSlug.toLowerCase())) {
      return potentialSlug;
    }
  }

  return null;
}

/**
 * Resolve tenant context from request information
 *
 * Priority order: subdomain > route > explicit tenantId
 *
 * @param context - Request context with potential tenant identifiers
 * @param lookupFn - Function to look up tenant by identifier
 * @returns Resolved tenant context
 * @throws TenantContextError if tenant cannot be resolved (Requirement 6.5)
 */
export async function resolveTenantContext(
  context: TenantResolutionContext,
  lookupFn: TenantLookupFn
): Promise<ResolvedTenantContext> {
  // Try subdomain first (highest priority)
  if (context.subdomain) {
    const tenant = await lookupFn({ subdomain: context.subdomain });
    if (tenant) {
      return {
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        source: 'subdomain',
      };
    }
  }

  // Try route slug second
  if (context.routeSlug) {
    const tenant = await lookupFn({ slug: context.routeSlug });
    if (tenant) {
      return {
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        source: 'route',
      };
    }
  }

  // Try explicit tenant ID last
  if (context.tenantId) {
    const tenant = await lookupFn({ id: context.tenantId });
    if (tenant) {
      return {
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        source: 'explicit',
      };
    }
  }

  throw new TenantContextError(
    'Unable to resolve tenant context from request'
  );
}

/**
 * Create a tenant verification middleware function
 *
 * @param lookupFn - Function to look up tenant by identifier
 * @param baseDomain - Base domain for subdomain extraction
 * @returns Middleware function that verifies tenant access
 */
export function createTenantVerificationMiddleware(
  lookupFn: TenantLookupFn,
  baseDomain: string
) {
  return async function verifyTenantAccess(
    user: AuthUser,
    request: { hostname: string; path: string; tenantId?: string }
  ): Promise<ResolvedTenantContext> {
    // Extract tenant context from request
    const subdomain = extractSubdomain(request.hostname, baseDomain);
    const routeSlug = extractTenantFromRoute(request.path);

    const context: TenantResolutionContext = {
      subdomain: subdomain ?? undefined,
      routeSlug: routeSlug ?? undefined,
      tenantId: request.tenantId,
    };

    // Resolve tenant
    const resolvedTenant = await resolveTenantContext(context, lookupFn);

    // Verify user has access to this tenant (Requirements 6.2, 6.3)
    verifyUserTenantAccess(user, resolvedTenant.tenantId);

    return resolvedTenant;
  };
}
