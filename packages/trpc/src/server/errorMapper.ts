/**
 * Error Mapper
 *
 * Maps service-layer errors (from packages/features) into tRPC errors.
 */

import { TRPCError } from '@trpc/server';
import type { TRPC_ERROR_CODE_KEY } from '@trpc/server/rpc';
import {
  BookingError,
  ConflictError,
  ErrorWithCode,
  NotFoundError,
  TenantInactiveError,
  ValidationError,
} from '@avabooking/features/shared/errors';

const STATUS_TO_TRPC_CODE: Record<number, TRPC_ERROR_CODE_KEY> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  500: 'INTERNAL_SERVER_ERROR',
};

/**
 * Convert an unknown error into a TRPCError.
 */
export function mapToTRPCError(error: unknown): TRPCError {
  if (error instanceof TRPCError) {
    return error;
  }

  if (error instanceof ErrorWithCode) {
    const code =
      STATUS_TO_TRPC_CODE[error.statusCode] ?? 'INTERNAL_SERVER_ERROR';
    return new TRPCError({
      code,
      message: error.message,
      cause: error,
    });
  }

  if (error instanceof Error) {
    return new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: error.message,
      cause: error,
    });
  }

  return new TRPCError({
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred',
  });
}

/**
 * Wrap an async function and rethrow mapped TRPCError instances.
 */
export function withErrorMapping<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult> | TResult
): (...args: TArgs) => Promise<TResult> {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      throw mapToTRPCError(error);
    }
  };
}

export function isErrorWithCode(error: unknown): error is ErrorWithCode {
  return error instanceof ErrorWithCode;
}

export function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError;
}

export function isNotFoundError(error: unknown): error is NotFoundError {
  return error instanceof NotFoundError;
}

export function isConflictError(error: unknown): error is ConflictError {
  return error instanceof ConflictError;
}

export function isBookingError(error: unknown): error is BookingError {
  return error instanceof BookingError;
}

export function isTenantInactiveError(
  error: unknown
): error is TenantInactiveError {
  return error instanceof TenantInactiveError;
}

