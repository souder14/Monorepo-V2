/**
 * Shared utilities for feature packages
 * 
 * Exports error classes and shared types used across all feature packages.
 */

// Error classes
export {
  ErrorWithCode,
  BookingError,
  ValidationError,
  NotFoundError,
  ConflictError,
  TenantInactiveError,
} from './errors';

// Shared types
export type {
  BaseRepository,
  TenantScopedRepository,
  IEventEmitter,
  ServiceContext,
} from './types';
