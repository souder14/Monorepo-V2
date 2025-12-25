import { defineConfig } from 'tsup';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/shared/index.ts',
    'src/shared/errors.ts',
    'src/shared/types.ts',
    'src/auth/index.ts',
    'src/tenants/index.ts',
    'src/services/index.ts',
    'src/staff/index.ts',
    'src/users/index.ts',
    'src/availability/index.ts',
    'src/bookings/index.ts',
    'src/onboarding/index.ts',
  ],
  format: ['cjs', 'esm'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  external: ['@avabooking/db', '@prisma/client'],
});
