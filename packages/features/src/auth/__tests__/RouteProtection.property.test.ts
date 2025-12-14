/**
 * Route Protection Property-Based Tests
 *
 * Property-based tests for route protection utilities.
 * Tests authentication requirements and role-based access control.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  UnauthenticatedError,
  InsufficientRoleError,
  hasPermission,
  requireRole,
  requireAuth,
  requireAuthWithRole,
  getRoleLevel,
  getRolesWithPermission,
} from '../RouteProtection';
import type { UserRole } from '../../users/types';

const userRoleArb = fc.constantFrom('admin', 'staff', 'client') as fc.Arbitrary<UserRole>;

const authenticatedContextArb = fc.record({
  userId: fc.uuid(),
  email: fc.emailAddress(),
  role: userRoleArb,
  tenantId: fc.uuid(),
  tenantSlug: fc.string({ minLength: 3, maxLength: 30 }).filter(s => /^[a-z0-9-]+$/.test(s)),
});

const unauthenticatedContextArb = fc.constantFrom(null, undefined);

/**
 * **Feature: authentication-system, Property 19: Unauthenticated API returns 401**
 * **Validates: Requirements 7.2**
 */
describe('Unauthenticated API Returns 401 Property', () => {
  it('should throw UnauthenticatedError with 401 status for null context', () => {
    fc.assert(
      fc.property(fc.constant(null), (context) => {
        expect(() => requireAuth(context)).toThrow(UnauthenticatedError);
        try {
          requireAuth(context);
        } catch (error) {
          expect(error).toBeInstanceOf(UnauthenticatedError);
          expect((error as UnauthenticatedError).statusCode).toBe(401);
          expect((error as UnauthenticatedError).code).toBe('UNAUTHENTICATED');
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should throw UnauthenticatedError with 401 status for undefined context', () => {
    fc.assert(
      fc.property(fc.constant(undefined), (context) => {
        expect(() => requireAuth(context)).toThrow(UnauthenticatedError);
        try {
          requireAuth(context);
        } catch (error) {
          expect(error).toBeInstanceOf(UnauthenticatedError);
          expect((error as UnauthenticatedError).statusCode).toBe(401);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should throw UnauthenticatedError for any unauthenticated context', () => {
    fc.assert(
      fc.property(unauthenticatedContextArb, (context) => {
        expect(() => requireAuth(context)).toThrow(UnauthenticatedError);
        try {
          requireAuth(context);
        } catch (error) {
          expect(error).toBeInstanceOf(UnauthenticatedError);
          expect((error as UnauthenticatedError).statusCode).toBe(401);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should throw UnauthenticatedError for context with empty userId', () => {
    const emptyUserIdContextArb = fc.record({
      userId: fc.constant(''),
      email: fc.emailAddress(),
      role: userRoleArb,
      tenantId: fc.uuid(),
      tenantSlug: fc.string({ minLength: 3, maxLength: 30 }).filter(s => /^[a-z0-9-]+$/.test(s)),
    });

    fc.assert(
      fc.property(emptyUserIdContextArb, (context) => {
        expect(() => requireAuth(context)).toThrow(UnauthenticatedError);
        try {
          requireAuth(context);
        } catch (error) {
          expect(error).toBeInstanceOf(UnauthenticatedError);
          expect((error as UnauthenticatedError).statusCode).toBe(401);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should return authenticated context for valid sessions', () => {
    fc.assert(
      fc.property(authenticatedContextArb, (context) => {
        const result = requireAuth(context);
        expect(result).toBe(context);
        expect(result.userId).toBe(context.userId);
        expect(result.email).toBe(context.email);
        expect(result.role).toBe(context.role);
        expect(result.tenantId).toBe(context.tenantId);
      }),
      { numRuns: 100 }
    );
  });

  it('should throw UnauthenticatedError before checking role for unauthenticated requests', () => {
    fc.assert(
      fc.property(unauthenticatedContextArb, userRoleArb, (context, requiredRole) => {
        expect(() => requireAuthWithRole(context, requiredRole)).toThrow(UnauthenticatedError);
        try {
          requireAuthWithRole(context, requiredRole);
        } catch (error) {
          expect(error).toBeInstanceOf(UnauthenticatedError);
          expect(error).not.toBeInstanceOf(InsufficientRoleError);
          expect((error as UnauthenticatedError).statusCode).toBe(401);
        }
      }),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: authentication-system, Property 20: Insufficient role returns 403**
 * **Validates: Requirements 7.3**
 */
describe('Insufficient Role Returns 403 Property', () => {
  it('should throw InsufficientRoleError with 403 status when role is insufficient', () => {
    const insufficientRolePairArb = fc.tuple(userRoleArb, userRoleArb).filter(([userRole, requiredRole]) => {
      const roleHierarchy: Record<UserRole, number> = { admin: 3, staff: 2, client: 1 };
      return roleHierarchy[userRole] < roleHierarchy[requiredRole];
    });

    fc.assert(
      fc.property(insufficientRolePairArb, ([userRole, requiredRole]) => {
        expect(() => requireRole(userRole, requiredRole)).toThrow(InsufficientRoleError);
        try {
          requireRole(userRole, requiredRole);
        } catch (error) {
          expect(error).toBeInstanceOf(InsufficientRoleError);
          expect((error as InsufficientRoleError).statusCode).toBe(403);
          expect((error as InsufficientRoleError).code).toBe('INSUFFICIENT_ROLE');
          expect((error as InsufficientRoleError).userRole).toBe(userRole);
          expect((error as InsufficientRoleError).requiredRole).toBe(requiredRole);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should throw InsufficientRoleError for client accessing staff resources', () => {
    const clientContextArb = fc.record({
      userId: fc.uuid(),
      email: fc.emailAddress(),
      role: fc.constant('client' as UserRole),
      tenantId: fc.uuid(),
      tenantSlug: fc.string({ minLength: 3, maxLength: 30 }).filter(s => /^[a-z0-9-]+$/.test(s)),
    });

    fc.assert(
      fc.property(clientContextArb, (context) => {
        expect(() => requireAuthWithRole(context, 'staff')).toThrow(InsufficientRoleError);
        try {
          requireAuthWithRole(context, 'staff');
        } catch (error) {
          expect(error).toBeInstanceOf(InsufficientRoleError);
          expect((error as InsufficientRoleError).statusCode).toBe(403);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should throw InsufficientRoleError for staff accessing admin resources', () => {
    const staffContextArb = fc.record({
      userId: fc.uuid(),
      email: fc.emailAddress(),
      role: fc.constant('staff' as UserRole),
      tenantId: fc.uuid(),
      tenantSlug: fc.string({ minLength: 3, maxLength: 30 }).filter(s => /^[a-z0-9-]+$/.test(s)),
    });

    fc.assert(
      fc.property(staffContextArb, (context) => {
        expect(() => requireAuthWithRole(context, 'admin')).toThrow(InsufficientRoleError);
        try {
          requireAuthWithRole(context, 'admin');
        } catch (error) {
          expect(error).toBeInstanceOf(InsufficientRoleError);
          expect((error as InsufficientRoleError).statusCode).toBe(403);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should allow access when role is sufficient', () => {
    const sufficientRolePairArb = fc.tuple(userRoleArb, userRoleArb).filter(([userRole, requiredRole]) => {
      const roleHierarchy: Record<UserRole, number> = { admin: 3, staff: 2, client: 1 };
      return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
    });

    fc.assert(
      fc.property(sufficientRolePairArb, ([userRole, requiredRole]) => {
        expect(() => requireRole(userRole, requiredRole)).not.toThrow();
      }),
      { numRuns: 100 }
    );
  });
});


/**
 * **Feature: authentication-system, Property 21: Role-based permission checks**
 * **Validates: Requirements 7.5**
 */
describe('Role-Based Permission Checks Property', () => {
  it('should correctly identify admin has all permissions', () => {
    fc.assert(
      fc.property(userRoleArb, (requiredRole) => {
        expect(hasPermission('admin', requiredRole)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('should correctly identify staff has staff and client permissions', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('staff', 'client') as fc.Arbitrary<UserRole>,
        (requiredRole) => {
          expect(hasPermission('staff', requiredRole)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should correctly identify staff does not have admin permission', () => {
    fc.assert(
      fc.property(fc.constant('admin' as UserRole), () => {
        expect(hasPermission('staff', 'admin')).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it('should correctly identify client only has client permission', () => {
    fc.assert(
      fc.property(fc.constant('client' as UserRole), () => {
        expect(hasPermission('client', 'client')).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('should correctly identify client does not have staff or admin permissions', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('staff', 'admin') as fc.Arbitrary<UserRole>,
        (requiredRole) => {
          expect(hasPermission('client', requiredRole)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain role hierarchy: admin > staff > client', () => {
    fc.assert(
      fc.property(userRoleArb, userRoleArb, (role1, role2) => {
        const level1 = getRoleLevel(role1);
        const level2 = getRoleLevel(role2);
        if (level1 >= level2) {
          expect(hasPermission(role1, role2)).toBe(true);
        } else {
          expect(hasPermission(role1, role2)).toBe(false);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should return correct roles with permission for each minimum role', () => {
    fc.assert(
      fc.property(userRoleArb, (minimumRole) => {
        const rolesWithPermission = getRolesWithPermission(minimumRole);
        const minimumLevel = getRoleLevel(minimumRole);
        for (const role of rolesWithPermission) {
          expect(getRoleLevel(role)).toBeGreaterThanOrEqual(minimumLevel);
        }
        const allRoles: UserRole[] = ['admin', 'staff', 'client'];
        for (const role of allRoles) {
          if (getRoleLevel(role) >= minimumLevel) {
            expect(rolesWithPermission).toContain(role);
          }
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should have consistent hasPermission and getRoleLevel behavior', () => {
    fc.assert(
      fc.property(userRoleArb, userRoleArb, (userRole, requiredRole) => {
        const userLevel = getRoleLevel(userRole);
        const requiredLevel = getRoleLevel(requiredRole);
        expect(hasPermission(userRole, requiredRole)).toBe(userLevel >= requiredLevel);
      }),
      { numRuns: 100 }
    );
  });

  it('should correctly handle requireAuthWithRole for all role combinations', () => {
    fc.assert(
      fc.property(authenticatedContextArb, userRoleArb, (context, requiredRole) => {
        const userLevel = getRoleLevel(context.role);
        const requiredLevel = getRoleLevel(requiredRole);
        if (userLevel >= requiredLevel) {
          const result = requireAuthWithRole(context, requiredRole);
          expect(result).toBe(context);
        } else {
          expect(() => requireAuthWithRole(context, requiredRole)).toThrow(InsufficientRoleError);
        }
      }),
      { numRuns: 100 }
    );
  });
});
