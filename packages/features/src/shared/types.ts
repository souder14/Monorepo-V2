/**
 * Shared types for feature packages
 * 
 * These types define the base interfaces for repositories and services
 * following the repository pattern for data access.
 */

import type { PrismaClient } from '@prisma/client';

/**
 * Base repository interface for CRUD operations
 */
export interface BaseRepository<T, CreateInput, UpdateInput> {
  findById(id: string): Promise<T | null>;
  findMany(filter: Record<string, unknown>): Promise<T[]>;
  create(data: CreateInput): Promise<T>;
  update(id: string, data: UpdateInput): Promise<T>;
  delete(id: string): Promise<void>;
}

/**
 * Tenant-scoped repository interface
 * Extends base repository with tenant isolation
 */
export interface TenantScopedRepository<T, CreateInput, UpdateInput>
  extends BaseRepository<T, CreateInput, UpdateInput> {
  findByTenant(tenantId: string): Promise<T[]>;
}

/**
 * Event emitter interface for domain events
 */
export interface IEventEmitter {
  emit(event: string, payload: unknown): void;
  on(event: string, handler: (payload: unknown) => void): void;
  off(event: string, handler: (payload: unknown) => void): void;
}

/**
 * Service context containing shared dependencies
 */
export interface ServiceContext {
  prisma: PrismaClient;
  tenantId?: string;
  userId?: string;
}
