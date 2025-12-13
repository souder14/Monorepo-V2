/**
 * @avabooking/db - Database package
 * 
 * Exports the singleton Prisma client, serialization utilities,
 * and all Prisma-generated types.
 */

// Re-export the singleton client
export { prisma } from './client';
export type { PrismaClient } from './client';

// Re-export serialization utilities
export { serialize, deserialize } from './serialization';
export type { SerializationOptions } from './serialization';

// Re-export all Prisma types for convenience
export type {
  Tenant,
  User,
  Staff,
  Service,
  Booking,
  UserRole,
  BookingStatus,
  Prisma,
} from '@prisma/client';
