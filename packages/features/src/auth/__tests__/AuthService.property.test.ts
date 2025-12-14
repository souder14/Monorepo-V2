/**
 * AuthService Property-Based Tests
 *
 * Property-based tests for authentication service functionality.
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { AuthService } from '../AuthService';
import type { IAuthRepository, UserWithAuth, OAuthAccount, ResetToken, CreateUserWithAuthInput, CreateOAuthAccountInput } from '../types';

/**
 * Create a mock AuthRepository for testing
 */
const createMockAuthRepository = (
  existingUsers: UserWithAuth[] = []
): IAuthRepository => ({
  findUserByEmail: async (email: string, tenantId?: string) => {
    return existingUsers.find(
      (u) => u.email === email && (!tenantId || u.tenantId === tenantId)
    ) ?? null;
  },
  findUserById: async (id: string) => {
    return existingUsers.find((u) => u.id === id) ?? null;
  },
  findUserByAuthUserId: async (authUserId: string) => {
    return existingUsers.find((u) => u.authUserId === authUserId) ?? null;
  },
  createUser: async (data: CreateUserWithAuthInput): Promise<UserWithAuth> => ({
    id: 'new-user-id',
    tenantId: data.tenantId,
    email: data.email,
    firstName: data.firstName ?? null,
    lastName: data.lastName ?? null,
    phone: data.phone ?? null,
    role: data.role ?? 'client',
    authUserId: null,
    passwordHash: data.passwordHash,
    emailVerified: null,
    isActive: true,
    profileImageUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: {
      id: data.tenantId,
      slug: 'test-tenant',
      businessName: 'Test Tenant',
    },
  }),
  updateUserPassword: async () => {},
  findOAuthAccount: async () => null,
  createOAuthAccount: async (data: CreateOAuthAccountInput): Promise<OAuthAccount> => ({
    id: 'new-oauth-id',
    ...data,
    accessToken: data.accessToken ?? null,
    refreshToken: data.refreshToken ?? null,
    expiresAt: data.expiresAt ?? null,
    tokenType: data.tokenType ?? null,
    scope: data.scope ?? null,
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
  linkOAuthAccount: async () => {},
  createResetToken: async () => {},
  findResetToken: async () => null,
  consumeResetToken: async () => null,
  performPasswordReset: async () => false,
  deleteResetToken: async () => {},
});


/**
 * **Feature: authentication-system, Property 1: Password hashing uses bcrypt with correct cost**
 * **Validates: Requirements 1.1, 5.4**
 *
 * For any password provided during user creation, the stored hash SHALL be a valid
 * bcrypt hash with a cost factor of at least 10, and the original password SHALL NOT
 * appear in the stored data.
 */
describe('Password Hashing Property', () => {
  // Arbitrary for valid passwords (8+ characters as per requirements)
  const validPasswordArb = fc.string({ minLength: 8, maxLength: 72 });

  it('should produce valid bcrypt hash with cost factor >= 10', async () => {
    const authService = new AuthService(createMockAuthRepository());

    await fc.assert(
      fc.asyncProperty(validPasswordArb, async (password) => {
        // Act: Hash the password
        const hash = await authService.hashPassword(password);

        // Assert: Hash should be valid bcrypt format
        // Bcrypt format: $2a$XX$... or $2b$XX$... where XX is the cost factor
        expect(hash).toMatch(/^\$2[aby]\$\d{2}\$/);

        // Extract and verify cost factor is at least 10
        const costMatch = hash.match(/^\$2[aby]\$(\d{2})\$/);
        expect(costMatch).not.toBeNull();
        const cost = parseInt(costMatch![1], 10);
        expect(cost).toBeGreaterThanOrEqual(10);
      }),
      { numRuns: 20 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 60000); // 60 second timeout for bcrypt operations

  it('should not contain the original password in the hash', async () => {
    const authService = new AuthService(createMockAuthRepository());

    await fc.assert(
      fc.asyncProperty(validPasswordArb, async (password) => {
        // Act: Hash the password
        const hash = await authService.hashPassword(password);

        // Assert: Original password should not appear in hash
        expect(hash).not.toContain(password);
      }),
      { numRuns: 20 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 60000); // 60 second timeout for bcrypt operations

  it('should produce different hashes for the same password (due to salt)', async () => {
    const authService = new AuthService(createMockAuthRepository());

    await fc.assert(
      fc.asyncProperty(validPasswordArb, async (password) => {
        // Act: Hash the same password twice
        const hash1 = await authService.hashPassword(password);
        const hash2 = await authService.hashPassword(password);

        // Assert: Hashes should be different (different salts)
        expect(hash1).not.toBe(hash2);
      }),
      { numRuns: 10 } // Fewer runs since we're hashing twice per iteration
    );
  }, 60000); // 60 second timeout for bcrypt operations

  it('should produce hashes of consistent length', async () => {
    const authService = new AuthService(createMockAuthRepository());

    await fc.assert(
      fc.asyncProperty(validPasswordArb, async (password) => {
        // Act: Hash the password
        const hash = await authService.hashPassword(password);

        // Assert: Bcrypt hashes are always 60 characters
        expect(hash.length).toBe(60);
      }),
      { numRuns: 20 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 60000); // 60 second timeout for bcrypt operations
});


/**
 * **Feature: authentication-system, Property 5: Credential verification round-trip**
 * **Validates: Requirements 2.1**
 *
 * For any user created with a known password, verifying credentials with the correct
 * email and password SHALL return a valid session token, and verifying with incorrect
 * credentials SHALL return null.
 */
describe('Credential Verification Round-Trip Property', () => {
  // Arbitrary for valid passwords (8+ characters as per requirements)
  const validPasswordArb = fc.string({ minLength: 8, maxLength: 72 });

  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  /**
   * Create a mock repository with a user that has a specific password hash
   */
  const createMockRepoWithUser = (
    email: string,
    passwordHash: string,
    tenantId: string,
    isActive: boolean = true
  ): IAuthRepository => {
    const user: UserWithAuth = {
      id: 'test-user-id',
      tenantId,
      email,
      firstName: 'Test',
      lastName: 'User',
      phone: null,
      role: 'client',
      authUserId: null,
      passwordHash,
      emailVerified: null,
      isActive,
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      tenant: {
        id: tenantId,
        slug: 'test-tenant',
        businessName: 'Test Tenant',
      },
    };

    return {
      ...createMockAuthRepository([user]),
      findUserByEmail: async (searchEmail: string, searchTenantId?: string) => {
        if (searchEmail === email && (!searchTenantId || searchTenantId === tenantId)) {
          return user;
        }
        return null;
      },
    };
  };

  it('should return AuthUser when credentials are correct', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (email, password, tenantId) => {
          // Arrange: Create a user with the hashed password
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(password);

          const mockRepo = createMockRepoWithUser(email, passwordHash, tenantId);
          const authServiceWithUser = new AuthService(mockRepo);

          // Act: Verify credentials with correct password
          const result = await authServiceWithUser.verifyCredentials(email, password, tenantId);

          // Assert: Should return valid AuthUser
          expect(result).not.toBeNull();
          expect(result!.email).toBe(email);
          expect(result!.tenantId).toBe(tenantId);
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should return null when password is incorrect', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        validPasswordArb,
        tenantIdArb,
        async (email, correctPassword, wrongPassword, tenantId) => {
          // Skip if passwords happen to be the same
          fc.pre(correctPassword !== wrongPassword);

          // Arrange: Create a user with the correct password hash
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(correctPassword);

          const mockRepo = createMockRepoWithUser(email, passwordHash, tenantId);
          const authServiceWithUser = new AuthService(mockRepo);

          // Act: Verify credentials with wrong password
          const result = await authServiceWithUser.verifyCredentials(email, wrongPassword, tenantId);

          // Assert: Should return null
          expect(result).toBeNull();
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should return null when email does not exist', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (existingEmail, nonExistingEmail, password, tenantId) => {
          // Skip if emails happen to be the same
          fc.pre(existingEmail !== nonExistingEmail);

          // Arrange: Create a user with the existing email
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(password);

          const mockRepo = createMockRepoWithUser(existingEmail, passwordHash, tenantId);
          const authServiceWithUser = new AuthService(mockRepo);

          // Act: Verify credentials with non-existing email
          const result = await authServiceWithUser.verifyCredentials(nonExistingEmail, password, tenantId);

          // Assert: Should return null
          expect(result).toBeNull();
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout
});


/**
 * **Feature: authentication-system, Property 3: Password length validation**
 * **Validates: Requirements 1.3**
 *
 * For any password string with length less than 8 characters, user creation
 * SHALL be rejected with a validation error.
 */
describe('Password Length Validation Property', () => {
  // Arbitrary for short passwords (less than 8 characters)
  const shortPasswordArb = fc.string({ minLength: 0, maxLength: 7 });

  // Arbitrary for valid passwords (8+ characters)
  const validPasswordArb = fc.string({ minLength: 8, maxLength: 72 });

  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  it('should reject passwords shorter than 8 characters', async () => {
    const authService = new AuthService(createMockAuthRepository());

    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        shortPasswordArb,
        tenantIdArb,
        async (email, shortPassword, tenantId) => {
          // Act & Assert: Creating user with short password should throw
          await expect(
            authService.createUser({
              email,
              password: shortPassword,
              tenantId,
            })
          ).rejects.toThrow('Password must be at least 8 characters');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept passwords with exactly 8 characters', async () => {
    const authService = new AuthService(createMockAuthRepository());

    // Arbitrary for exactly 8 character passwords
    const exactLengthPasswordArb = fc.string({ minLength: 8, maxLength: 8 });

    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        exactLengthPasswordArb,
        tenantIdArb,
        async (email, password, tenantId) => {
          // Act: Creating user with exactly 8 char password should succeed
          const result = await authService.createUser({
            email,
            password,
            tenantId,
          });

          // Assert: User should be created
          expect(result).toBeDefined();
          expect(result.email).toBe(email);
        }
      ),
      { numRuns: 20 } // Reduced due to bcrypt
    );
  }, 60000);

  it('should accept passwords longer than 8 characters', async () => {
    const authService = new AuthService(createMockAuthRepository());

    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (email, password, tenantId) => {
          // Act: Creating user with valid password should succeed
          const result = await authService.createUser({
            email,
            password,
            tenantId,
          });

          // Assert: User should be created
          expect(result).toBeDefined();
          expect(result.email).toBe(email);
        }
      ),
      { numRuns: 20 } // Reduced due to bcrypt
    );
  }, 60000);
});


/**
 * **Feature: authentication-system, Property 2: Duplicate email rejection**
 * **Validates: Requirements 1.2**
 *
 * For any tenant and email combination that already exists, attempting to create
 * a new user with the same email and tenant SHALL result in rejection.
 */
describe('Duplicate Email Rejection Property', () => {
  // Arbitrary for valid passwords (8+ characters)
  const validPasswordArb = fc.string({ minLength: 8, maxLength: 72 });

  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  /**
   * Create a mock repository with an existing user
   */
  const createMockRepoWithExistingUser = (
    existingEmail: string,
    existingTenantId: string
  ): IAuthRepository => {
    const existingUser: UserWithAuth = {
      id: 'existing-user-id',
      tenantId: existingTenantId,
      email: existingEmail,
      firstName: 'Existing',
      lastName: 'User',
      phone: null,
      role: 'client',
      authUserId: null,
      passwordHash: '$2a$10$hashedpassword',
      emailVerified: null,
      isActive: true,
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      tenant: {
        id: existingTenantId,
        slug: 'existing-tenant',
        businessName: 'Existing Tenant',
      },
    };

    return {
      ...createMockAuthRepository([existingUser]),
      findUserByEmail: async (searchEmail: string, searchTenantId?: string) => {
        if (searchEmail === existingEmail && (!searchTenantId || searchTenantId === existingTenantId)) {
          return existingUser;
        }
        return null;
      },
    };
  };

  it('should reject duplicate email within the same tenant', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (email, password, tenantId) => {
          // Arrange: Create repo with existing user
          const mockRepo = createMockRepoWithExistingUser(email, tenantId);
          const authService = new AuthService(mockRepo);

          // Act & Assert: Creating user with same email in same tenant should throw
          await expect(
            authService.createUser({
              email,
              password,
              tenantId,
            })
          ).rejects.toThrow('An account with this email already exists');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should allow same email in different tenant', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        tenantIdArb,
        async (email, password, existingTenantId, newTenantId) => {
          // Skip if tenant IDs happen to be the same
          fc.pre(existingTenantId !== newTenantId);

          // Arrange: Create repo with existing user in different tenant
          const mockRepo = createMockRepoWithExistingUser(email, existingTenantId);
          const authService = new AuthService(mockRepo);

          // Act: Creating user with same email in different tenant should succeed
          const result = await authService.createUser({
            email,
            password,
            tenantId: newTenantId,
          });

          // Assert: User should be created
          expect(result).toBeDefined();
          expect(result.email).toBe(email);
          expect(result.tenantId).toBe(newTenantId);
        }
      ),
      { numRuns: 20 } // Reduced due to bcrypt
    );
  }, 60000);
});


/**
 * **Feature: authentication-system, Property 4: User-tenant association**
 * **Validates: Requirements 1.4**
 *
 * For any user created through signup, the user's tenantId SHALL match the
 * tenant context provided during signup.
 */
describe('User-Tenant Association Property', () => {
  // Arbitrary for valid passwords (8+ characters)
  const validPasswordArb = fc.string({ minLength: 8, maxLength: 72 });

  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  // Arbitrary for optional user data
  const optionalNameArb = fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined });

  // Arbitrary for user roles
  const roleArb = fc.constantFrom('admin', 'staff', 'client') as fc.Arbitrary<'admin' | 'staff' | 'client'>;

  it('should create user with the provided tenantId', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (email, password, tenantId) => {
          // Arrange
          const authService = new AuthService(createMockAuthRepository());

          // Act: Create user with specific tenant
          const result = await authService.createUser({
            email,
            password,
            tenantId,
          });

          // Assert: User's tenantId should match the provided tenantId
          expect(result.tenantId).toBe(tenantId);
        }
      ),
      { numRuns: 20 } // Reduced due to bcrypt
    );
  }, 60000);

  it('should preserve tenant association with optional user data', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        optionalNameArb,
        optionalNameArb,
        roleArb,
        async (email, password, tenantId, firstName, lastName, role) => {
          // Arrange
          const authService = new AuthService(createMockAuthRepository());

          // Act: Create user with all optional fields
          const result = await authService.createUser({
            email,
            password,
            tenantId,
            firstName,
            lastName,
            role,
          });

          // Assert: User's tenantId should still match
          expect(result.tenantId).toBe(tenantId);
          // Also verify other fields are preserved
          if (firstName !== undefined) {
            expect(result.firstName).toBe(firstName);
          }
          if (lastName !== undefined) {
            expect(result.lastName).toBe(lastName);
          }
          expect(result.role).toBe(role);
        }
      ),
      { numRuns: 20 } // Reduced due to bcrypt
    );
  }, 60000);

  it('should associate user with correct tenant slug and name', async () => {
    // Custom mock that returns specific tenant data
    const createMockRepoWithTenantData = (
      tenantId: string,
      tenantSlug: string,
      tenantName: string
    ): IAuthRepository => ({
      ...createMockAuthRepository(),
      createUser: async (data: CreateUserWithAuthInput): Promise<UserWithAuth> => ({
        id: 'new-user-id',
        tenantId: data.tenantId,
        email: data.email,
        firstName: data.firstName ?? null,
        lastName: data.lastName ?? null,
        phone: data.phone ?? null,
        role: data.role ?? 'client',
        authUserId: null,
        passwordHash: data.passwordHash,
        emailVerified: null,
        isActive: true,
        profileImageUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        tenant: {
          id: tenantId,
          slug: tenantSlug,
          businessName: tenantName,
        },
      }),
    });

    // Arbitrary for tenant slugs (lowercase alphanumeric with hyphens)
    const tenantSlugArb = fc.string({ minLength: 3, maxLength: 30 })
      .filter(s => /^[a-z0-9-]+$/.test(s));

    // Arbitrary for tenant names
    const tenantNameArb = fc.string({ minLength: 1, maxLength: 100 });

    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        tenantSlugArb,
        tenantNameArb,
        async (email, password, tenantId, tenantSlug, tenantName) => {
          // Arrange
          const mockRepo = createMockRepoWithTenantData(tenantId, tenantSlug, tenantName);
          const authService = new AuthService(mockRepo);

          // Act: Create user
          const result = await authService.createUser({
            email,
            password,
            tenantId,
          });

          // Assert: User should have correct tenant context
          expect(result.tenantId).toBe(tenantId);
          expect(result.tenantSlug).toBe(tenantSlug);
          expect(result.tenantName).toBe(tenantName);
        }
      ),
      { numRuns: 20 } // Reduced due to bcrypt
    );
  }, 60000);
});

/**
 * **Feature: authentication-system, Property 6: Invalid credentials return generic error**
 * **Validates: Requirements 2.2**
 *
 * For any login attempt with invalid credentials (wrong email OR wrong password),
 * the error response SHALL be identical, not revealing which field was incorrect.
 */
describe('Invalid Credentials Generic Error Property', () => {
  // Arbitrary for valid passwords (8+ characters)
  const validPasswordArb = fc.string({ minLength: 8, maxLength: 72 });

  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  /**
   * Create a mock repository with a user that has a specific password hash
   */
  const createMockRepoWithUser = (
    email: string,
    passwordHash: string,
    tenantId: string,
    isActive: boolean = true
  ): IAuthRepository => {
    const user: UserWithAuth = {
      id: 'test-user-id',
      tenantId,
      email,
      firstName: 'Test',
      lastName: 'User',
      phone: null,
      role: 'client',
      authUserId: null,
      passwordHash,
      emailVerified: null,
      isActive,
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      tenant: {
        id: tenantId,
        slug: 'test-tenant',
        businessName: 'Test Tenant',
      },
    };

    return {
      ...createMockAuthRepository([user]),
      findUserByEmail: async (searchEmail: string, searchTenantId?: string) => {
        if (searchEmail === email && (!searchTenantId || searchTenantId === tenantId)) {
          return user;
        }
        return null;
      },
    };
  };

  it('should return null for wrong email (same as wrong password)', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (correctEmail, wrongEmail, password, tenantId) => {
          // Skip if emails happen to be the same
          fc.pre(correctEmail !== wrongEmail);

          // Arrange: Create a user with correct email and password
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(password);

          const mockRepo = createMockRepoWithUser(correctEmail, passwordHash, tenantId);
          const authServiceWithUser = new AuthService(mockRepo);

          // Act: Try to verify with wrong email but correct password
          const resultWrongEmail = await authServiceWithUser.verifyCredentials(wrongEmail, password, tenantId);

          // Also try with correct email but wrong password
          const resultWrongPassword = await authServiceWithUser.verifyCredentials(correctEmail, 'wrongpassword', tenantId);

          // Assert: Both should return null (generic failure)
          expect(resultWrongEmail).toBeNull();
          expect(resultWrongPassword).toBeNull();
          
          // The key property: both failures return the same result (null)
          // This ensures no information leakage about which field was incorrect
          expect(resultWrongEmail).toBe(resultWrongPassword);
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should return null for non-existent email (same as wrong password)', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        validPasswordArb,
        tenantIdArb,
        async (email, correctPassword, wrongPassword, tenantId) => {
          // Skip if passwords happen to be the same
          fc.pre(correctPassword !== wrongPassword);

          // Arrange: Create a user with correct credentials
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(correctPassword);

          const mockRepo = createMockRepoWithUser(email, passwordHash, tenantId);
          const authServiceWithUser = new AuthService(mockRepo);

          // Act: Try with non-existent email
          const resultNonExistentEmail = await authServiceWithUser.verifyCredentials('nonexistent@example.com', correctPassword, tenantId);

          // Also try with correct email but wrong password
          const resultWrongPassword = await authServiceWithUser.verifyCredentials(email, wrongPassword, tenantId);

          // Assert: Both should return null (generic failure)
          expect(resultNonExistentEmail).toBeNull();
          expect(resultWrongPassword).toBeNull();
          
          // The key property: both failures return the same result (null)
          expect(resultNonExistentEmail).toBe(resultWrongPassword);
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should return null for empty credentials (same as other failures)', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (email, password, tenantId) => {
          // Arrange: Create a user with valid credentials
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(password);

          const mockRepo = createMockRepoWithUser(email, passwordHash, tenantId);
          const authServiceWithUser = new AuthService(mockRepo);

          // Act: Try with empty email and empty password
          const resultEmptyEmail = await authServiceWithUser.verifyCredentials('', password, tenantId);
          const resultEmptyPassword = await authServiceWithUser.verifyCredentials(email, '', tenantId);
          const resultWrongPassword = await authServiceWithUser.verifyCredentials(email, 'wrongpassword', tenantId);

          // Assert: All should return null (generic failure)
          expect(resultEmptyEmail).toBeNull();
          expect(resultEmptyPassword).toBeNull();
          expect(resultWrongPassword).toBeNull();
          
          // The key property: all failures return the same result (null)
          expect(resultEmptyEmail).toBe(resultEmptyPassword);
          expect(resultEmptyPassword).toBe(resultWrongPassword);
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout
});

/**
 * **Feature: authentication-system, Property 8: Inactive account rejection**
 * **Validates: Requirements 2.5**
 *
 * For any user with isActive set to false, credential verification SHALL fail
 * regardless of correct password.
 */
describe('Inactive Account Rejection Property', () => {
  // Arbitrary for valid passwords (8+ characters)
  const validPasswordArb = fc.string({ minLength: 8, maxLength: 72 });

  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  /**
   * Create a mock repository with a user that has a specific active status
   */
  const createMockRepoWithUserStatus = (
    email: string,
    passwordHash: string,
    tenantId: string,
    isActive: boolean
  ): IAuthRepository => {
    const user: UserWithAuth = {
      id: 'test-user-id',
      tenantId,
      email,
      firstName: 'Test',
      lastName: 'User',
      phone: null,
      role: 'client',
      authUserId: null,
      passwordHash,
      emailVerified: null,
      isActive,
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      tenant: {
        id: tenantId,
        slug: 'test-tenant',
        businessName: 'Test Tenant',
      },
    };

    return {
      ...createMockAuthRepository([user]),
      findUserByEmail: async (searchEmail: string, searchTenantId?: string) => {
        if (searchEmail === email && (!searchTenantId || searchTenantId === tenantId)) {
          return user;
        }
        return null;
      },
    };
  };

  it('should reject inactive accounts even with correct credentials', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (email, password, tenantId) => {
          // Arrange: Create an inactive user with correct credentials
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(password);

          const mockRepoInactive = createMockRepoWithUserStatus(email, passwordHash, tenantId, false);
          const authServiceInactive = new AuthService(mockRepoInactive);

          // Act: Try to verify credentials for inactive user
          const resultInactive = await authServiceInactive.verifyCredentials(email, password, tenantId);

          // Assert: Should return null even with correct credentials
          expect(resultInactive).toBeNull();
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should allow active accounts with correct credentials', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (email, password, tenantId) => {
          // Arrange: Create an active user with correct credentials
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(password);

          const mockRepoActive = createMockRepoWithUserStatus(email, passwordHash, tenantId, true);
          const authServiceActive = new AuthService(mockRepoActive);

          // Act: Try to verify credentials for active user
          const resultActive = await authServiceActive.verifyCredentials(email, password, tenantId);

          // Assert: Should return valid AuthUser
          expect(resultActive).not.toBeNull();
          expect(resultActive!.email).toBe(email);
          expect(resultActive!.tenantId).toBe(tenantId);
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should treat inactive accounts same as wrong credentials (no information leakage)', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (email, password, tenantId) => {
          // Arrange: Create an inactive user and also test with wrong password
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(password);

          const mockRepoInactive = createMockRepoWithUserStatus(email, passwordHash, tenantId, false);
          const authServiceInactive = new AuthService(mockRepoInactive);

          const mockRepoActive = createMockRepoWithUserStatus(email, passwordHash, tenantId, true);
          const authServiceActive = new AuthService(mockRepoActive);

          // Act: Try inactive account vs wrong password on active account
          const resultInactive = await authServiceInactive.verifyCredentials(email, password, tenantId);
          const resultWrongPassword = await authServiceActive.verifyCredentials(email, 'wrongpassword', tenantId);

          // Assert: Both should return null (no information leakage about account status)
          expect(resultInactive).toBeNull();
          expect(resultWrongPassword).toBeNull();
          expect(resultInactive).toBe(resultWrongPassword);
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout
});
/**
 * **Feature: authentication-system, Property 7: Session contains complete user/tenant/role data**
 * **Validates: Requirements 2.3, 6.1, 6.4**
 *
 * For any successful authentication, the resulting session SHALL contain:
 * user ID, email, firstName, lastName, role, tenantId, tenantSlug, and tenantName.
 */
describe('Session Content Property', () => {
  // Arbitrary for valid passwords (8+ characters)
  const validPasswordArb = fc.string({ minLength: 8, maxLength: 72 });

  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  // Arbitrary for user names (can be null)
  const optionalNameArb = fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null });

  // Arbitrary for user roles
  const roleArb = fc.constantFrom('admin', 'staff', 'client') as fc.Arbitrary<'admin' | 'staff' | 'client'>;

  // Arbitrary for tenant slugs (lowercase alphanumeric with hyphens)
  const tenantSlugArb = fc.string({ minLength: 3, maxLength: 30 })
    .filter(s => /^[a-z0-9-]+$/.test(s));

  // Arbitrary for tenant names
  const tenantNameArb = fc.string({ minLength: 1, maxLength: 100 });

  /**
   * Create a mock repository with a user that has complete tenant data
   */
  const createMockRepoWithCompleteUser = (
    email: string,
    passwordHash: string,
    tenantId: string,
    firstName: string | null,
    lastName: string | null,
    role: 'admin' | 'staff' | 'client',
    tenantSlug: string,
    tenantName: string
  ): IAuthRepository => {
    const user: UserWithAuth = {
      id: 'test-user-id',
      tenantId,
      email,
      firstName,
      lastName,
      phone: null,
      role,
      authUserId: null,
      passwordHash,
      emailVerified: null,
      isActive: true,
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      tenant: {
        id: tenantId,
        slug: tenantSlug,
        businessName: tenantName,
      },
    };

    return {
      ...createMockAuthRepository([user]),
      findUserByEmail: async (searchEmail: string, searchTenantId?: string) => {
        if (searchEmail === email && (!searchTenantId || searchTenantId === tenantId)) {
          return user;
        }
        return null;
      },
    };
  };

  it('should return complete user/tenant/role data on successful authentication', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        optionalNameArb,
        optionalNameArb,
        roleArb,
        tenantSlugArb,
        tenantNameArb,
        async (email, password, tenantId, firstName, lastName, role, tenantSlug, tenantName) => {
          // Arrange: Create a user with complete data
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(password);

          const mockRepo = createMockRepoWithCompleteUser(
            email,
            passwordHash,
            tenantId,
            firstName,
            lastName,
            role,
            tenantSlug,
            tenantName
          );
          const authServiceWithUser = new AuthService(mockRepo);

          // Act: Verify credentials
          const result = await authServiceWithUser.verifyCredentials(email, password, tenantId);

          // Assert: Result should contain all required session data
          expect(result).not.toBeNull();
          
          // Verify all required fields are present (Requirements 2.3, 6.1, 6.4)
          expect(result!.id).toBe('test-user-id');
          expect(result!.email).toBe(email);
          expect(result!.firstName).toBe(firstName);
          expect(result!.lastName).toBe(lastName);
          expect(result!.role).toBe(role);
          expect(result!.tenantId).toBe(tenantId);
          expect(result!.tenantSlug).toBe(tenantSlug);
          expect(result!.tenantName).toBe(tenantName);
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should include all required fields even when optional fields are null', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        roleArb,
        tenantSlugArb,
        tenantNameArb,
        async (email, password, tenantId, role, tenantSlug, tenantName) => {
          // Arrange: Create a user with null optional fields
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(password);

          const mockRepo = createMockRepoWithCompleteUser(
            email,
            passwordHash,
            tenantId,
            null, // firstName is null
            null, // lastName is null
            role,
            tenantSlug,
            tenantName
          );
          const authServiceWithUser = new AuthService(mockRepo);

          // Act: Verify credentials
          const result = await authServiceWithUser.verifyCredentials(email, password, tenantId);

          // Assert: Result should still contain all required fields
          expect(result).not.toBeNull();
          
          // Required fields should always be present
          expect(result!.id).toBeDefined();
          expect(result!.email).toBe(email);
          expect(result!.role).toBe(role);
          expect(result!.tenantId).toBe(tenantId);
          expect(result!.tenantSlug).toBe(tenantSlug);
          expect(result!.tenantName).toBe(tenantName);
          
          // Optional fields can be null but should be explicitly set
          expect(result!.firstName).toBeNull();
          expect(result!.lastName).toBeNull();
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should not include sensitive data in session result', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        roleArb,
        tenantSlugArb,
        tenantNameArb,
        async (email, password, tenantId, role, tenantSlug, tenantName) => {
          // Arrange: Create a user
          const authService = new AuthService(createMockAuthRepository());
          const passwordHash = await authService.hashPassword(password);

          const mockRepo = createMockRepoWithCompleteUser(
            email,
            passwordHash,
            tenantId,
            'Test',
            'User',
            role,
            tenantSlug,
            tenantName
          );
          const authServiceWithUser = new AuthService(mockRepo);

          // Act: Verify credentials
          const result = await authServiceWithUser.verifyCredentials(email, password, tenantId);

          // Assert: Result should not contain sensitive data (Requirement 8.5)
          expect(result).not.toBeNull();
          
          // Convert to any to check for sensitive fields
          const resultAny = result as any;
          
          // Should not contain password hash or other sensitive data
          expect(resultAny.passwordHash).toBeUndefined();
          expect(resultAny.authUserId).toBeUndefined();
          expect(resultAny.createdAt).toBeUndefined();
          expect(resultAny.updatedAt).toBeUndefined();
          expect(resultAny.emailVerified).toBeUndefined();
          expect(resultAny.phone).toBeUndefined();
          expect(resultAny.profileImageUrl).toBeUndefined();
          expect(resultAny.isActive).toBeUndefined();
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout
});

/**
 * **Feature: authentication-system, Property 10: Reset token generation with expiration**
 * **Validates: Requirements 4.1**
 *
 * For any password reset request, the generated token SHALL have an expiration
 * time in the future (within 1 hour).
 */
describe('Reset Token Generation Property', () => {
  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  /**
   * Create a mock repository that tracks reset token creation
   */
  const createMockRepoWithTokenTracking = (
    userExists: boolean = true,
    email?: string,
    tenantId?: string
  ): { repo: IAuthRepository; createdTokens: Array<{ userId: string; token: string; expiresAt: Date }> } => {
    const createdTokens: Array<{ userId: string; token: string; expiresAt: Date }> = [];

    const user: UserWithAuth | null = userExists && email && tenantId ? {
      id: 'test-user-id',
      tenantId,
      email,
      firstName: 'Test',
      lastName: 'User',
      phone: null,
      role: 'client',
      authUserId: null,
      passwordHash: '$2a$10$hashedpassword',
      emailVerified: null,
      isActive: true,
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      tenant: {
        id: tenantId,
        slug: 'test-tenant',
        businessName: 'Test Tenant',
      },
    } : null;

    const repo: IAuthRepository = {
      ...createMockAuthRepository(user ? [user] : []),
      findUserByEmail: async (searchEmail: string, searchTenantId?: string) => {
        if (user && searchEmail === email && (!searchTenantId || searchTenantId === tenantId)) {
          return user;
        }
        return null;
      },
      createResetToken: async (userId: string, token: string, expiresAt: Date) => {
        createdTokens.push({ userId, token, expiresAt });
      },
    };

    return { repo, createdTokens };
  };

  it('should generate tokens with expiration time in the future', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        tenantIdArb,
        async (email, tenantId) => {
          // Arrange: Create service with user that exists
          const { repo, createdTokens } = createMockRepoWithTokenTracking(true, email, tenantId);
          const authService = new AuthService(repo);

          const beforeGeneration = new Date();

          // Act: Generate reset token
          const token = await authService.generateResetToken(email, tenantId);

          const afterGeneration = new Date();

          // Assert: Token should be generated
          expect(token).toBeDefined();
          expect(typeof token).toBe('string');
          expect(token.length).toBeGreaterThan(0);

          // Should have created exactly one token
          expect(createdTokens).toHaveLength(1);

          const createdToken = createdTokens[0];
          
          // Token expiration should be in the future (within 1 hour)
          expect(createdToken.expiresAt.getTime()).toBeGreaterThan(beforeGeneration.getTime());
          expect(createdToken.expiresAt.getTime()).toBeLessThanOrEqual(afterGeneration.getTime() + 60 * 60 * 1000); // 1 hour
          
          // Token should be the one returned
          expect(createdToken.token).toBe(token);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should generate tokens with approximately 1 hour expiration', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        tenantIdArb,
        async (email, tenantId) => {
          // Arrange: Create service with user that exists
          const { repo, createdTokens } = createMockRepoWithTokenTracking(true, email, tenantId);
          const authService = new AuthService(repo);

          const beforeGeneration = new Date();

          // Act: Generate reset token
          await authService.generateResetToken(email, tenantId);

          const afterGeneration = new Date();

          // Assert: Should have created exactly one token
          expect(createdTokens).toHaveLength(1);

          const createdToken = createdTokens[0];
          
          // Expiration should be approximately 1 hour from now (within a reasonable margin)
          const expectedExpiration = beforeGeneration.getTime() + 60 * 60 * 1000; // 1 hour
          const actualExpiration = createdToken.expiresAt.getTime();
          
          // Should be within 1 second of expected (accounting for execution time)
          expect(Math.abs(actualExpiration - expectedExpiration)).toBeLessThan(1000);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return token even when user does not exist (enumeration prevention)', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        tenantIdArb,
        async (email, tenantId) => {
          // Arrange: Create service with no users
          const { repo, createdTokens } = createMockRepoWithTokenTracking(false);
          const authService = new AuthService(repo);

          // Act: Generate reset token for non-existent user
          const token = await authService.generateResetToken(email, tenantId);

          // Assert: Should still return a token (for enumeration prevention)
          expect(token).toBeDefined();
          expect(typeof token).toBe('string');
          expect(token.length).toBeGreaterThan(0);

          // But should not have created any tokens in the database
          expect(createdTokens).toHaveLength(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});
/**
 * **Feature: authentication-system, Property 16: Token entropy**
 * **Validates: Requirements 5.5**
 *
 * For any set of generated tokens (reset tokens, etc.), each token SHALL have
 * at least 128 bits of entropy and no two tokens SHALL be identical.
 */
describe('Token Entropy Property', () => {
  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  /**
   * Create a mock repository that tracks reset token creation
   */
  const createMockRepoWithTokenTracking = (
    userExists: boolean = true,
    email?: string,
    tenantId?: string
  ): { repo: IAuthRepository; createdTokens: Array<{ userId: string; token: string; expiresAt: Date }> } => {
    const createdTokens: Array<{ userId: string; token: string; expiresAt: Date }> = [];

    const user: UserWithAuth | null = userExists && email && tenantId ? {
      id: 'test-user-id',
      tenantId,
      email,
      firstName: 'Test',
      lastName: 'User',
      phone: null,
      role: 'client',
      authUserId: null,
      passwordHash: '$2a$10$hashedpassword',
      emailVerified: null,
      isActive: true,
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      tenant: {
        id: tenantId,
        slug: 'test-tenant',
        businessName: 'Test Tenant',
      },
    } : null;

    const repo: IAuthRepository = {
      ...createMockAuthRepository(user ? [user] : []),
      findUserByEmail: async (searchEmail: string, searchTenantId?: string) => {
        if (user && searchEmail === email && (!searchTenantId || searchTenantId === tenantId)) {
          return user;
        }
        return null;
      },
      createResetToken: async (userId: string, token: string, expiresAt: Date) => {
        createdTokens.push({ userId, token, expiresAt });
      },
    };

    return { repo, createdTokens };
  };

  it('should generate tokens with at least 128 bits of entropy', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        tenantIdArb,
        async (email, tenantId) => {
          // Arrange: Create service with user that exists
          const { repo, createdTokens } = createMockRepoWithTokenTracking(true, email, tenantId);
          const authService = new AuthService(repo);

          // Act: Generate reset token
          const token = await authService.generateResetToken(email, tenantId);

          // Assert: Token should have at least 128 bits of entropy
          // 32 bytes = 256 bits, hex encoded = 64 characters
          // This is well above the 128 bit minimum requirement
          expect(token.length).toBeGreaterThanOrEqual(64);
          
          // Token should be hex encoded (only contain 0-9, a-f)
          expect(token).toMatch(/^[0-9a-f]+$/);
          
          // Should have created exactly one token
          expect(createdTokens).toHaveLength(1);
          expect(createdTokens[0].token).toBe(token);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should generate unique tokens (no duplicates)', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        tenantIdArb,
        fc.integer({ min: 2, max: 10 }), // Generate between 2-10 tokens
        async (email, tenantId, numTokens) => {
          // Arrange: Create service with user that exists
          const { repo } = createMockRepoWithTokenTracking(true, email, tenantId);
          const authService = new AuthService(repo);

          // Act: Generate multiple tokens
          const tokens: string[] = [];
          for (let i = 0; i < numTokens; i++) {
            const token = await authService.generateResetToken(email, tenantId);
            tokens.push(token);
          }

          // Assert: All tokens should be unique
          const uniqueTokens = new Set(tokens);
          expect(uniqueTokens.size).toBe(tokens.length);
          
          // Each token should have sufficient entropy (64+ hex chars)
          tokens.forEach(token => {
            expect(token.length).toBeGreaterThanOrEqual(64);
            expect(token).toMatch(/^[0-9a-f]+$/);
          });
        }
      ),
      { numRuns: 50 } // Reduced runs since we're generating multiple tokens per run
    );
  });

  it('should generate tokens with high entropy distribution', async () => {
    // This test verifies that tokens have good entropy by checking character distribution
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        tenantIdArb,
        async (email, tenantId) => {
          // Arrange: Create service with user that exists
          const { repo } = createMockRepoWithTokenTracking(true, email, tenantId);
          const authService = new AuthService(repo);

          // Act: Generate a token
          const token = await authService.generateResetToken(email, tenantId);

          // Assert: Token should have good character distribution
          // Count occurrences of each hex character
          const charCounts: Record<string, number> = {};
          for (const char of token) {
            charCounts[char] = (charCounts[char] || 0) + 1;
          }

          // Should use multiple different hex characters (good entropy)
          const uniqueChars = Object.keys(charCounts);
          expect(uniqueChars.length).toBeGreaterThan(4); // Should use more than 4 different hex chars
          
          // No single character should dominate the token (would indicate poor entropy)
          const maxCount = Math.max(...Object.values(charCounts));
          const tokenLength = token.length;
          expect(maxCount / tokenLength).toBeLessThan(0.5); // No char should be >50% of token
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should generate different tokens for same user on multiple requests', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        tenantIdArb,
        async (email, tenantId) => {
          // Arrange: Create service with user that exists
          const { repo } = createMockRepoWithTokenTracking(true, email, tenantId);
          const authService = new AuthService(repo);

          // Act: Generate two tokens for the same user
          const token1 = await authService.generateResetToken(email, tenantId);
          const token2 = await authService.generateResetToken(email, tenantId);

          // Assert: Tokens should be different (high entropy ensures uniqueness)
          expect(token1).not.toBe(token2);
          expect(token1.length).toBe(token2.length);
          
          // Both should be valid hex strings
          expect(token1).toMatch(/^[0-9a-f]+$/);
          expect(token2).toMatch(/^[0-9a-f]+$/);
        }
      ),
      { numRuns: 100 }
    );
  });
});
/**
 * **Feature: authentication-system, Property 11: Reset enumeration prevention**
 * **Validates: Requirements 4.2**
 *
 * For any password reset request, the response SHALL be identical regardless
 * of whether the email exists in the system.
 */
describe('Reset Enumeration Prevention Property', () => {
  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  /**
   * Create a mock repository that tracks reset token creation
   */
  const createMockRepoWithTokenTracking = (
    existingUsers: UserWithAuth[] = []
  ): { repo: IAuthRepository; createdTokens: Array<{ userId: string; token: string; expiresAt: Date }> } => {
    const createdTokens: Array<{ userId: string; token: string; expiresAt: Date }> = [];

    const repo: IAuthRepository = {
      ...createMockAuthRepository(existingUsers),
      findUserByEmail: async (searchEmail: string, searchTenantId?: string) => {
        return existingUsers.find(
          (u) => u.email === searchEmail && (!searchTenantId || u.tenantId === searchTenantId)
        ) ?? null;
      },
      createResetToken: async (userId: string, token: string, expiresAt: Date) => {
        createdTokens.push({ userId, token, expiresAt });
      },
    };

    return { repo, createdTokens };
  };

  /**
   * Create a test user
   */
  const createTestUser = (email: string, tenantId: string): UserWithAuth => ({
    id: 'test-user-id',
    tenantId,
    email,
    firstName: 'Test',
    lastName: 'User',
    phone: null,
    role: 'client',
    authUserId: null,
    passwordHash: '$2a$10$hashedpassword',
    emailVerified: null,
    isActive: true,
    profileImageUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: {
      id: tenantId,
      slug: 'test-tenant',
      businessName: 'Test Tenant',
    },
  });

  it('should return identical response for existing and non-existing emails', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validEmailArb,
        tenantIdArb,
        async (existingEmail, nonExistingEmail, tenantId) => {
          // Skip if emails happen to be the same
          fc.pre(existingEmail !== nonExistingEmail);

          // Arrange: Create repo with one existing user
          const existingUser = createTestUser(existingEmail, tenantId);
          const { repo: repoWithUser, createdTokens: tokensWithUser } = createMockRepoWithTokenTracking([existingUser]);
          const { repo: repoWithoutUser, createdTokens: tokensWithoutUser } = createMockRepoWithTokenTracking([]);

          const authServiceWithUser = new AuthService(repoWithUser);
          const authServiceWithoutUser = new AuthService(repoWithoutUser);

          // Act: Generate reset tokens for both existing and non-existing emails
          const tokenForExistingEmail = await authServiceWithUser.generateResetToken(existingEmail, tenantId);
          const tokenForNonExistingEmail = await authServiceWithoutUser.generateResetToken(nonExistingEmail, tenantId);

          // Assert: Both should return a token (identical response format)
          expect(tokenForExistingEmail).toBeDefined();
          expect(tokenForNonExistingEmail).toBeDefined();
          expect(typeof tokenForExistingEmail).toBe('string');
          expect(typeof tokenForNonExistingEmail).toBe('string');
          expect(tokenForExistingEmail.length).toBeGreaterThan(0);
          expect(tokenForNonExistingEmail.length).toBeGreaterThan(0);

          // Both tokens should have the same format (hex strings of same length)
          expect(tokenForExistingEmail).toMatch(/^[0-9a-f]+$/);
          expect(tokenForNonExistingEmail).toMatch(/^[0-9a-f]+$/);
          expect(tokenForExistingEmail.length).toBe(tokenForNonExistingEmail.length);

          // However, only the existing user should have a token stored in the database
          expect(tokensWithUser).toHaveLength(1);
          expect(tokensWithoutUser).toHaveLength(0);

          // The stored token should match the returned token for existing user
          expect(tokensWithUser[0].token).toBe(tokenForExistingEmail);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return different tokens but same response structure for repeated requests', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validEmailArb,
        tenantIdArb,
        async (existingEmail, nonExistingEmail, tenantId) => {
          // Skip if emails happen to be the same
          fc.pre(existingEmail !== nonExistingEmail);

          // Arrange: Create repo with one existing user
          const existingUser = createTestUser(existingEmail, tenantId);
          const { repo: repoWithUser } = createMockRepoWithTokenTracking([existingUser]);
          const { repo: repoWithoutUser } = createMockRepoWithTokenTracking([]);

          const authServiceWithUser = new AuthService(repoWithUser);
          const authServiceWithoutUser = new AuthService(repoWithoutUser);

          // Act: Generate multiple reset tokens for both scenarios
          const tokensForExisting = await Promise.all([
            authServiceWithUser.generateResetToken(existingEmail, tenantId),
            authServiceWithUser.generateResetToken(existingEmail, tenantId),
          ]);

          const tokensForNonExisting = await Promise.all([
            authServiceWithoutUser.generateResetToken(nonExistingEmail, tenantId),
            authServiceWithoutUser.generateResetToken(nonExistingEmail, tenantId),
          ]);

          // Assert: All tokens should be different (high entropy)
          expect(tokensForExisting[0]).not.toBe(tokensForExisting[1]);
          expect(tokensForNonExisting[0]).not.toBe(tokensForNonExisting[1]);

          // But all should have the same structure and format
          const allTokens = [...tokensForExisting, ...tokensForNonExisting];
          allTokens.forEach(token => {
            expect(token).toBeDefined();
            expect(typeof token).toBe('string');
            expect(token).toMatch(/^[0-9a-f]+$/);
            expect(token.length).toBeGreaterThan(0);
          });

          // All tokens should have the same length
          const lengths = allTokens.map(token => token.length);
          expect(new Set(lengths).size).toBe(1); // All lengths should be identical
        }
      ),
      { numRuns: 50 } // Reduced runs since we're generating multiple tokens per run
    );
  });

  it('should complete successfully for both existing and non-existing users', async () => {
    // This test verifies that both scenarios complete without errors
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validEmailArb,
        tenantIdArb,
        async (existingEmail, nonExistingEmail, tenantId) => {
          // Skip if emails happen to be the same
          fc.pre(existingEmail !== nonExistingEmail);

          // Arrange: Create repo with one existing user
          const existingUser = createTestUser(existingEmail, tenantId);
          const { repo: repoWithUser } = createMockRepoWithTokenTracking([existingUser]);
          const { repo: repoWithoutUser } = createMockRepoWithTokenTracking([]);

          const authServiceWithUser = new AuthService(repoWithUser);
          const authServiceWithoutUser = new AuthService(repoWithoutUser);

          // Act: Generate tokens for both scenarios
          const tokenForExisting = await authServiceWithUser.generateResetToken(existingEmail, tenantId);
          const tokenForNonExisting = await authServiceWithoutUser.generateResetToken(nonExistingEmail, tenantId);

          // Assert: Both operations should complete successfully and return valid tokens
          expect(tokenForExisting).toBeDefined();
          expect(tokenForNonExisting).toBeDefined();
          expect(typeof tokenForExisting).toBe('string');
          expect(typeof tokenForNonExisting).toBe('string');
          expect(tokenForExisting.length).toBeGreaterThan(0);
          expect(tokenForNonExisting.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return valid tokens for any email format (existing or not)', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        tenantIdArb,
        fc.boolean(), // Whether user exists or not
        async (email, tenantId, userExists) => {
          // Arrange: Create repo with or without user based on the boolean
          const users = userExists ? [createTestUser(email, tenantId)] : [];
          const { repo, createdTokens } = createMockRepoWithTokenTracking(users);
          const authService = new AuthService(repo);

          // Act: Generate reset token
          const token = await authService.generateResetToken(email, tenantId);

          // Assert: Should always return a valid token
          expect(token).toBeDefined();
          expect(typeof token).toBe('string');
          expect(token).toMatch(/^[0-9a-f]+$/);
          expect(token.length).toBeGreaterThan(0);

          // Database storage should match user existence
          if (userExists) {
            expect(createdTokens).toHaveLength(1);
            expect(createdTokens[0].token).toBe(token);
          } else {
            expect(createdTokens).toHaveLength(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
/**
 * **Feature: authentication-system, Property 12: Password reset round-trip**
 * **Validates: Requirements 4.4**
 *
 * For any valid reset token, using it to reset the password SHALL update the
 * password hash AND invalidate the token so it cannot be reused.
 */
describe('Password Reset Round-Trip Property', () => {
  // Arbitrary for valid passwords (8+ characters)
  const validPasswordArb = fc.string({ minLength: 8, maxLength: 72 });

  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  /**
   * Create a mock repository that tracks all operations
   */
  const createMockRepoWithFullTracking = (
    existingUsers: UserWithAuth[] = []
  ): {
    repo: IAuthRepository;
    createdTokens: Array<{ userId: string; token: string; expiresAt: Date }>;
    storedTokens: Map<string, { userId: string; token: string; expiresAt: Date }>;
    passwordUpdates: Array<{ userId: string; passwordHash: string }>;
    deletedTokens: string[];
  } => {
    const createdTokens: Array<{ userId: string; token: string; expiresAt: Date }> = [];
    const storedTokens = new Map<string, { userId: string; token: string; expiresAt: Date }>();
    const passwordUpdates: Array<{ userId: string; passwordHash: string }> = [];
    const deletedTokens: string[] = [];

    const repo: IAuthRepository = {
      ...createMockAuthRepository(existingUsers),
      findUserByEmail: async (searchEmail: string, searchTenantId?: string) => {
        return existingUsers.find(
          (u) => u.email === searchEmail && (!searchTenantId || u.tenantId === searchTenantId)
        ) ?? null;
      },
      findUserById: async (id: string) => {
        return existingUsers.find((u) => u.id === id) ?? null;
      },
      createResetToken: async (userId: string, token: string, expiresAt: Date) => {
        const tokenData = { userId, token, expiresAt };
        createdTokens.push(tokenData);
        storedTokens.set(token, tokenData);
      },
      findResetToken: async (token: string) => {
        const tokenData = storedTokens.get(token);
        if (!tokenData) return null;
        return {
          id: 'token-id',
          userId: tokenData.userId,
          token: tokenData.token,
          expiresAt: tokenData.expiresAt,
          createdAt: new Date(),
        };
      },
      deleteResetToken: async (token: string) => {
        storedTokens.delete(token);
        deletedTokens.push(token);
      },
      updateUserPassword: async (userId: string, passwordHash: string) => {
        passwordUpdates.push({ userId, passwordHash });
        // Update the user in our mock data
        const user = existingUsers.find(u => u.id === userId);
        if (user) {
          user.passwordHash = passwordHash;
        }
      },
      consumeResetToken: async (token: string) => {
        const tokenData = storedTokens.get(token);
        if (!tokenData) return null;
        
        // Remove token (consume it)
        storedTokens.delete(token);
        deletedTokens.push(token);
        
        return {
          id: 'token-id',
          userId: tokenData.userId,
          token: tokenData.token,
          expiresAt: tokenData.expiresAt,
          createdAt: new Date(),
        };
      },
      performPasswordReset: async (token: string, passwordHash: string) => {
        const tokenData = storedTokens.get(token);
        if (!tokenData) return false;
        
        // Check expiration
        if (tokenData.expiresAt < new Date()) {
          return false;
        }
        
        // Consume token
        storedTokens.delete(token);
        deletedTokens.push(token);
        
        // Update password
        passwordUpdates.push({ userId: tokenData.userId, passwordHash });
        const user = existingUsers.find(u => u.id === tokenData.userId);
        if (user) {
          user.passwordHash = passwordHash;
        }
        
        return true;
      },
    };

    return { repo, createdTokens, storedTokens, passwordUpdates, deletedTokens };
  };

  /**
   * Create a test user
   */
  const createTestUser = (email: string, tenantId: string, passwordHash: string = '$2a$10$oldhash'): UserWithAuth => ({
    id: 'test-user-id',
    tenantId,
    email,
    firstName: 'Test',
    lastName: 'User',
    phone: null,
    role: 'client',
    authUserId: null,
    passwordHash,
    emailVerified: null,
    isActive: true,
    profileImageUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: {
      id: tenantId,
      slug: 'test-tenant',
      businessName: 'Test Tenant',
    },
  });

  it('should update password hash and invalidate token on successful reset', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        validPasswordArb,
        tenantIdArb,
        async (email, oldPassword, newPassword, tenantId) => {
          // Skip if passwords happen to be the same
          fc.pre(oldPassword !== newPassword);

          // Arrange: Create user with old password
          const authService = new AuthService(createMockAuthRepository());
          const oldPasswordHash = await authService.hashPassword(oldPassword);
          
          const existingUser = createTestUser(email, tenantId, oldPasswordHash);
          const { repo, storedTokens, passwordUpdates, deletedTokens } = createMockRepoWithFullTracking([existingUser]);
          const authServiceWithTracking = new AuthService(repo);

          // Generate a reset token
          const token = await authServiceWithTracking.generateResetToken(email, tenantId);

          // Verify token was created and stored
          expect(storedTokens.has(token)).toBe(true);
          expect(passwordUpdates).toHaveLength(0);
          expect(deletedTokens).toHaveLength(0);

          // Act: Reset password using the token
          const resetResult = await authServiceWithTracking.resetPassword(token, newPassword);

          // Assert: Reset should succeed
          expect(resetResult).toBe(true);

          // Password should be updated
          expect(passwordUpdates).toHaveLength(1);
          expect(passwordUpdates[0].userId).toBe('test-user-id');
          expect(passwordUpdates[0].passwordHash).not.toBe(oldPasswordHash);

          // Token should be deleted/invalidated
          expect(deletedTokens).toHaveLength(1);
          expect(deletedTokens[0]).toBe(token);
          expect(storedTokens.has(token)).toBe(false);

          // Verify new password hash is different from old one
          const newPasswordHash = passwordUpdates[0].passwordHash;
          expect(newPasswordHash).not.toBe(oldPasswordHash);

          // Verify new password can be verified
          const isNewPasswordValid = await authServiceWithTracking.verifyPassword(newPassword, newPasswordHash);
          expect(isNewPasswordValid).toBe(true);

          // Verify old password no longer works
          const isOldPasswordValid = await authServiceWithTracking.verifyPassword(oldPassword, newPasswordHash);
          expect(isOldPasswordValid).toBe(false);
        }
      ),
      { numRuns: 20 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should prevent token reuse after successful reset', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        validPasswordArb,
        validPasswordArb,
        tenantIdArb,
        async (email, oldPassword, newPassword1, newPassword2, tenantId) => {
          // Skip if any passwords happen to be the same
          fc.pre(oldPassword !== newPassword1 && oldPassword !== newPassword2 && newPassword1 !== newPassword2);

          // Arrange: Create user with old password
          const authService = new AuthService(createMockAuthRepository());
          const oldPasswordHash = await authService.hashPassword(oldPassword);
          
          const existingUser = createTestUser(email, tenantId, oldPasswordHash);
          const { repo } = createMockRepoWithFullTracking([existingUser]);
          const authServiceWithTracking = new AuthService(repo);

          // Generate a reset token
          const token = await authServiceWithTracking.generateResetToken(email, tenantId);

          // Act: Reset password using the token (first time)
          const firstResetResult = await authServiceWithTracking.resetPassword(token, newPassword1);

          // Assert: First reset should succeed
          expect(firstResetResult).toBe(true);

          // Act: Try to reuse the same token (second time)
          const secondResetResult = await authServiceWithTracking.resetPassword(token, newPassword2);

          // Assert: Second reset should fail (token invalidated)
          expect(secondResetResult).toBe(false);
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should complete full password reset workflow', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        validPasswordArb,
        tenantIdArb,
        async (email, oldPassword, newPassword, tenantId) => {
          // Skip if passwords happen to be the same
          fc.pre(oldPassword !== newPassword);

          // Arrange: Create user with old password
          const authService = new AuthService(createMockAuthRepository());
          const oldPasswordHash = await authService.hashPassword(oldPassword);
          
          const existingUser = createTestUser(email, tenantId, oldPasswordHash);
          const { repo } = createMockRepoWithFullTracking([existingUser]);
          const authServiceWithTracking = new AuthService(repo);

          // Step 1: User can login with old password
          const loginBeforeReset = await authServiceWithTracking.verifyCredentials(email, oldPassword, tenantId);
          expect(loginBeforeReset).not.toBeNull();

          // Step 2: Generate reset token
          const token = await authServiceWithTracking.generateResetToken(email, tenantId);
          expect(token).toBeDefined();

          // Step 3: Verify token is valid
          const tokenInfo = await authServiceWithTracking.verifyResetToken(token);
          expect(tokenInfo).not.toBeNull();
          expect(tokenInfo!.userId).toBe('test-user-id');
          expect(tokenInfo!.email).toBe(email);

          // Step 4: Reset password
          const resetResult = await authServiceWithTracking.resetPassword(token, newPassword);
          expect(resetResult).toBe(true);

          // Step 5: Old password should no longer work
          const loginWithOldPassword = await authServiceWithTracking.verifyCredentials(email, oldPassword, tenantId);
          expect(loginWithOldPassword).toBeNull();

          // Step 6: New password should work
          const loginWithNewPassword = await authServiceWithTracking.verifyCredentials(email, newPassword, tenantId);
          expect(loginWithNewPassword).not.toBeNull();
          expect(loginWithNewPassword!.email).toBe(email);

          // Step 7: Token should be invalidated
          const tokenInfoAfterReset = await authServiceWithTracking.verifyResetToken(token);
          expect(tokenInfoAfterReset).toBeNull();
        }
      ),
      { numRuns: 10 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 180000); // 3 minute timeout for full workflow
});
/**
 * **Feature: authentication-system, Property 13: Invalid/expired token rejection**
 * **Validates: Requirements 4.5**
 *
 * For any reset token that is expired or does not exist, password reset
 * attempts SHALL be rejected.
 */
describe('Invalid/Expired Token Rejection Property', () => {
  // Arbitrary for valid passwords (8+ characters)
  const validPasswordArb = fc.string({ minLength: 8, maxLength: 72 });

  // Arbitrary for valid emails
  const validEmailArb = fc.emailAddress();

  // Arbitrary for tenant IDs
  const tenantIdArb = fc.uuid();

  // Arbitrary for random token strings (hex format like our real tokens)
  const randomTokenArb = fc.hexaString({ minLength: 32, maxLength: 64 });

  /**
   * Create a mock repository that tracks all operations with expiration control
   */
  const createMockRepoWithExpirationControl = (
    existingUsers: UserWithAuth[] = []
  ): {
    repo: IAuthRepository;
    storedTokens: Map<string, { userId: string; token: string; expiresAt: Date }>;
    passwordUpdates: Array<{ userId: string; passwordHash: string }>;
  } => {
    const storedTokens = new Map<string, { userId: string; token: string; expiresAt: Date }>();
    const passwordUpdates: Array<{ userId: string; passwordHash: string }> = [];

    const repo: IAuthRepository = {
      ...createMockAuthRepository(existingUsers),
      findUserByEmail: async (searchEmail: string, searchTenantId?: string) => {
        return existingUsers.find(
          (u) => u.email === searchEmail && (!searchTenantId || u.tenantId === searchTenantId)
        ) ?? null;
      },
      findUserById: async (id: string) => {
        return existingUsers.find((u) => u.id === id) ?? null;
      },
      createResetToken: async (userId: string, token: string, expiresAt: Date) => {
        storedTokens.set(token, { userId, token, expiresAt });
      },
      findResetToken: async (token: string) => {
        const tokenData = storedTokens.get(token);
        if (!tokenData) return null;
        return {
          id: 'token-id',
          userId: tokenData.userId,
          token: tokenData.token,
          expiresAt: tokenData.expiresAt,
          createdAt: new Date(),
        };
      },
      deleteResetToken: async (token: string) => {
        storedTokens.delete(token);
      },
      updateUserPassword: async (userId: string, passwordHash: string) => {
        passwordUpdates.push({ userId, passwordHash });
        // Update the user in our mock data
        const user = existingUsers.find(u => u.id === userId);
        if (user) {
          user.passwordHash = passwordHash;
        }
      },
      consumeResetToken: async (token: string) => {
        const tokenData = storedTokens.get(token);
        if (!tokenData) return null;
        
        // Remove token (consume it)
        storedTokens.delete(token);
        
        return {
          id: 'token-id',
          userId: tokenData.userId,
          token: tokenData.token,
          expiresAt: tokenData.expiresAt,
          createdAt: new Date(),
        };
      },
      performPasswordReset: async (token: string, passwordHash: string) => {
        const tokenData = storedTokens.get(token);
        if (!tokenData) return false;
        
        // Check expiration
        if (tokenData.expiresAt < new Date()) {
          // Delete expired token as per test expectation
          storedTokens.delete(token);
          return false;
        }
        
        // Consume token
        storedTokens.delete(token);
        
        // Update password
        passwordUpdates.push({ userId: tokenData.userId, passwordHash });
        const user = existingUsers.find(u => u.id === tokenData.userId);
        if (user) {
          user.passwordHash = passwordHash;
        }
        
        return true;
      },
    };

    return { repo, storedTokens, passwordUpdates };
  };

  /**
   * Create a test user
   */
  const createTestUser = (email: string, tenantId: string): UserWithAuth => ({
    id: 'test-user-id',
    tenantId,
    email,
    firstName: 'Test',
    lastName: 'User',
    phone: null,
    role: 'client',
    authUserId: null,
    passwordHash: '$2a$10$oldhash',
    emailVerified: null,
    isActive: true,
    profileImageUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: {
      id: tenantId,
      slug: 'test-tenant',
      businessName: 'Test Tenant',
    },
  });

  it('should reject non-existent tokens', async () => {
    await fc.assert(
      fc.asyncProperty(
        randomTokenArb,
        validPasswordArb,
        async (nonExistentToken, newPassword) => {
          // Arrange: Create service with no tokens stored
          const { repo, passwordUpdates } = createMockRepoWithExpirationControl([]);
          const authService = new AuthService(repo);

          // Act: Try to reset password with non-existent token
          const resetResult = await authService.resetPassword(nonExistentToken, newPassword);

          // Assert: Reset should fail
          expect(resetResult).toBe(false);

          // No password updates should have occurred
          expect(passwordUpdates).toHaveLength(0);
        }
      ),
      { numRuns: 20 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should reject expired tokens', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        async (email, newPassword, tenantId) => {
          // Arrange: Create user and service
          const existingUser = createTestUser(email, tenantId);
          const { repo, storedTokens, passwordUpdates } = createMockRepoWithExpirationControl([existingUser]);
          const authService = new AuthService(repo);

          // Generate a token
          const token = await authService.generateResetToken(email, tenantId);

          // Manually expire the token by setting expiration to the past
          const tokenData = storedTokens.get(token);
          expect(tokenData).toBeDefined();
          
          // Set expiration to 1 hour ago
          const expiredDate = new Date(Date.now() - 60 * 60 * 1000);
          storedTokens.set(token, { ...tokenData!, expiresAt: expiredDate });

          // Act: Try to reset password with expired token
          const resetResult = await authService.resetPassword(token, newPassword);

          // Assert: Reset should fail
          expect(resetResult).toBe(false);

          // No password updates should have occurred
          expect(passwordUpdates).toHaveLength(0);

          // Token should be cleaned up (deleted) when found to be expired
          expect(storedTokens.has(token)).toBe(false);
        }
      ),
      { numRuns: 20 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should reject tokens with invalid format', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.string({ minLength: 1, maxLength: 10 }), // Too short
          fc.string({ minLength: 100, maxLength: 200 }), // Too long
          fc.string().filter(s => !/^[0-9a-f]+$/.test(s) && s.length > 0), // Invalid characters
          fc.constant(''), // Empty string
          fc.constant('invalid-token-format'), // Non-hex format
        ),
        validPasswordArb,
        async (invalidToken, newPassword) => {
          // Arrange: Create service with no tokens stored
          const { repo, passwordUpdates } = createMockRepoWithExpirationControl([]);
          const authService = new AuthService(repo);

          // Act: Try to reset password with invalid token format
          const resetResult = await authService.resetPassword(invalidToken, newPassword);

          // Assert: Reset should fail
          expect(resetResult).toBe(false);

          // No password updates should have occurred
          expect(passwordUpdates).toHaveLength(0);
        }
      ),
      { numRuns: 25, timeout: 10000 }
    );
  });

  it('should reject valid tokens after they are used once', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        validPasswordArb,
        tenantIdArb,
        async (email, newPassword1, newPassword2, tenantId) => {
          // Skip if passwords happen to be the same
          fc.pre(newPassword1 !== newPassword2);

          // Arrange: Create user and service
          const existingUser = createTestUser(email, tenantId);
          const { repo, passwordUpdates } = createMockRepoWithExpirationControl([existingUser]);
          const authService = new AuthService(repo);

          // Generate a token
          const token = await authService.generateResetToken(email, tenantId);

          // Act: Use the token once (should succeed)
          const firstResetResult = await authService.resetPassword(token, newPassword1);

          // Assert: First reset should succeed
          expect(firstResetResult).toBe(true);
          expect(passwordUpdates).toHaveLength(1);

          // Act: Try to use the same token again (should fail)
          const secondResetResult = await authService.resetPassword(token, newPassword2);

          // Assert: Second reset should fail
          expect(secondResetResult).toBe(false);

          // Should still only have one password update
          expect(passwordUpdates).toHaveLength(1);
        }
      ),
      { numRuns: 20 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout

  it('should reject tokens that are just barely expired', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        fc.integer({ min: 1, max: 1000 }), // Milliseconds past expiration
        async (email, newPassword, tenantId, msExpired) => {
          // Arrange: Create user and service
          const existingUser = createTestUser(email, tenantId);
          const { repo, storedTokens, passwordUpdates } = createMockRepoWithExpirationControl([existingUser]);
          const authService = new AuthService(repo);

          // Generate a token
          const token = await authService.generateResetToken(email, tenantId);

          // Manually expire the token by a small amount
          const tokenData = storedTokens.get(token);
          expect(tokenData).toBeDefined();
          
          // Set expiration to just past current time
          const expiredDate = new Date(Date.now() - msExpired);
          storedTokens.set(token, { ...tokenData!, expiresAt: expiredDate });

          // Act: Try to reset password with barely expired token
          const resetResult = await authService.resetPassword(token, newPassword);

          // Assert: Reset should fail even if just barely expired
          expect(resetResult).toBe(false);

          // No password updates should have occurred
          expect(passwordUpdates).toHaveLength(0);
        }
      ),
      { numRuns: 25, timeout: 10000 }
    );
  });

  it('should accept tokens that are just barely not expired', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArb,
        validPasswordArb,
        tenantIdArb,
        fc.integer({ min: 5000, max: 30000 }), // Milliseconds before expiration (5-30 seconds to account for bcrypt time)
        async (email, newPassword, tenantId, msBeforeExpiration) => {
          // Arrange: Create user and service
          const existingUser = createTestUser(email, tenantId);
          const { repo, storedTokens, passwordUpdates } = createMockRepoWithExpirationControl([existingUser]);
          const authService = new AuthService(repo);

          // Generate a token
          const token = await authService.generateResetToken(email, tenantId);

          // Manually set token to expire just in the future
          const tokenData = storedTokens.get(token);
          expect(tokenData).toBeDefined();
          
          // Set expiration to just in the future (with enough buffer for bcrypt hashing)
          const futureDate = new Date(Date.now() + msBeforeExpiration);
          storedTokens.set(token, { ...tokenData!, expiresAt: futureDate });

          // Act: Try to reset password with token that's still valid
          const resetResult = await authService.resetPassword(token, newPassword);

          // Assert: Reset should succeed
          expect(resetResult).toBe(true);

          // Password should have been updated
          expect(passwordUpdates).toHaveLength(1);
          expect(passwordUpdates[0].userId).toBe('test-user-id');
        }
      ),
      { numRuns: 20 } // Reduced runs due to bcrypt being intentionally slow
    );
  }, 120000); // 2 minute timeout
});