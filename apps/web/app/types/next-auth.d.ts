import type { DefaultSession, DefaultUser } from 'next-auth';
import type { DefaultJWT } from 'next-auth/jwt';

declare module 'next-auth' {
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
      image?: string | null;
    } & DefaultSession['user'];
  }

  interface User extends DefaultUser {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    role: 'admin' | 'staff' | 'client';
    tenantId: string;
    tenantSlug: string;
    tenantName: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    role: 'admin' | 'staff' | 'client';
    tenantId: string;
    tenantSlug: string;
    tenantName: string;
  }
}
