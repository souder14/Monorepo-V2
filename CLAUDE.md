# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AvaBooking is a scalable booking platform monorepo built with Next.js 14+, following Cal.com's architectural patterns. It uses Turborepo with Yarn workspaces and features a hybrid API strategy (tRPC for internal type-safe APIs, REST for external integrations).

## Commands

### Development
- `yarn dev` - Start development server
- `yarn build` - Build all packages and apps
- `yarn clean` - Remove build artifacts

### Type Checking & Linting
- `yarn type-check` - Run TypeScript type checking
- `yarn type-check:ci --force` - Force type check (CI mode)
- `yarn lint` - Run ESLint
- `yarn lint:fix` - Run ESLint with auto-fix

### Testing
- `yarn test` - Run all unit tests
- `TZ=UTC yarn test` - Run tests with UTC timezone (recommended for date-dependent tests)
- `yarn workspace <workspace-name> test <filename>` - Run specific test file
- `yarn test:ui` - Run tests with Vitest UI

### Database
- `yarn db:generate` - Generate Prisma client
- `yarn db:push` - Push schema changes to database (dev)
- `yarn db:migrate` - Create and run migrations
- `yarn db:studio` - Open Prisma Studio

## Monorepo Structure

```
Monorepo V2/
├── apps/
│   └── web/app/              # Main Next.js application
│       ├── app/              # App Router pages & components
│       ├── components/       # React components
│       ├── lib/              # Utilities & helpers
│       └── hooks/            # Custom React hooks
├── packages/
│   ├── db/                   # Prisma schema, client, & migrations
│   ├── features/             # Business logic & domain services
│   │   ├── auth/             # Authentication & authorization
│   │   ├── bookings/         # Booking logic
│   │   ├── onboarding/       # Onboarding flow
│   │   ├── staff/            # Staff management
│   │   ├── tenants/          # Tenant/organization management
│   │   ├── services/         # External service integrations
│   │   ├── availability/     # Availability/scheduling
│   │   ├── users/            # User management
│   │   └── shared/           # Shared utilities, errors, types
│   └── trpc/                 # tRPC routers & procedures
└── agents/                   # AI development documentation
```

## Architecture Patterns

### Repository + DTO Pattern

The codebase follows a strict separation between data access and business logic:

1. **Repositories** (in `packages/features/*/repositories/`) handle all Prisma queries and return **DTOs** (Data Transfer Objects), not Prisma types
2. **Services** (in `packages/features/*/services/`) consume DTOs and contain business logic
3. **tRPC/REST APIs** consume services, never Prisma directly

This keeps the application ORM-agnostic and makes testing easier.

### Error Handling

- **Services/Repositories**: Use `ErrorWithCode` from `@avabooking/features/shared/errors`
  - `ValidationError` (400)
  - `NotFoundError` (404)
  - `ConflictError` (409)
  - `BookingError` (domain-specific)
  - `TenantInactiveError` (domain-specific)

- **tRPC procedures**: Use `TRPCError` from `@trpc/server` OR use `withErrorMapping()` wrapper to automatically convert `ErrorWithCode` to `TRPCError`

```typescript
// In services/repositories
throw new NotFoundError('Booking not found');

// In tRPC routers
import { withErrorMapping } from '@avabooking/trpc/server/errorMapper';
export const bookingRouter = router({
  get: publicProcedure
    .input(z.object({ id: z.string() }))
    .query(withErrorMapping(async ({ input }) => {
      return await bookingService.get(input.id);
    })),
});
```

### Database Query Guidelines

1. **Always use `select` instead of `include`** - better performance and prevents accidental exposure of sensitive fields
2. **Never expose `credential.key` fields** in API responses (calendar credentials, payment tokens)
3. Use database-level filtering (WHERE clauses) instead of JavaScript filtering
4. Aim for O(n) or O(n log n) complexity, avoid O(n²)

### Package Naming

- `@avabooking/db` - Database layer
- `@avabooking/features` - Business logic
- `@avabooking/trpc` - API layer

## File Naming Conventions

- **Services**: PascalCase with `Service` suffix (e.g., `BookingService.ts`)
- **Repositories**: PascalCase with `Repository` suffix (e.g., `BookingRepository.ts`)
- **Components**: PascalCase (e.g., `BookingForm.tsx`)
- **Utilities**: kebab-case (e.g., `date-utils.ts`)
- **Tests**: Source filename + `.test.ts`, `.spec.ts`, or `.property.test.ts` (for property-based tests)

## Testing

- **Unit tests**: Vitest with property-based testing using `fast-check`
- **Component tests**: Vitest with jsdom environment
- Test files are co-located with source code
- Property-based tests use `.property.test.ts` extension
- Use `TZ=UTC` for consistent date-related tests

## Import Guidelines

- Use `import type` for TypeScript-only imports
- Avoid barrel imports (import directly from source files)
- Only `@avabooking/db` should import Prisma client directly

## Documentation Reference

- `ARCHITECTURE_GUIDE.md` - Monorepo architecture patterns
- `DATABASE_ARCHITECTURE.md` - Database patterns and best practices
- `agents/README.md` - AI agent development guide
