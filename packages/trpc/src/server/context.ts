/**
 * tRPC Context
 *
 * Defines the context available to all tRPC procedures including
 * user authentication, tenant resolution, and database access.
 */

import type { PrismaClient } from '@prisma/client';

/**
 * User with selected fields for context
 */
export interface ContextUser {
  id: string;
  email: string;
  tenantId: string;
  role: 'admin' | 'staff' | 'client';
  firstName: string | null;
  lastName: string | null;
}

/**
 * Tenant with selected fields for context
 */
export interface ContextTenant {
  id: string;
  slug: string;
  businessName: string;
  subdomain: string;
  isActive: boolean;
  settings: Record<string, unknown>;
}

/**
 * tRPC context type
 */
export interface TRPCContext {
  prisma: PrismaClient;
  user: ContextUser | null;
  tenant: ContextTenant | null;
}

/**
 * Options for creating context
 */
export interface CreateContextOptions {
  prisma: PrismaClient;
  user?: ContextUser | null;
  tenant?: ContextTenant | null;
}

/**
 * Create tRPC context from request
 *
 * This function should be called in your API handler to create
 * the context for each request.
 */
export function createContext(opts: CreateContextOptions): TRPCContext {
  return {
    prisma: opts.prisma,
    user: opts.user ?? null,
    tenant: opts.tenant ?? null,
  };
}

/**
 * Resolve tenant from identifier (subdomain or slug)
 */
export async function resolveTenant(
  prisma: PrismaClient,
  identifier: string
): Promise<ContextTenant | null> {
  const tenant = await prisma.tenant.findFirst({
    where: {
      OR: [{ subdomain: identifier }, { slug: identifier }],
    },
    select: {
      id: true,
      slug: true,
      businessName: true,
      subdomain: true,
      isActive: true,
      settings: true,
    },
  });

  if (!tenant) {
    return null;
  }

  const settings =
    typeof tenant.settings === 'object' &&
    tenant.settings !== null &&
    !Array.isArray(tenant.settings)
      ? (tenant.settings as Record<string, unknown>)
      : {};

  return {
    ...tenant,
    settings,
  };
}

/**
 * Resolve user from auth user ID
 */
export async function resolveUser(
  prisma: PrismaClient,
  authUserId: string
): Promise<ContextUser | null> {
  const user = await prisma.user.findUnique({
    where: { authUserId },
    select: {
      id: true,
      email: true,
      tenantId: true,
      role: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!user) {
    return null;
  }

  return user;
}
