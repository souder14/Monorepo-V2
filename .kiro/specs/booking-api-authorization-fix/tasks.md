# Implementation Plan

- [ ] 1. Extract and refactor authentication logic from booking status endpoint
  - Extract the JWT authentication logic from `apps/web/pages/api/v1/bookings/[id]/status.ts` into a reusable authentication utility
  - Create `authenticateUser` function in `apps/web/pages/api/v1/_utils.ts` that returns user with tenant associations
  - Update the function to query user with tenant relationships from database
  - Ensure the function returns `AuthenticatedUser` interface with `tenantIds` array for multi-tenant support
  - _Requirements: 4.1, 4.2_

- [ ] 1.1 Write property test for authentication integration
  - **Property 7: Authentication integration works correctly**
  - **Validates: Requirements 4.1, 4.2**

- [ ] 2. Implement tenant resolution and authorization logic
  - Create `resolveTenantContext` function that determines which tenant to use for booking creation
  - Implement single-tenant user logic (use primary tenant automatically)
  - Implement multi-tenant user logic (require X-Tenant-ID header validation)
  - Create `canCreateBookingForTenant` function to check user permissions
  - Add comprehensive error handling for all authorization scenarios
  - _Requirements: 2.1, 2.4, 3.1, 3.2_

- [ ] 2.1 Write property test for tenant authorization enforcement
  - **Property 1: Tenant authorization is always enforced**
  - **Validates: Requirements 1.1, 1.3**

- [ ] 2.2 Write property test for unauthorized access rejection
  - **Property 2: Unauthorized access is rejected with 403**
  - **Validates: Requirements 1.2, 3.4**

- [ ] 2.3 Write property test for tenant ID source validation
  - **Property 3: Tenant ID comes from session, not request body**
  - **Validates: Requirements 2.1, 2.2**

- [ ] 2.4 Write property test for multi-tenant user handling
  - **Property 5: Multi-tenant users require explicit tenant selection**
  - **Validates: Requirements 2.4, 3.3**

- [ ] 3. Implement security logging system
  - Create `SecurityEvent` interface and related types in `apps/web/pages/api/v1/_utils.ts`
  - Implement `logSecurityEvent` function with structured logging format
  - Add logging for successful authorizations, failed authorizations, and access denials
  - Ensure sensitive information is only logged server-side, not exposed to clients
  - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [ ] 3.1 Write property test for security event logging
  - **Property 9: Security events are logged**
  - **Validates: Requirements 5.1, 5.2**

- [ ] 3.2 Write property test for structured logging format
  - **Property 10: Structured logging is used**
  - **Validates: Requirements 5.3, 5.4**

- [ ] 4. Update booking creation endpoint with authorization
  - Modify `handleCreate` function in `apps/web/pages/api/v1/bookings/index.ts` to use authentication
  - Replace direct tenantId extraction from request body with secure tenant resolution
  - Add authorization checks before proceeding with booking creation
  - Implement proper error responses that don't leak sensitive information
  - Add security logging for all authorization decisions
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3_

- [ ] 4.1 Write property test for missing tenant context handling
  - **Property 4: Missing tenant context returns 401**
  - **Validates: Requirements 2.3, 4.3**

- [ ] 4.2 Write property test for multi-tenant authorization validation
  - **Property 6: Multi-tenant authorization is validated**
  - **Validates: Requirements 3.1, 3.2**

- [ ] 4.3 Write property test for users without tenant access
  - **Property 8: Users without tenant access are rejected**
  - **Validates: Requirements 4.4**

- [ ] 5. Implement secure error response system
  - Create standardized error response functions that don't leak tenant existence information
  - Implement generic 403 Forbidden responses for all authorization failures
  - Add special 400 Bad Request response for multi-tenant users who need to specify tenant
  - Ensure error responses are consistent regardless of specific failure reason
  - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [ ] 5.1 Write property test for information disclosure prevention
  - **Property 11: Error responses don't leak information**
  - **Validates: Requirements 6.1, 6.2, 6.3**

- [ ] 5.2 Write property test for sensitive data protection
  - **Property 12: Sensitive details stay in server logs**
  - **Validates: Requirements 6.4**

- [ ] 6. Add comprehensive unit tests for authorization scenarios
  - Test single-tenant user creating booking for their tenant (should succeed)
  - Test single-tenant user attempting to create booking for different tenant (should fail with 403)
  - Test multi-tenant user with X-Tenant-ID header for authorized tenant (should succeed)
  - Test multi-tenant user with X-Tenant-ID header for unauthorized tenant (should fail with 403)
  - Test multi-tenant user without X-Tenant-ID header (should fail with 400)
  - Test unauthenticated request (should fail with 401)
  - Test authenticated user without any tenant associations (should fail with 403)
  - Test error response consistency across different failure scenarios
  - _Requirements: 1.1, 1.2, 2.3, 2.4, 3.3, 3.4, 4.3, 4.4_

- [ ] 7. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Update existing booking status endpoint to use shared authentication
  - Refactor `apps/web/pages/api/v1/bookings/[id]/status.ts` to use the new shared authentication utility
  - Remove duplicate JWT parsing logic and use the centralized `authenticateUser` function
  - Ensure backward compatibility and consistent behavior
  - _Requirements: 4.1_

- [ ] 8.1 Write unit tests for refactored booking status endpoint
  - Test that existing functionality continues to work with shared authentication
  - Verify authorization logic remains consistent
  - _Requirements: 4.1_

- [ ] 9. Final checkpoint - Comprehensive testing
  - Ensure all tests pass, ask the user if questions arise.