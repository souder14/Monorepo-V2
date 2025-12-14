# Implementation Plan

- [x] 1. Set up authentication package and dependencies






  - [x] 1.1 Install NextAuth.js and related dependencies

    - Add next-auth, @auth/prisma-adapter, bcryptjs, and fast-check to packages
    - Configure TypeScript types for NextAuth
    - _Requirements: 5.4, 5.5_

  - [x] 1.2 Extend Prisma schema with authentication models

    - Add passwordHash field to User model
    - Create OAuthAccount model for provider linking
    - Create PasswordResetToken model
    - Run prisma generate to update types
    - _Requirements: 1.1, 3.2, 4.1_

- [x] 2. Implement core authentication service








  - [x] 2.1 Create AuthRepository with database operations


    - Implement findUserByEmail, findUserById, createUser
    - Implement OAuth account CRUD operations
    - Implement reset token CRUD operations
    - _Requirements: 1.1, 1.2, 3.2, 4.1_

  - [x] 2.2 Create AuthService with business logic

    - Implement hashPassword and verifyPassword using bcrypt
    - Implement verifyCredentials for login
    - Implement createUser for signup
    - _Requirements: 1.1, 2.1, 5.4_

  - [x] 2.3 Write property test for password hashing

    - **Property 1: Password hashing uses bcrypt with correct cost**
    - **Validates: Requirements 1.1, 5.4**
  - [x] 2.4 Write property test for credential verification


    - **Property 5: Credential verification round-trip**
    - **Validates: Requirements 2.1**



- [x] 3. Implement password validation and user creation

  - [x] 3.1 Add password validation logic


    - Implement minimum length validation (8 chars)
    - Implement duplicate email check per tenant
    - _Requirements: 1.2, 1.3_

  - [x] 3.2 Write property test for password validation

    - **Property 3: Password length validation**
    - **Validates: Requirements 1.3**

  - [x] 3.3 Write property test for duplicate email rejection
    - **Property 2: Duplicate email rejection**
    - **Validates: Requirements 1.2**
  - [x] 3.4 Implement user-tenant association
    - Ensure users are created with correct tenantId
    - _Requirements: 1.4_
  - [ ] 3.5 Write property test for user-tenant association

    - **Property 4: User-tenant association**
    - **Validates: Requirements 1.4**

- [x] 4. Checkpoint - Ensure all tests pass





  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Configure NextAuth.js





  - [x] 5.1 Create NextAuth configuration file


    - Configure JWT strategy with custom callbacks
    - Set up session callback to include user/tenant data
    - Configure NEXTAUTH_SECRET and NEXTAUTH_URL
    - _Requirements: 2.3, 6.1, 6.4_
  - [x] 5.2 Implement Credentials Provider


    - Create custom authorize function using AuthService
    - Handle inactive account rejection
    - Return generic error for invalid credentials
    - _Requirements: 2.1, 2.2, 2.5_

  - [x] 5.3 Write property test for invalid credentials error

    - **Property 6: Invalid credentials return generic error**
    - **Validates: Requirements 2.2**
  - [x] 5.4 Write property test for inactive account rejection


    - **Property 8: Inactive account rejection**
    - **Validates: Requirements 2.5**

  - [x] 5.5 Write property test for session content

    - **Property 7: Session contains complete user/tenant/role data**
    - **Validates: Requirements 2.3, 6.1, 6.4**

- [ ] 6. Implement Google OAuth provider
  - [ ] 6.1 Configure Google OAuth provider
    - Add Google provider to NextAuth config
    - Configure OAuth scopes for calendar integration
    - _Requirements: 3.1_
  - [ ] 6.2 Implement identity merging logic
    - Check for existing user by email on OAuth callback
    - Link OAuth account to existing user if found
    - Create new user if no match
    - _Requirements: 3.2, 3.3, 3.4_
  - [ ] 6.3 Write property test for OAuth identity merging
    - **Property 9: OAuth identity merging**
    - **Validates: Requirements 3.2, 3.3, 3.4**

- [x] 7. Implement password reset flow





  - [x] 7.1 Create token generation service


    - Implement secure random token generation
    - Set token expiration (1 hour)


    - _Requirements: 4.1, 5.5_


  - [x] 7.2 Write property test for token generation


    - **Property 10: Reset token generation with expiration**
    - **Validates: Requirements 4.1**


  - [x] 7.3 Write property test for token entropy


    - **Property 16: Token entropy**
    - **Validates: Requirements 5.5**
  - [x] 7.4 Implement password reset request handler


    - Generate token and store in database


    - Return same response regardless of email existence
    - _Requirements: 4.2_
  - [ ] 7.5 Write property test for enumeration prevention
    - **Property 11: Reset enumeration prevention**
    - **Validates: Requirements 4.2**
  - [x] 7.6 Implement password reset completion





    - Verify token validity and expiration
    - Update password hash
    - Delete used token
    - _Requirements: 4.4, 4.5_
  - [x] 7.7 Write property test for password reset round-trip





    - **Property 12: Password reset round-trip**
    - **Validates: Requirements 4.4**
  - [ ] 7.8 Write property test for invalid token rejection





    - **Property 13: Invalid/expired token rejection**
    - **Validates: Requirements 4.5**

- [x] 8. Checkpoint - Ensure all tests pass








  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Implement JWT validation and security
  - [x] 9.1 Create JWT validation middleware
    - Verify JWT signature on protected requests
    - Check token expiration
    - _Requirements: 5.1, 5.2_
  - [x] 9.2 Write property test for JWT signature validation
    - **Property 14: JWT signature validation**
    - **Validates: Requirements 5.1**
  - [x] 9.3 Write property test for JWT expiration
    - **Property 15: JWT expiration validation**
    - **Validates: Requirements 5.2**

  - [x] 9.4 Write property test for session serialization

    - **Property 22: Session excludes sensitive data**
    - **Validates: Requirements 8.5**

- [x] 10. Implement multi-tenant access control






  - [x] 10.1 Create tenant verification middleware

    - Verify user belongs to requested tenant
    - Return 403 for cross-tenant access
    - _Requirements: 6.2, 6.3_

  - [x] 10.2 Write property test for cross-tenant denial

    - **Property 17: Cross-tenant access denial**
    - **Validates: Requirements 6.2, 6.3**

  - [x] 10.3 Implement multi-tenant context resolution

    - Determine tenant from subdomain or route
    - Set correct tenant in session
    - _Requirements: 6.5_

  - [x] 10.4 Write property test for tenant context resolution

    - **Property 18: Multi-tenant context resolution**
    - **Validates: Requirements 6.5**

- [x] 11. Implement route protection






  - [x] 11.1 Create authentication middleware for App Router


    - Redirect unauthenticated users to login
    - Configure public paths
    - _Requirements: 7.1_
  - [x] 11.2 Create API route protection utilities


    - Return 401 for unauthenticated requests
    - Return 403 for insufficient roles
    - _Requirements: 7.2, 7.3_

  - [x] 11.3 Write property test for unauthenticated API


    - **Property 19: Unauthenticated API returns 401**
    - **Validates: Requirements 7.2**

  - [x] 11.4 Write property test for insufficient role
    - **Property 20: Insufficient role returns 403**
    - **Validates: Requirements 7.2**

  - [x] 11.5 Implement role-based permission checks
    - Create hasPermission utility function
    - Support admin, staff, client role hierarchy
    - _Requirements: 7.5_
  - [x] 11.6 Write property test for role permissions


    - **Property 21: Role-based permission checks**
    - **Validates: Requirements 7.5**

- [x] 12. Checkpoint - Ensure all tests pass




  - Ensure all tests pass, ask the user if questions arise.

- [x] 13. Create React hooks and client utilities





  - [x] 13.1 Create useAuth hook


    - Wrap NextAuth useSession hook
    - Provide typed user, tenant, and role data
    - Implement signIn and signOut functions
    - _Requirements: 8.1, 8.3_

  - [x] 13.2 Create server-side session utilities

    - Implement getServerSession wrapper
    - Handle null session gracefully
    - _Requirements: 8.2, 8.4_

- [x] 14. Update UI pages to use real authentication





  - [x] 14.1 Update login page


    - Replace mock login with NextAuth signIn
    - Handle error states from authentication
    - Redirect to tenant dashboard on success
    - _Requirements: 2.1, 2.4_
  - [x] 14.2 Update signup page


    - Call AuthService.createUser on form submit
    - Auto-login after successful signup
    - _Requirements: 1.1, 1.5_
  - [x] 14.3 Update password reset pages


    - Implement forgot password form
    - Implement reset password form with token validation
    - _Requirements: 4.1, 4.3, 4.4_
  - [x] 14.4 Add Google OAuth button to login page


    - Add "Sign in with Google" button
    - Handle OAuth callback errors
    - _Requirements: 3.1, 3.5_

- [x] 15. Wire up protected routes







  - [x] 15.1 Apply middleware to dashboard routes


    - Protect /[tenant]/dashboard routes
    - Redirect to login if unauthenticated
    - _Requirements: 7.1_
  - [x] 15.2 Update API routes with authentication


    - Add session validation to existing API routes
    - Ensure tenant isolation in API responses
    - _Requirements: 7.2, 6.2_

- [ ] 16. Final Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

