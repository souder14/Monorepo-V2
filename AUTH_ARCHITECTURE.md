# Authentication Architecture Guide

This document details the authentication architecture used in the application. It leverages **Auth.js (formerly NextAuth.js)** as the foundational framework but significantly extends it to support enterprise features, multi-tenancy, and complex user workflows.

## 1. Core Framework & Strategy

The authentication system is built on **NextAuth.js (v4)**, configured to use **JSON Web Tokens (JWT)** for session management. This stateless approach ensures scalability and performance by reducing database lookups for every request.

### Strategy: "JWT with Hydration"
Instead of a simple token, the JWT is treated as a rich data structure. Upon login, the system fetches essential user data (permissions, organization context, settings) and embeds it directly into the token.
- **Client-Side:** The frontend receives a session object populated from this token, making user data instantly available without extra API calls.
- **Server-Side:** Protected routes decode the token to verify identity and permissions immediately.

## 2. Authentication Providers

The application supports a "Hybrid Provider" model, allowing users to sign in through multiple methods that all resolve to a single user identity.

### A. Credentials (Email & Password)
This is a custom implementation rather than a default provider.
1.  **Verification:** The system manually verifies the hashed password against the database.
2.  **Two-Factor Authentication (2FA):** If enabled, the login flow pauses to request a Time-based One-Time Password (TOTP) or a backup code. The validation logic happens internally before issuing the session.
3.  **Account Locking:** It enforces security policies like locking accounts after too many failed attempts.

### B. OAuth (Google)
Used for both **authentication** (logging in) and **integration** (syncing calendars).
- **Scope Expansion:** During login, the app requests extensive permissions (Calendar, Meet) to enable core scheduling features immediately.
- **Auto-Linking:** If a user logs in with Google, the system checks for an existing account with that email and links them, preventing duplicate accounts.

### C. Enterprise SSO (SAML)
Built for B2B clients, this uses a specialized service (SAML Jackson) to handle Single Sign-On.
- **Tenant Resolution:** The system identifies which Organization a user belongs to based on their email domain or a specific slug.
- **Just-In-Time (JIT) Provisioning:** If a user from a verified corporate domain logs in for the first time, their account is automatically created and added to the correct Organization.

### D. Magic Links (Email)
A passwordless option where a secure, time-limited link is emailed to the user. Clicking it verifies ownership of the email and logs them in.

### E. Impersonation
A specialized "Shadow Provider" allows Admins to log in *as* another user. This is critical for support, allowing them to see exactly what the user sees without knowing their password.

## 3. Database Adaptation

The system does **not** use the standard NextAuth database adapter. Instead, it employs a **Custom Adapter** to bridge the gap between NextAuth's expected schema and the application's complex relational data.

- **Schema Mapping:** It maps abstract concepts like "Accounts" and "Sessions" to specific tables in the application's database.
- **Legacy Support:** It handles historical data structures that might differ from modern NextAuth defaults.

## 4. Multi-Tenancy & Organizations

A major complexity is handling **Organizations** (e.g., a company with hundreds of employees).

1.  **Context Injection:** When a user logs in, the system determines if they are part of an Organization.
2.  **Session Enrichment:** The Organization's ID, role, and specific settings (like a custom logo or domain) are baked into the session.
3.  **Domain Handling:** The auth logic respects subdomains (e.g., `acme.cal.com`). If a user logs in on a subdomain, the system validates they actually belong to that Organization.

## 5. Security Layers

### Rate Limiting
Before processing a login attempt, the system checks the IP address against a rate limiter to prevent brute-force attacks.

### Role-Based Access Control (RBAC)
Permissions are not binary. The session contains a `role` (e.g., USER, ADMIN) and specific flags (e.g., "belongs to active team"). This allows granular control over what UI elements and API routes a user can access.

### Audit Logging
Critical actions, such as password changes or 2FA enabling, are logged for security audits.

## 6. The "Merge" Logic

A unique feature is **Identity Merging**.
- **Scenario:** A user signs up with Email/Password, then later clicks "Login with Google" using the same email address.
- **Resolution:** Instead of failing or creating a duplicate, the system detects the email match, verifies the identity, and merges the new Google provider into the existing user account. This ensures a unified profile regardless of how the user chooses to sign in.
