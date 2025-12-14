/**
 * NextAuth.js Configuration
 * 
 * Configures JWT strategy with custom callbacks for multi-tenant authentication.
 * Implements requirements 2.3, 6.1, 6.4 for session management and tenant context.
 */

import type { NextAuthOptions } from 'next-auth';
import type { JWT } from 'next-auth/jwt';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import { AuthService } from '@avabooking/features/auth';
import { AuthRepository } from '@avabooking/features/auth';
import { prisma } from '@avabooking/db';

// Initialize auth services
const authRepository = new AuthRepository(prisma);
const authService = new AuthService(authRepository);

// Conditionally configure GoogleProvider
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

const googleProvider = [];
if (googleClientId && googleClientSecret) {
  googleProvider.push(
    GoogleProvider({
      clientId: googleClientId,
      clientSecret: googleClientSecret,
      authorization: {
        params: {
          scope: 'openid email profile https://www.googleapis.com/auth/calendar',
        },
      },
    })
  );
} else {
  console.warn('Google OAuth not configured: GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing.');
}

/**
 * NextAuth configuration with JWT strategy and custom callbacks
 */
export const authOptions: NextAuthOptions = {
  // Use JWT strategy for stateless authentication
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },

  // JWT configuration
  jwt: {
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },

  // Authentication providers
  providers: [
    // Credentials provider for email/password authentication
    CredentialsProvider({
      id: 'credentials',
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        tenantSlug: { label: 'Tenant', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        try {
          // Get tenant ID from slug if provided
          let tenantId: string | undefined;
          if (credentials.tenantSlug) {
            const tenant = await prisma.tenant.findUnique({
              where: { slug: credentials.tenantSlug },
              select: { id: true },
            });
            
            if (!tenant) {
              console.warn(`Authentication failed: Tenant with slug "${credentials.tenantSlug}" not found.`);
              return null; // Reject authentication if tenantSlug is provided but not found
            }
            tenantId = tenant.id;
          }

          // Verify credentials using AuthService
          const user = await authService.verifyCredentials(
            credentials.email,
            credentials.password,
            tenantId
          );

          if (!user) {
            // Return null for invalid credentials (Requirements 2.1, 2.2)
            // This ensures generic error message without revealing which field was incorrect
            return null;
          }

          // Return user data for JWT (Requirements 2.3, 6.1, 6.4)
          return {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            tenantId: user.tenantId,
            tenantSlug: user.tenantSlug,
            tenantName: user.tenantName,
          };
        } catch (error) {
          console.error('Authentication error:', error);
          // Return null for any errors to maintain generic error response
          return null;
        }
      },
    }),
    ...googleProvider,
  ],

  // Custom callbacks for JWT and session management
  callbacks: {
    /**
     * JWT callback - runs whenever a JWT is created, updated, or accessed
     * Embeds user data, role, and tenant context into the JWT (Requirements 2.3, 6.1, 6.4)
     */
    async jwt({ token, user, account }): Promise<JWT> {
      // On initial sign in, user object is available
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.firstName = user.firstName;
        token.lastName = user.lastName;
        token.role = user.role;
        token.tenantId = user.tenantId;
        token.tenantSlug = user.tenantSlug;
        token.tenantName = user.tenantName;
      }

      // Handle OAuth account linking (will be implemented in subtask 6.2)
      if (account?.provider === 'google' && user) {
        // OAuth identity merging logic will be added here
      }

      return token;
    },

    /**
     * Session callback - runs whenever a session is checked
     * Returns session data to the client (Requirements 2.3, 6.1, 6.4)
     */
    async session({ session, token }) {
      // Include complete user/tenant/role data in session
      if (token) {
        // Runtime validation to ensure critical properties exist
        // This prevents malformed AuthUser objects if token state is compromised
        if (
          !token.id ||
          !token.email ||
          !token.role ||
          !token.tenantId ||
          !token.tenantSlug ||
          !token.tenantName
        ) {
          console.error('Session validation failed: Token missing required properties', {
            id: token.id,
            hasEmail: !!token.email,
            hasRole: !!token.role,
            hasTenantId: !!token.tenantId,
            hasTenantSlug: !!token.tenantSlug,
            hasTenantName: !!token.tenantName,
          });
          // Do not populate session.user with incomplete data
          return session;
        }

        session.user = {
          id: token.id,
          email: token.email,
          firstName: token.firstName,
          lastName: token.lastName,
          role: token.role,
          tenantId: token.tenantId,
          tenantSlug: token.tenantSlug,
          tenantName: token.tenantName,
          image: session.user?.image,
        };
      }

      return session;
    },

    /**
     * Sign in callback - controls whether sign in is allowed
     */
    async signIn({ user, account, profile }) {
      // Allow credentials-based sign in
      if (account?.provider === 'credentials') {
        return true;
      }

      // OAuth sign in logic will be implemented in subtask 6.2
      if (account?.provider === 'google') {
        // For now, allow Google sign in (full implementation in subtask 6.2)
        return true;
      }

      return false;
    },
  },

  // Custom pages
  pages: {
    signIn: '/login',
    error: '/auth/error',
  },

  // Events for logging and debugging
  events: {
    async signIn({ user, account, profile, isNewUser }) {
      console.log('User signed in:', { userId: user.id, provider: account?.provider });
    },
    async signOut({ token }) {
      console.log('User signed out:', { userId: token?.id });
    },
  },

  // Enable debug in development
  debug: process.env.NODE_ENV === 'development',
};