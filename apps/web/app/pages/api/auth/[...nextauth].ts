import NextAuth from 'next-auth';
import { authOptions } from '../../../lib/auth-config';

// NextAuth v4 is discovered via the Pages Router API route file convention.
// This project uses the App Router for UI routes (`/app/*`) and Pages Router for API routes (`/pages/api/*`).
export default NextAuth(authOptions);
