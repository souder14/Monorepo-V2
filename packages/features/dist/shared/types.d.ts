import { PrismaClient } from '@prisma/client';

/**
 * Shared types for feature packages
 *
 * These types define the base interfaces for repositories and services
 * following the repository pattern for data access.
 */

/**
 * Base repository interface for CRUD operations
 */
interface BaseRepository<T, CreateInput, UpdateInput> {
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
interface TenantScopedRepository<T, CreateInput, UpdateInput> extends BaseRepository<T, CreateInput, UpdateInput> {
    findByTenant(tenantId: string): Promise<T[]>;
}
/**
 * Event emitter interface for domain events
 */
interface IEventEmitter {
    emit(event: string, payload: unknown): void;
    on(event: string, handler: (payload: unknown) => void): void;
    off(event: string, handler: (payload: unknown) => void): void;
}
/**
 * Service context containing shared dependencies
 */
interface ServiceContext {
    prisma: PrismaClient;
    tenantId?: string;
    userId?: string;
}

export type { BaseRepository, IEventEmitter, ServiceContext, TenantScopedRepository };
