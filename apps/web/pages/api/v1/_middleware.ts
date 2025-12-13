/**
 * Shared middleware for REST API routes
 * 
 * Provides:
 * - Tenant resolution from subdomain or slug
 * - Authentication validation
 * - Error handling
 */

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

export interface APIContext {
  tenantId: string | null;
  userId: string | null;
}

/**
 * Extract tenant from request
 * Checks subdomain first, then slug parameter
 */
export function extractTenant(req: NextRequest): string | null {
  // Try subdomain
  const host = req.headers.get('host');
  if (host) {
    const subdomain = host.split('.')[0];
    if (subdomain && subdomain !== 'localhost' && subdomain !== 'www') {
      return subdomain;
    }
  }

  // Try slug from query or body
  const url = new URL(req.url);
  const slugFromQuery = url.searchParams.get('tenant');
  if (slugFromQuery) {
    return slugFromQuery;
  }

  return null;
}

/**
 * Extract user ID from authorization header
 * Expects: Bearer <token> or API-Key <key>
 */
export function extractUserId(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader) {
    return null;
  }

  // For now, return null - auth implementation will be added later
  // This is a placeholder for the auth middleware
  return null;
}

/**
 * Create API context from request
 */
export function createAPIContext(req: NextRequest): APIContext {
  return {
    tenantId: extractTenant(req),
    userId: extractUserId(req),
  };
}
