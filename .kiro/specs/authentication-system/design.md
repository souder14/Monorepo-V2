# Authentication System Design Document

## Overview

This design document outlines the implementation of a production-ready authentication system for the AvaBooking multi-tenant booking platform. The system uses NextAuth.js v4 with JWT-based session management, implementing the "JWT with Hydration" strategy where user data, permissions, and tenant context are embedded directly into tokens.

The authentication system supports:
- Credentials-based authentication (email/password)
- Google OAuth with identity merging
- Password reset via email tokens
- Multi-tenant session management
- Role-based access control (RBAC)
- Protected routes and API middleware

## Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        LP[Login Page]
        SP[Signup Page]
        RP[Reset Password Page]
        PP[Protected Pages]
    end

    subgraph "NextAuth.js Layer"
        NA[NextAuth Handler]
        CP[Credentials Provider]
        GP[Google Provider]
        JWT[JWT Callbacks]
        SC[Session Callbacks]
    end

    subgraph "Service Layer"
        AS[AuthService]
        US[UserService]
        TS[TenantService]
    end

    subgraph "Data Layer"
        PR[Prisma Client]
        DB[(PostgreSQL)]
    end

    subgraph "Utilities"
        PH[Password Hasher]
        TG[Token Generator]
        EM[Email Service]
    end

    LP --> NA
    SP --> AS
    RP --> AS
    PP --> NA

    NA --> CP
    NA --> GP
    NA --> JWT
    NA --> SC

    CP --> AS
    GP --> AS
    JWT --> AS
    SC --> AS

    AS --> US
    AS --> TS
    AS --> PH
    AS --> TG

    US --> PR
    TS --> PR
    PR --> DB

    AS --> EM
```

### Key Design Decisions

1. **JWT with Hydration**: User data, tenant context, and roles are embedded in the JWT to minimize database lookups on each request.

2. **Custom Credentials Provider**: Instead of using NextAuth's default adapter, we implement custom credential verification to support our multi-tenant schema.

3. **Identity Merging**: When a user signs in with Google and their email matches an existing account, the Google provider is linked to the existing account rather than creating a duplicate.

4. **Tenant Context in Session**: The session includes tenant ID and settings, enabling tenant-specific behavior without additional queries.

5. **bcrypt for Password Hashing**: Using bcrypt with cost factor 12 for secure password storage.

## Components and Interfaces

### 1. NextAuth Configuration (`packages/auth/src/config.ts`)

```typescript
import type { NextAuthOptions } from 'next-auth';
import type { JWT } from 'next-auth/jwt';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: 'admin' | 'staff' | 'client';
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
}

export interface AuthSession {
  user: AuthUser;
  expires: string;
}

export interface AuthToken extends JWT {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: 'admin' | 'staff' | 'client';
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
}
```

### 2. AuthService (`packages/features/src/auth/AuthService.ts`)

```typescript
export interface IAuthService {
  // Credential operations
  verifyCredentials(email: string, password: string, tenantSlug?: string): Promise<AuthUser | null>;
  createUser(data: CreateUserInput): Promise<AuthUser>;
  
  // Password operations
  hashPassword(password: string): Promise<string>;
  verifyPassword(password: string, hash: string): Promise<boolean>;
  
  // Token operations
  generateResetToken(email: string): Promise<string>;
  verifyResetToken(token: string): Promise<{ userId: string; email: string } | null>;
  resetPassword(token: string, newPassword: string): Promise<boolean>;
  
  // OAuth operations
  findOrCreateOAuthUser(profile: OAuthProfile, tenantSlug?: string): Promise<AuthUser>;
  linkOAuthProvider(userId: string, provider: string, providerAccountId: string): Promise<void>;
}

export interface CreateUserInput {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  tenantId: string;
  role?: 'admin' | 'staff' | 'client';
}

export interface OAuthProfile {
  provider: string;
  providerAccountId: string;
  email: string;
  name?: string;
  image?: string;
}
```

### 3. AuthRepository (`packages/features/src/auth/AuthRepository.ts`)

```typescript
export interface IAuthRepository {
  findUserByEmail(email: string, tenantId?: string): Promise<UserWithAuth | null>;
  findUserById(id: string): Promise<UserWithAuth | null>;
  findUserByAuthUserId(authUserId: string): Promise<UserWithAuth | null>;
  createUser(data: CreateUserData): Promise<UserWithAuth>;
  updateUserPassword(userId: string, passwordHash: string): Promise<void>;
  
  // OAuth account linking
  findOAuthAccount(provider: string, providerAccountId: string): Promise<OAuthAccount | null>;
  createOAuthAccount(data: CreateOAuthAccountData): Promise<OAuthAccount>;
  linkOAuthAccount(userId: string, data: CreateOAuthAccountData): Promise<void>;
  
  // Password reset tokens
  createResetToken(userId: string, token: string, expiresAt: Date): Promise<void>;
  findResetToken(token: string): Promise<ResetToken | null>;
  deleteResetToken(token: string): Promise<void>;
}
```

### 4. Middleware (`apps/web/app/middleware.ts`)

```typescript
export interface AuthMiddlewareConfig {
  publicPaths: string[];
  loginPath: string;
  defaultRedirect: string;
}
```

### 5. React Hooks (`apps/web/app/hooks/useAuth.ts`)

```typescript
export interface UseAuthReturn {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (credentials: { email: string; password: string }) => Promise<SignInResult>;
  signOut: () => Promise<void>;
  tenant: TenantContext | null;
}

export interface TenantContext {
  id: string;
  slug: string;
  name: string;
  settings: Record<string, unknown>;
}
```

## Data Models

### Database Schema Extensions

The existing Prisma schema needs extensions for authentication:

```prisma
model User {
  // Existing fields...
  passwordHash    String?   @map("password_hash")
  emailVerified   DateTime? @map("email_verified")
  
  // Relations
  oauthAccounts   OAuthAccount[]
  resetTokens     PasswordResetToken[]
}

model OAuthAccount {
  id                String   @id @default(uuid())
  userId            String   @map("user_id")
  provider          String   // 'google', 'github', etc.
  providerAccountId String   @map("provider_account_id")
  accessToken       String?  @map("access_token")
  refreshToken      String?  @map("refresh_token")
  expiresAt         Int?     @map("expires_at")
  tokenType         String?  @map("token_type")
  scope             String?
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
  @@index([userId])
  @@map("oauth_accounts")
}

model PasswordResetToken {
  id        String   @id @default(uuid())
  userId    String   @map("user_id")
  token     String   @unique
  expiresAt DateTime @map("expires_at")
  createdAt DateTime @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([token])
  @@index([userId])
  @@map("password_reset_tokens")
}
```

### JWT Token Structure

```typescript
interface JWTPayload {
  // Standard JWT claims
  sub: string;        // User ID
  iat: number;        // Issued at
  exp: number;        // Expiration
  
  // Custom claims
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: 'admin' | 'staff' | 'client';
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
}
```

### Session Object Structure

```typescript
interface Session {
  user: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    role: 'admin' | 'staff' | 'client';
    tenantId: string;
    tenantSlug: string;
    tenantName: string;
    image?: string;
  };
  expires: string; // ISO date string
}
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Password hashing uses bcrypt with correct cost

*For any* password provided during user creation, the stored hash SHALL be a valid bcrypt hash with a cost factor of at least 10, and the original password SHALL NOT appear in the stored data.

**Validates: Requirements 1.1, 5.4**

### Property 2: Duplicate email rejection

*For any* tenant and email combination that already exists, attempting to create a new user with the same email and tenant SHALL result in rejection.

**Validates: Requirements 1.2**

### Property 3: Password length validation

*For any* password string with length less than 8 characters, user creation SHALL be rejected with a validation error.

**Validates: Requirements 1.3**

### Property 4: User-tenant association

*For any* user created through signup, the user's tenantId SHALL match the tenant context provided during signup.

**Validates: Requirements 1.4**

### Property 5: Credential verification round-trip

*For any* user created with a known password, verifying credentials with the correct email and password SHALL return a valid session token, and verifying with incorrect credentials SHALL return null.

**Validates: Requirements 2.1**

### Property 6: Invalid credentials return generic error

*For any* login attempt with invalid credentials (wrong email OR wrong password), the error response SHALL be identical, not revealing which field was incorrect.

**Validates: Requirements 2.2**

### Property 7: Session contains complete user/tenant/role data

*For any* successful authentication, the resulting session SHALL contain: user ID, email, firstName, lastName, role, tenantId, tenantSlug, and tenantName.

**Validates: Requirements 2.3, 6.1, 6.4**

### Property 8: Inactive account rejection

*For any* user with isActive set to false, credential verification SHALL fail regardless of correct password.

**Validates: Requirements 2.5**

### Property 9: OAuth identity merging

*For any* OAuth profile with an email matching an existing user, the OAuth provider SHALL be linked to the existing user rather than creating a duplicate user.

**Validates: Requirements 3.2, 3.3, 3.4**

### Property 10: Reset token generation with expiration

*For any* password reset request, the generated token SHALL have an expiration time in the future (within 1 hour).

**Validates: Requirements 4.1**

### Property 11: Reset enumeration prevention

*For any* password reset request, the response SHALL be identical regardless of whether the email exists in the system.

**Validates: Requirements 4.2**

### Property 12: Password reset round-trip

*For any* valid reset token, using it to reset the password SHALL update the password hash AND invalidate the token so it cannot be reused.

**Validates: Requirements 4.4**

### Property 13: Invalid/expired token rejection

*For any* reset token that is expired or does not exist, password reset attempts SHALL be rejected.

**Validates: Requirements 4.5**

### Property 14: JWT signature validation

*For any* JWT with a modified payload or signature, validation SHALL fail and the request SHALL be rejected.

**Validates: Requirements 5.1**

### Property 15: JWT expiration validation

*For any* JWT with an expiration time in the past, validation SHALL fail and re-authentication SHALL be required.

**Validates: Requirements 5.2**

### Property 16: Token entropy

*For any* set of generated tokens (reset tokens, etc.), each token SHALL have at least 128 bits of entropy and no two tokens SHALL be identical.

**Validates: Requirements 5.5**

### Property 17: Cross-tenant access denial

*For any* user attempting to access resources belonging to a different tenant, the request SHALL be denied with a 403 status.

**Validates: Requirements 6.2, 6.3**

### Property 18: Multi-tenant context resolution

*For any* user with access to multiple tenants, the session SHALL use the tenant determined by the current subdomain or route context.

**Validates: Requirements 6.5**

### Property 19: Unauthenticated API returns 401

*For any* request to a protected API route without a valid session, the response SHALL have status 401.

**Validates: Requirements 7.2**

### Property 20: Insufficient role returns 403

*For any* authenticated user accessing a resource requiring a higher role, the response SHALL have status 403.

**Validates: Requirements 7.3**

### Property 21: Role-based permission checks

*For any* role (admin, staff, client), permission checks SHALL correctly identify allowed and denied operations based on the role hierarchy.

**Validates: Requirements 7.5**

### Property 22: Session excludes sensitive data

*For any* serialized session object, the data SHALL NOT contain password hashes, reset tokens, or other sensitive authentication data.

**Validates: Requirements 8.5**

## Error Handling

### Error Types

| Error Code | Description | HTTP Status | User Message |
|------------|-------------|-------------|--------------|
| `AUTH_INVALID_CREDENTIALS` | Email or password incorrect | 401 | "Invalid email or password" |
| `AUTH_ACCOUNT_INACTIVE` | User account is deactivated | 401 | "Account is inactive. Contact support." |
| `AUTH_EMAIL_EXISTS` | Email already registered | 400 | "An account with this email already exists" |
| `AUTH_INVALID_PASSWORD` | Password doesn't meet requirements | 400 | "Password must be at least 8 characters" |
| `AUTH_INVALID_TOKEN` | Reset token invalid or expired | 400 | "This link has expired. Request a new one." |
| `AUTH_TENANT_MISMATCH` | User doesn't belong to tenant | 403 | "Access denied" |
| `AUTH_INSUFFICIENT_ROLE` | User lacks required role | 403 | "You don't have permission for this action" |
| `AUTH_SESSION_EXPIRED` | JWT has expired | 401 | "Session expired. Please sign in again." |
| `AUTH_OAUTH_ERROR` | OAuth provider error | 400 | "Authentication failed. Please try again." |

### Error Response Format

```typescript
interface AuthError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}
```

### Error Handling Strategy

1. **Generic Error Messages**: Login failures always return "Invalid email or password" to prevent user enumeration.

2. **Logging**: All authentication failures are logged with IP address and timestamp for security auditing.

3. **Rate Limiting**: Failed login attempts are tracked per IP and per email to prevent brute force attacks.

4. **Graceful Degradation**: OAuth failures fall back to showing the login form with an error message.

## Testing Strategy

### Property-Based Testing Framework

The project will use **fast-check** for property-based testing in TypeScript. Each correctness property will be implemented as a property-based test with a minimum of 100 iterations.

### Unit Tests

Unit tests will cover:
- Password hashing and verification functions
- Token generation and validation
- Session serialization
- Role permission checks
- Error handling edge cases

### Property-Based Tests

Each correctness property from the design document will be implemented as a property-based test:

```typescript
// Example: Property 1 - Password hashing
import fc from 'fast-check';

describe('AuthService', () => {
  it('Property 1: Password hashing uses bcrypt with correct cost', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 8, maxLength: 100 }),
        async (password) => {
          const hash = await authService.hashPassword(password);
          // Verify bcrypt format and cost factor
          expect(hash).toMatch(/^\$2[aby]\$\d{2}\$/);
          const cost = parseInt(hash.split('$')[2], 10);
          expect(cost).toBeGreaterThanOrEqual(10);
          // Verify original password not in hash
          expect(hash).not.toContain(password);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Test Annotations

All property-based tests MUST include a comment referencing the correctness property:

```typescript
/**
 * Feature: authentication-system, Property 5: Credential verification round-trip
 * Validates: Requirements 2.1
 */
```

### Integration Tests

Integration tests will verify:
- Full signup → login → session flow
- OAuth callback handling
- Password reset email → token → reset flow
- Multi-tenant session isolation

### Test Data Generators

Custom generators for property-based tests:

```typescript
// Valid email generator
const validEmail = fc.emailAddress();

// Valid password generator (8+ chars, mixed case, numbers)
const validPassword = fc.string({ minLength: 8, maxLength: 64 })
  .filter(s => /[a-z]/.test(s) && /[A-Z]/.test(s) && /\d/.test(s));

// Tenant context generator
const tenantContext = fc.record({
  id: fc.uuid(),
  slug: fc.string({ minLength: 3, maxLength: 50 }).filter(s => /^[a-z0-9-]+$/.test(s)),
  name: fc.string({ minLength: 1, maxLength: 100 }),
});

// User role generator
const userRole = fc.constantFrom('admin', 'staff', 'client');
```

