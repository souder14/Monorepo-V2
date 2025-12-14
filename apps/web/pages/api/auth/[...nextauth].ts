import NextAuth from 'next-auth';
import { authOptions } from '../../../app/lib/auth-config';

export default NextAuth(authOptions);