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
declare class ErrorWithCode extends Error {
    readonly code: string;
    readonly statusCode: number;
    constructor(message: string, code: string, statusCode?: number);
}
/**
 * Booking-specific errors
 */
declare class BookingError extends ErrorWithCode {
    constructor(message: string, code: string);
}
/**
 * Validation errors for invalid input data
 */
declare class ValidationError extends ErrorWithCode {
    readonly field?: string;
    constructor(message: string, field?: string);
}
/**
 * Not found errors for missing resources
 */
declare class NotFoundError extends ErrorWithCode {
    readonly entity: string;
    readonly entityId: string;
    constructor(entity: string, id: string);
}
/**
 * Conflict errors for resource conflicts
 */
declare class ConflictError extends ErrorWithCode {
    constructor(message: string);
}
/**
 * Tenant inactive error for deactivated tenants
 */
declare class TenantInactiveError extends ErrorWithCode {
    readonly tenantId: string;
    constructor(tenantId: string);
}
/**
 * Forbidden error for unauthorized access attempts
 */
declare class ForbiddenError extends ErrorWithCode {
    constructor(message?: string);
}

export { BookingError, ConflictError, ErrorWithCode, ForbiddenError, NotFoundError, TenantInactiveError, ValidationError };
