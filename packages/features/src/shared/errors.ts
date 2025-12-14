/**
 * Shared error classes for feature packages
 * 
 * These error classes provide structured error handling with error codes
 * and HTTP status codes for consistent API responses.
 * 
 * Use ErrorWithCode and its subclasses in services and repositories.
 * TRPCError should only be used in tRPC routers.
 */

/**
 * Base error class with error code and HTTP status code
 */
export class ErrorWithCode extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(message: string, code: string, statusCode: number = 400) {
    super(message);
    this.name = 'ErrorWithCode';
    this.code = code;
    this.statusCode = statusCode;
    
    // Maintains proper stack trace for where error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

/**
 * Booking-specific errors
 */
export class BookingError extends ErrorWithCode {
  constructor(message: string, code: string) {
    super(message, `BOOKING_${code}`, 400);
    this.name = 'BookingError';
  }
}

/**
 * Validation errors for invalid input data
 */
export class ValidationError extends ErrorWithCode {
  public readonly field?: string;

  constructor(message: string, field?: string) {
    super(message, 'VALIDATION_ERROR', 400);
    this.name = 'ValidationError';
    this.field = field;
  }
}

/**
 * Not found errors for missing resources
 */
export class NotFoundError extends ErrorWithCode {
  public readonly entity: string;
  public readonly entityId: string;

  constructor(entity: string, id: string) {
    super(`${entity} with id ${id} not found`, 'NOT_FOUND', 404);
    this.name = 'NotFoundError';
    this.entity = entity;
    this.entityId = id;
  }
}

/**
 * Conflict errors for resource conflicts
 */
export class ConflictError extends ErrorWithCode {
  constructor(message: string) {
    super(message, 'CONFLICT', 409);
    this.name = 'ConflictError';
  }
}

/**
 * Tenant inactive error for deactivated tenants
 */
export class TenantInactiveError extends ErrorWithCode {
  public readonly tenantId: string;

  constructor(tenantId: string) {
    super(`Tenant ${tenantId} is inactive`, 'TENANT_INACTIVE', 403);
    this.name = 'TenantInactiveError';
    this.tenantId = tenantId;
  }
}

/**
 * Forbidden error for unauthorized access attempts
 */
export class ForbiddenError extends ErrorWithCode {
  constructor(message: string = 'Access denied') {
    super(message, 'FORBIDDEN', 403);
    this.name = 'ForbiddenError';
  }
}
