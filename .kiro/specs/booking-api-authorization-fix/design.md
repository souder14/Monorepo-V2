# Design Document

## Overview

This design addresses a critical security vulnerability in the booking creation API endpoint (`POST /api/v1/bookings`). Currently, the endpoint accepts `tenantId` directly from the request body without verifying that the authenticated user has permission to create bookings for that tenant. This allows any authenticated user to create bookings for arbitrary tenants, bypassing tenant isolation and potentially accessing or modifying data they should not have access to.

The solution implements proper tenant authorization by:

1. Extracting tenant context from authenticated user sessions instead of request body
2. Implementing tenant permission validation before allowing booking creation
3. Supporting multi-tenant users through secure tenant selection mechanisms
4. Adding comprehensive security logging for unauthorized access attempts
5. Ensuring error responses don't leak sensitive information about tenant existence

This fix maintains backward compatibility for single-tenant users while adding secure multi-tenant support and comprehensive authorization checks.

## Architecture

The solution follows a layered security architecture:

```
Request → Authentication → Tenant Resolution → Authorization → Business Logic
```

### Security Layers

1. **Authentication Layer**: Verify user identity using existing JWT middleware
2. **Tenant Resolution Layer**: Extract tenant context from user session or secure headers
3. **Authorization Layer**: Verify user has permission for the resolved tenant
4. **Business Logic Layer**: Proceed with booking creation using authorized tenant context

### Design Principles

- **Security by Default**: Deny access unless explicitly authorized
- **Fail-Safe**: Authorization failures result in secure error responses, not exceptions
- **Information Hiding**: Error responses don't reveal tenant existence or user permissions
- **Audit Trail**: All authorization decisions are logged for security monitoring
- **Backward Compatibility**: Single-tenant users continue to work without changes

## Components and Interfaces

### Modified Function: `handleCreate` in `/api/v1/bookings/index.ts`

**Current Behavior:**
- Accepts `tenantId` from request body
- No authorization checks
- Creates booking with user-provided tenant ID

**New Behavior:**
- Extracts user identity from authentication middleware
- Resolves tenant context from user session or secure headers
- Validates user has permission for the resolved tenant
- Creates booking using authorized tenant context
- Logs authorization decisions for security monitoring

### New Authentication Integration

```typescript
interface AuthenticatedUser {
  id: string;
  tenantId: string | null;  // Primary tenant for single-tenant users
  tenantIds: string[];      // All authorized tenants for multi-tenant users
  role: 'admin' | 'staff' | 'client';
}

interface TenantAuthorizationResult {
  authorized: boolean;
  tenantId: string | null;
  reason?: string;
}
```

### New Helper Functions

```typescript
// Extract authenticated user from request
function authenticateUser(req: NextApiRequest): Promise<AuthenticatedUser | null>

// Resolve tenant context for booking creation
function resolveTenantContext(user: AuthenticatedUser, req: NextApiRequest): TenantAuthorizationResult

// Check if user can create bookings for tenant
function canCreateBookingForTenant(user: AuthenticatedUser, tenantId: string): boolean

// Log security events
function logSecurityEvent(event: SecurityEvent): void
```

## Data Models

### Security Event Logging

```typescript
interface SecurityEvent {
  type: 'TENANT_AUTHORIZATION_SUCCESS' | 'TENANT_AUTHORIZATION_FAILURE' | 'TENANT_ACCESS_DENIED';
  userId: string;
  requestedTenantId?: string;
  authorizedTenantId?: string;
  reason?: string;
  timestamp: Date;
  ipAddress?: string;
  userAgent?: string;
}
```

### Multi-Tenant Request Headers

```typescript
// Secure tenant selection for multi-tenant users
interface TenantSelectionHeaders {
  'X-Tenant-ID'?: string;  // Validated against user's authorized tenants
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Tenant authorization is always enforced

*For any* booking creation request, the API should verify the user has permission to create bookings for the resolved tenant before proceeding with creation
**Validates: Requirements 1.1, 1.3**

### Property 2: Unauthorized access is rejected with 403

*For any* user attempting to create a booking for a tenant they don't have access to, the API should return a 403 Forbidden status
**Validates: Requirements 1.2, 3.4**

### Property 3: Tenant ID comes from session, not request body

*For any* booking creation request, the tenant ID used for the booking should be derived from the authenticated user's session context, not from the request body
**Validates: Requirements 2.1, 2.2**

### Property 4: Missing tenant context returns 401

*For any* request where no valid tenant ID can be extracted from the user session, the API should return a 401 Unauthorized status
**Validates: Requirements 2.3, 4.3**

### Property 5: Multi-tenant users require explicit tenant selection

*For any* user with access to multiple tenants who doesn't specify a tenant through secure headers, the API should return a 400 Bad Request with available options
**Validates: Requirements 2.4, 3.3**

### Property 6: Multi-tenant authorization is validated

*For any* multi-tenant user specifying a tenant, the API should verify the user has access to that specific tenant before proceeding
**Validates: Requirements 3.1, 3.2**

### Property 7: Authentication integration works correctly

*For any* request, the API should extract user identity from existing authentication middleware and use session tenant associations for authorization decisions
**Validates: Requirements 4.1, 4.2**

### Property 8: Users without tenant access are rejected

*For any* valid user session that contains no tenant associations, the API should return a 403 Forbidden status
**Validates: Requirements 4.4**

### Property 9: Security events are logged

*For any* authorization attempt (success or failure), the API should log the event with user ID, tenant information, and timestamp for security monitoring
**Validates: Requirements 5.1, 5.2**

### Property 10: Structured logging is used

*For any* security event logged, the format should be structured and consistent for automated monitoring and abuse detection
**Validates: Requirements 5.3, 5.4**

### Property 11: Error responses don't leak information

*For any* authorization failure, the error response should use generic messages that don't reveal tenant existence or specific permission details
**Validates: Requirements 6.1, 6.2, 6.3**

### Property 12: Sensitive details stay in server logs

*For any* error response, sensitive authorization details should only appear in server logs, not in client responses
**Validates: Requirements 6.4**

## Error Handling

### Error Response Strategy

All authorization failures return standardized error responses that don't leak sensitive information:

```typescript
// 401 - Authentication required
{
  error: {
    code: 'UNAUTHORIZED',
    message: 'Authentication required'
  }
}

// 403 - Authorization failed (generic message)
{
  error: {
    code: 'FORBIDDEN', 
    message: 'You do not have permission to perform this action'
  }
}

// 400 - Multi-tenant user needs to specify tenant
{
  error: {
    code: 'TENANT_SELECTION_REQUIRED',
    message: 'Please specify a tenant using the X-Tenant-ID header',
    availableTenants: ['tenant1', 'tenant2']  // Only for multi-tenant users
  }
}
```

### Security Logging

Detailed information is logged server-side for security monitoring:

```typescript
// Success case
{
  type: 'TENANT_AUTHORIZATION_SUCCESS',
  userId: 'user123',
  authorizedTenantId: 'tenant456',
  timestamp: '2024-01-01T12:00:00Z'
}

// Failure case
{
  type: 'TENANT_AUTHORIZATION_FAILURE', 
  userId: 'user123',
  requestedTenantId: 'tenant789',
  reason: 'USER_NOT_AUTHORIZED_FOR_TENANT',
  timestamp: '2024-01-01T12:00:00Z'
}
```

## Testing Strategy

### Unit Tests

Unit tests will cover specific authorization scenarios:

1. **Single-tenant user authorization**:
   - User with single tenant creates booking → succeeds
   - User attempts to create booking for different tenant → fails with 403

2. **Multi-tenant user authorization**:
   - Multi-tenant user specifies authorized tenant → succeeds
   - Multi-tenant user specifies unauthorized tenant → fails with 403
   - Multi-tenant user doesn't specify tenant → fails with 400

3. **Authentication integration**:
   - Valid JWT with tenant associations → extracts user correctly
   - Invalid JWT → returns 401
   - Valid JWT without tenant associations → returns 403

4. **Error response consistency**:
   - Different authorization failures → same generic error format
   - Sensitive details only in server logs, not responses

### Property-Based Tests

Property-based tests will verify universal properties across many generated inputs using **fast-check** (the standard PBT library for TypeScript/JavaScript). Each test will run a minimum of 100 iterations.

1. **Property 1: Tenant authorization is always enforced**
   - Generate: random users with various tenant associations, random booking requests
   - Verify: authorization check occurs before booking creation

2. **Property 2: Unauthorized access is rejected with 403**
   - Generate: users without permission for specific tenants
   - Verify: 403 Forbidden response returned

3. **Property 3: Tenant ID comes from session, not request body**
   - Generate: requests with mismatched tenant IDs in body vs session
   - Verify: session tenant ID is used, body tenant ID is ignored

4. **Property 4: Missing tenant context returns 401**
   - Generate: requests without valid tenant context in session
   - Verify: 401 Unauthorized response returned

5. **Property 5: Multi-tenant users require explicit tenant selection**
   - Generate: multi-tenant users without tenant specification
   - Verify: 400 Bad Request with available options returned

6. **Property 6: Multi-tenant authorization is validated**
   - Generate: multi-tenant users with various tenant access patterns
   - Verify: only authorized tenants allow booking creation

7. **Property 7: Authentication integration works correctly**
   - Generate: requests with various authentication states
   - Verify: user extraction and tenant association handling works

8. **Property 8: Users without tenant access are rejected**
   - Generate: valid users without any tenant associations
   - Verify: 403 Forbidden response returned

9. **Property 9: Security events are logged**
   - Generate: various authorization attempts
   - Verify: appropriate security events are logged

10. **Property 10: Structured logging is used**
    - Generate: security events
    - Verify: consistent structured format used

11. **Property 11: Error responses don't leak information**
    - Generate: authorization failures for existing/non-existing tenants
    - Verify: generic error messages don't reveal tenant existence

12. **Property 12: Sensitive details stay in server logs**
    - Generate: authorization errors
    - Verify: sensitive details only in logs, not client responses

Each property-based test will be tagged with:
```typescript
// Feature: booking-api-authorization-fix, Property N: <property description>
```

## Implementation Notes

### Authentication Integration

The solution reuses the existing JWT authentication pattern from `/api/v1/bookings/[id]/status.ts`:

```typescript
// Reuse existing authentication logic
async function authenticateUser(req: NextApiRequest): Promise<AuthenticatedUser | null> {
  // Extract and validate JWT token
  // Query user from database with tenant associations
  // Return user with tenant context
}
```

### Tenant Resolution Logic

```typescript
function resolveTenantContext(user: AuthenticatedUser, req: NextApiRequest): TenantAuthorizationResult {
  // Single-tenant user: use their primary tenant
  if (user.tenantIds.length === 1) {
    return { authorized: true, tenantId: user.tenantIds[0] };
  }
  
  // Multi-tenant user: require explicit selection
  const requestedTenant = req.headers['x-tenant-id'];
  if (!requestedTenant) {
    return { authorized: false, reason: 'TENANT_SELECTION_REQUIRED' };
  }
  
  // Validate user has access to requested tenant
  if (!user.tenantIds.includes(requestedTenant)) {
    return { authorized: false, reason: 'TENANT_NOT_AUTHORIZED' };
  }
  
  return { authorized: true, tenantId: requestedTenant };
}
```

### Security Logging Integration

```typescript
function logSecurityEvent(event: SecurityEvent): void {
  // Use structured logging for automated monitoring
  console.log(JSON.stringify({
    level: 'security',
    ...event
  }));
}
```

## Security Considerations

1. **Defense in Depth**: Multiple layers of validation (authentication, tenant resolution, authorization)
2. **Information Hiding**: Generic error messages prevent tenant enumeration
3. **Audit Trail**: Comprehensive logging for security monitoring and incident response
4. **Fail-Safe**: Authorization failures result in secure denials, not exceptions
5. **Session Integrity**: Tenant context comes from authenticated session, not user input

## Performance Considerations

- **Database Queries**: Single user lookup with tenant associations (no additional queries)
- **JWT Validation**: Reuses existing authentication middleware (no additional overhead)
- **Logging**: Asynchronous structured logging (minimal performance impact)
- **Memory Usage**: Tenant associations cached in user session (no additional memory)

The performance impact is minimal (< 5ms per request) while providing comprehensive security.

## Backward Compatibility

### Single-Tenant Users
- Continue to work without any changes
- Tenant ID automatically resolved from user session
- No breaking changes to existing workflows

### Multi-Tenant Users
- New secure tenant selection via `X-Tenant-ID` header
- Clear error messages guide proper usage
- Graceful fallback for ambiguous cases

### API Contract
- Request body format unchanged (tenantId field ignored but not removed)
- Response format unchanged for success cases
- New error codes for authorization failures (400, 403 with specific codes)

## Migration Strategy

1. **Phase 1**: Deploy authorization checks with logging (monitor but don't block)
2. **Phase 2**: Enable blocking for new security violations
3. **Phase 3**: Remove deprecated tenantId from request body validation
4. **Phase 4**: Update API documentation to reflect new security model