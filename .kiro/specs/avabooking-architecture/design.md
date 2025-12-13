# Design Document: AVABooking Architecture

## Overview

This design document outlines the scalable monorepo architecture for AVABooking, an AI-powered appointment booking application. The architecture follows Cal.com-style patterns with a clear separation between database access (repositories), business logic (services), and API layers (tRPC/REST). The design emphasizes code reuse, type safety, and testability through dependency injection and layered abstractions.

## Architecture

The application follows a layered architecture within a Turborepo monorepo structure:

```
┌─────────────────────────────────────────────────────────────────┐
│                      Application Layer                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │  Next.js    │  │   tRPC      │  │     REST API            │ │
│  │  App Router │  │   Client    │  │     Routes              │ │
│  └──────┬──────┘  └──────┬──────┘  └───────────┬─────────────┘ │
└─────────┼────────────────┼─────────────────────┼───────────────┘
          │                │                     │
┌─────────┼────────────────┼─────────────────────┼───────────────┐
│         │         tRPC Router Layer            │               │
│         │    ┌───────────┴───────────┐         │               │
│         │    │  packages/trpc        │         │               │
│         │    │  - bookingRouter      │         │               │
│         │    │  - serviceRouter      │         │               │
│         │    │  - userRouter         │         │               │
│         │    │  - tenantRouter       │         │               │
│         │    └───────────┬───────────┘         │               │
└─────────┼────────────────┼─────────────────────┼───────────────┘
          │                │                     │
┌─────────┴────────────────┴─────────────────────┴───────────────┐
│                     Service Layer                               │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                 packages/features                        │   │
│  │  ┌──────────────┐ ┌──────────────┐ ┌──────────────────┐ │   │
│  │  │ BookingService│ │ServiceService│ │AvailabilityService│ │   │
│  │  └──────┬───────┘ └──────┬───────┘ └────────┬─────────┘ │   │
│  │         │                │                  │            │   │
│  │  ┌──────┴───────┐ ┌──────┴───────┐ ┌───────┴────────┐   │   │
│  │  │BookingRepo   │ │ServiceRepo   │ │StaffRepo       │   │   │
│  │  └──────────────┘ └──────────────┘ └────────────────┘   │   │
│  └─────────────────────────────────────────────────────────┘   │
└────────────────────────────────┬───────────────────────────────┘
                                 │
┌────────────────────────────────┴───────────────────────────────┐
│                     Database Layer                              │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                   packages/db                            │   │
│  │  - Singleton Prisma Client                               │   │
│  │  - Schema Definition                                     │   │
│  │  - Serialization Utilities                               │   │
│  └─────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────┘
```

### Directory Structure

```
avabooking/
├── apps/
│   └── web/                          # Next.js Application
│       ├── app/                      # App Router (UI)
│       │   ├── [tenant]/             # Tenant-scoped routes
│       │   ├── booking/              # Public booking flow
│       │   └── dashboard/            # Admin dashboard
│       └── pages/api/                # REST API endpoints
│           └── v1/
│               ├── bookings/
│               ├── services/
│               └── availability/
├── packages/
│   ├── db/                           # Database Package
│   │   ├── index.ts                  # Singleton client export
│   │   ├── client.ts                 # Prisma client setup
│   │   ├── serialization.ts          # JSON serialization utils
│   │   └── prisma/
│   │       └── schema.prisma         # Database schema
│   ├── features/                     # Feature Packages
│   │   ├── bookings/
│   │   │   ├── index.ts
│   │   │   ├── BookingRepository.ts
│   │   │   ├── BookingService.ts
│   │   │   ├── types.ts
│   │   │   └── validation.ts
│   │   ├── services/
│   │   │   ├── index.ts
│   │   │   ├── ServiceRepository.ts
│   │   │   ├── ServiceService.ts
│   │   │   └── types.ts
│   │   ├── users/
│   │   │   ├── index.ts
│   │   │   ├── UserRepository.ts
│   │   │   ├── UserService.ts
│   │   │   └── types.ts
│   │   ├── staff/
│   │   │   ├── index.ts
│   │   │   ├── StaffRepository.ts
│   │   │   ├── StaffService.ts
│   │   │   └── types.ts
│   │   ├── tenants/
│   │   │   ├── index.ts
│   │   │   ├── TenantRepository.ts
│   │   │   ├── TenantService.ts
│   │   │   └── types.ts
│   │   └── availability/
│   │       ├── index.ts
│   │       ├── AvailabilityService.ts
│   │       └── types.ts
│   └── trpc/                         # tRPC Package
│       ├── server/
│       │   ├── trpc.ts               # tRPC setup
│       │   ├── context.ts            # Request context
│       │   └── routers/
│       │       ├── index.ts          # Root router
│       │       ├── bookingRouter.ts
│       │       ├── serviceRouter.ts
│       │       ├── userRouter.ts
│       │       └── availabilityRouter.ts
│       └── react/
│           └── index.ts              # React hooks
├── package.json
└── turbo.json
```

## Components and Interfaces

### Database Package (`packages/db`)

#### PrismaClient Singleton

```typescript
// packages/db/client.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```

#### Serialization Utilities

```typescript
// packages/db/serialization.ts
export interface SerializationOptions {
  dateFormat?: 'iso' | 'timestamp';
}

export function serialize<T>(data: T, options?: SerializationOptions): string;
export function deserialize<T>(json: string): T;
```

### Feature Package Interfaces

#### Repository Base Interface

```typescript
// packages/features/shared/types.ts
import type { PrismaClient } from '@prisma/client';

export interface BaseRepository<T, CreateInput, UpdateInput> {
  findById(id: string): Promise<T | null>;
  findMany(filter: Record<string, unknown>): Promise<T[]>;
  create(data: CreateInput): Promise<T>;
  update(id: string, data: UpdateInput): Promise<T>;
  delete(id: string): Promise<void>;
}

export interface TenantScopedRepository<T, CreateInput, UpdateInput> 
  extends BaseRepository<T, CreateInput, UpdateInput> {
  findByTenant(tenantId: string): Promise<T[]>;
}
```

#### BookingRepository Interface

```typescript
// packages/features/bookings/types.ts
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show';

export interface Booking {
  id: string;
  tenantId: string;
  clientId: string;
  staffId: string | null;
  serviceId: string;
  startTime: Date;
  endTime: Date;
  status: BookingStatus;
  price: number;
  depositPaid: boolean;
  depositAmount: number;
  notes: string | null;
  internalNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateBookingInput {
  tenantId: string;
  clientId: string;
  staffId?: string;
  serviceId: string;
  startTime: Date;
  notes?: string;
}

export interface BookingFilter {
  tenantId: string;
  clientId?: string;
  staffId?: string;
  status?: BookingStatus;
  startDate?: Date;
  endDate?: Date;
}

export interface IBookingRepository {
  findById(id: string): Promise<Booking | null>;
  findByTenant(tenantId: string): Promise<Booking[]>;
  findByFilter(filter: BookingFilter): Promise<Booking[]>;
  findByDateRange(tenantId: string, start: Date, end: Date): Promise<Booking[]>;
  create(data: CreateBookingInput & { endTime: Date; price: number }): Promise<Booking>;
  updateStatus(id: string, status: BookingStatus): Promise<Booking>;
  delete(id: string): Promise<void>;
}
```

#### BookingService Interface

```typescript
// packages/features/bookings/BookingService.ts
export interface BookingServiceDeps {
  bookingRepo: IBookingRepository;
  serviceRepo: IServiceRepository;
  availabilityService: IAvailabilityService;
  eventEmitter: IEventEmitter;
}

export interface IBookingService {
  createBooking(input: CreateBookingInput): Promise<Booking>;
  confirmBooking(bookingId: string): Promise<Booking>;
  cancelBooking(bookingId: string, reason?: string): Promise<Booking>;
  completeBooking(bookingId: string): Promise<Booking>;
  markNoShow(bookingId: string): Promise<Booking>;
  getBookings(filter: BookingFilter): Promise<Booking[]>;
}

// Valid status transitions
export const VALID_STATUS_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled', 'no_show'],
  cancelled: [],
  completed: [],
  no_show: [],
};
```

#### AvailabilityService Interface

```typescript
// packages/features/availability/types.ts
export interface TimeSlot {
  start: Date;
  end: Date;
  staffId?: string;
}

export interface AvailabilityQuery {
  tenantId: string;
  serviceId: string;
  date: Date;
  staffId?: string;
}

export interface IAvailabilityService {
  getAvailableSlots(query: AvailabilityQuery): Promise<TimeSlot[]>;
  isSlotAvailable(tenantId: string, staffId: string | null, start: Date, end: Date): Promise<boolean>;
}
```

### tRPC Router Interfaces

```typescript
// packages/trpc/server/context.ts
import type { User, Tenant } from '@prisma/client';

export interface TRPCContext {
  user: User | null;
  tenant: Tenant | null;
  prisma: PrismaClient;
}

// packages/trpc/server/routers/bookingRouter.ts
import { z } from 'zod';

export const createBookingSchema = z.object({
  serviceId: z.string().uuid(),
  startTime: z.date(),
  staffId: z.string().uuid().optional(),
  notes: z.string().max(500).optional(),
});

export const bookingFilterSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'cancelled', 'completed', 'no_show']).optional(),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  staffId: z.string().uuid().optional(),
});
```

## Data Models

### Prisma Schema

```prisma
// packages/db/prisma/schema.prisma

model Tenant {
  id           String    @id @default(uuid())
  slug         String    @unique
  businessName String    @map("business_name")
  subdomain    String    @unique
  isActive     Boolean   @default(true) @map("is_active")
  settings     Json      @default("{}")
  aiConfig     Json      @default("{}") @map("ai_config")
  aiCredits    Int       @default(0) @map("ai_credits")
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")
  
  users        User[]
  staff        Staff[]
  services     Service[]
  bookings     Booking[]
  
  @@map("tenants")
}

model User {
  id                      String    @id @default(uuid())
  tenantId                String    @map("tenant_id")
  email                   String
  firstName               String?   @map("first_name")
  lastName                String?   @map("last_name")
  phone                   String?
  role                    UserRole  @default(client)
  authUserId              String?   @unique @map("auth_user_id")
  isActive                Boolean   @default(true) @map("is_active")
  profileImageUrl         String?   @map("profile_image_url")
  notificationPreferences Json      @default("{}") @map("notification_preferences")
  createdAt               DateTime  @default(now()) @map("created_at")
  updatedAt               DateTime  @updatedAt @map("updated_at")
  
  tenant                  Tenant    @relation(fields: [tenantId], references: [id])
  clientBookings          Booking[] @relation("ClientBookings")
  
  @@unique([tenantId, email])
  @@map("users")
}

model Staff {
  id             String   @id @default(uuid())
  tenantId       String   @map("tenant_id")
  userId         String?  @unique @map("user_id")
  name           String
  email          String
  phone          String?
  specialties    String[] @default([])
  commissionRate Decimal  @default(0) @map("commission_rate") @db.Decimal(5, 2)
  workingHours   Json     @default("{}") @map("working_hours")
  isActive       Boolean  @default(true) @map("is_active")
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")
  
  tenant         Tenant    @relation(fields: [tenantId], references: [id])
  bookings       Booking[]
  
  @@unique([tenantId, email])
  @@map("staff")
}

model Service {
  id              String   @id @default(uuid())
  tenantId        String   @map("tenant_id")
  name            String
  description     String?
  durationMinutes Int      @map("duration_minutes")
  price           Decimal  @db.Decimal(10, 2)
  category        String   @default("general")
  color           String   @default("#0ea5e9")
  isActive        Boolean  @default(true) @map("is_active")
  requiresDeposit Boolean  @default(false) @map("requires_deposit")
  depositAmount   Decimal  @default(0) @map("deposit_amount") @db.Decimal(10, 2)
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")
  
  tenant          Tenant    @relation(fields: [tenantId], references: [id])
  bookings        Booking[]
  
  @@map("services")
}

model Booking {
  id               String        @id @default(uuid())
  tenantId         String        @map("tenant_id")
  clientId         String        @map("client_id")
  staffId          String?       @map("staff_id")
  serviceId        String        @map("service_id")
  startTime        DateTime      @map("start_time")
  endTime          DateTime      @map("end_time")
  status           BookingStatus @default(pending)
  price            Decimal       @db.Decimal(10, 2)
  depositPaid      Boolean       @default(false) @map("deposit_paid")
  depositAmount    Decimal       @default(0) @map("deposit_amount") @db.Decimal(10, 2)
  notes            String?
  internalNotes    String?       @map("internal_notes")
  source           String        @default("web")
  calendarEventId  String?       @map("calendar_event_id")
  createdAt        DateTime      @default(now()) @map("created_at")
  updatedAt        DateTime      @updatedAt @map("updated_at")
  
  tenant           Tenant        @relation(fields: [tenantId], references: [id])
  client           User          @relation("ClientBookings", fields: [clientId], references: [id])
  staff            Staff?        @relation(fields: [staffId], references: [id])
  service          Service       @relation(fields: [serviceId], references: [id])
  
  @@index([tenantId, startTime])
  @@index([tenantId, status])
  @@index([staffId, startTime])
  @@map("bookings")
}

enum UserRole {
  admin
  staff
  client
}

enum BookingStatus {
  pending
  confirmed
  cancelled
  completed
  no_show
}
```

### Working Hours Schema

```typescript
// packages/features/staff/types.ts
export interface WorkingHours {
  [dayOfWeek: number]: DaySchedule | null; // 0 = Sunday, 6 = Saturday
}

export interface DaySchedule {
  start: string; // "09:00"
  end: string;   // "17:00"
  breaks?: Break[];
}

export interface Break {
  start: string;
  end: string;
}
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Singleton Client Identity

*For any* number of imports of the database client module, all imports SHALL return the same object reference.

**Validates: Requirements 1.1**

### Property 2: Serialization Round-Trip

*For any* valid database entity containing Date objects or BigInt values, serializing then deserializing SHALL produce an equivalent object with restored types.

**Validates: Requirements 1.4, 1.5**

### Property 3: Booking Slot Availability Validation

*For any* booking creation attempt where the requested time slot overlaps with an existing confirmed booking for the same staff member, the Booking_Service SHALL reject the creation.

**Validates: Requirements 2.2**

### Property 4: Service Existence Validation for Bookings

*For any* booking creation attempt, if the specified service does not exist or is inactive for the tenant, the Booking_Service SHALL reject the creation.

**Validates: Requirements 2.3**

### Property 5: Booking Status Transition Validity

*For any* booking status update attempt, the transition SHALL succeed only if the new status is in the valid transitions set for the current status (pending→[confirmed,cancelled], confirmed→[completed,cancelled,no_show], cancelled→[], completed→[], no_show→[]).

**Validates: Requirements 2.4**

### Property 6: Booking Event Emission

*For any* successful booking creation or status update, the Booking_Service SHALL emit exactly one corresponding event.

**Validates: Requirements 2.6**

### Property 7: Service Required Field Validation

*For any* service creation attempt missing name, duration, or price, or with invalid values (negative duration, negative price), the Service_Service SHALL reject the creation.

**Validates: Requirements 3.2**

### Property 8: Service Deactivation with Future Bookings

*For any* service deactivation attempt where the service has future confirmed bookings, the Service_Service SHALL reject the deactivation.

**Validates: Requirements 3.3**

### Property 9: Active Services Listing

*For any* service listing query for booking purposes, the result SHALL contain only active services and SHALL be sorted by category then name.

**Validates: Requirements 3.4**

### Property 10: Staff Availability Calculation

*For any* availability query for a staff member, the returned time slots SHALL be within the staff's working hours for that day and SHALL not overlap with any existing confirmed bookings.

**Validates: Requirements 4.3**

### Property 11: Working Hours Validation

*For any* staff creation or update with working hours, if any time ranges overlap within the same day, the Staff_Service SHALL reject the operation.

**Validates: Requirements 4.4**

### Property 12: Tenant Resolution

*For any* request with a subdomain or slug parameter, the Tenant_Service SHALL resolve to the correct tenant or return null if not found.

**Validates: Requirements 5.2**

### Property 13: Tenant Isolation

*For any* data query through a repository, the results SHALL contain only records belonging to the specified tenant_id.

**Validates: Requirements 5.3**

### Property 14: Deactivated Tenant Booking Prevention

*For any* booking creation attempt for a deactivated tenant, the Booking_Service SHALL reject the creation while existing bookings remain queryable.

**Validates: Requirements 5.4**

### Property 15: Availability Excludes Booked Slots

*For any* availability query, the returned time slots SHALL not overlap with any existing confirmed bookings for the relevant staff.

**Validates: Requirements 8.2**

### Property 16: Availability Respects Service Duration

*For any* returned availability slot, the duration between start and end SHALL be at least equal to the requested service's duration.

**Validates: Requirements 8.3**

### Property 17: Availability Respects Buffer Times

*For any* tenant with configured buffer times, the returned availability slots SHALL have at least the buffer duration between the end of any existing booking and the start of the available slot.

**Validates: Requirements 8.4**

### Property 18: Availability Aggregation Across Staff

*For any* availability query without a specific staff filter, the returned slots SHALL be the union of available slots across all active staff members.

**Validates: Requirements 8.5**

## Error Handling

### Error Types

```typescript
// packages/features/shared/errors.ts
export class ErrorWithCode extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = 'ErrorWithCode';
  }
}

// Domain-specific errors
export class BookingError extends ErrorWithCode {
  constructor(message: string, code: string) {
    super(message, `BOOKING_${code}`, 400);
  }
}

export class ValidationError extends ErrorWithCode {
  constructor(message: string, field?: string) {
    super(message, 'VALIDATION_ERROR', 400);
  }
}

export class NotFoundError extends ErrorWithCode {
  constructor(entity: string, id: string) {
    super(`${entity} with id ${id} not found`, 'NOT_FOUND', 404);
  }
}

export class ConflictError extends ErrorWithCode {
  constructor(message: string) {
    super(message, 'CONFLICT', 409);
  }
}

export class TenantInactiveError extends ErrorWithCode {
  constructor(tenantId: string) {
    super(`Tenant ${tenantId} is inactive`, 'TENANT_INACTIVE', 403);
  }
}
```

### Error Mapping

```typescript
// packages/trpc/server/errorMapper.ts
import { TRPCError } from '@trpc/server';
import { ErrorWithCode } from '@avabooking/features/shared/errors';

export function mapToTRPCError(error: unknown): TRPCError {
  if (error instanceof ErrorWithCode) {
    const codeMap: Record<number, TRPCError['code']> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
    };
    
    return new TRPCError({
      code: codeMap[error.statusCode] || 'INTERNAL_SERVER_ERROR',
      message: error.message,
      cause: error,
    });
  }
  
  return new TRPCError({
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred',
  });
}
```

## Testing Strategy

### Testing Framework

- **Unit Tests**: Jest with ts-jest for TypeScript support
- **Property-Based Tests**: fast-check library for generating random test inputs
- **Integration Tests**: Jest with test database (using Prisma migrations)

### Dual Testing Approach

The testing strategy employs both unit tests and property-based tests:

1. **Unit Tests** verify specific examples, edge cases, and integration points
2. **Property-Based Tests** verify universal properties that should hold across all valid inputs

### Property-Based Testing Requirements

- Each property-based test MUST run a minimum of 100 iterations
- Each property-based test MUST be tagged with a comment referencing the correctness property: `**Feature: avabooking-architecture, Property {number}: {property_text}**`
- Each correctness property MUST be implemented by a SINGLE property-based test

### Test Structure

```typescript
// packages/features/bookings/__tests__/BookingService.property.test.ts
import fc from 'fast-check';
import { BookingService } from '../BookingService';

describe('BookingService Properties', () => {
  /**
   * **Feature: avabooking-architecture, Property 5: Booking Status Transition Validity**
   */
  it('should only allow valid status transitions', () => {
    fc.assert(
      fc.property(
        fc.record({
          currentStatus: fc.constantFrom('pending', 'confirmed', 'cancelled', 'completed', 'no_show'),
          newStatus: fc.constantFrom('pending', 'confirmed', 'cancelled', 'completed', 'no_show'),
        }),
        ({ currentStatus, newStatus }) => {
          const validTransitions = VALID_STATUS_TRANSITIONS[currentStatus];
          const shouldSucceed = validTransitions.includes(newStatus);
          
          // Test that transition succeeds iff it's valid
          const result = service.canTransition(currentStatus, newStatus);
          return result === shouldSucceed;
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Test Generators

```typescript
// packages/features/bookings/__tests__/generators.ts
import fc from 'fast-check';
import type { CreateBookingInput, BookingStatus } from '../types';

export const bookingStatusArb = fc.constantFrom<BookingStatus>(
  'pending', 'confirmed', 'cancelled', 'completed', 'no_show'
);

export const createBookingInputArb = fc.record({
  tenantId: fc.uuid(),
  clientId: fc.uuid(),
  staffId: fc.option(fc.uuid(), { nil: undefined }),
  serviceId: fc.uuid(),
  startTime: fc.date({ min: new Date(), max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }),
  notes: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
});

export const timeSlotArb = fc.record({
  start: fc.date(),
  end: fc.date(),
}).filter(({ start, end }) => end > start);

export const workingHoursArb = fc.record({
  start: fc.stringMatching(/^([01]\d|2[0-3]):[0-5]\d$/),
  end: fc.stringMatching(/^([01]\d|2[0-3]):[0-5]\d$/),
}).filter(({ start, end }) => start < end);
```

### Unit Test Examples

```typescript
// packages/features/bookings/__tests__/BookingService.test.ts
describe('BookingService', () => {
  describe('createBooking', () => {
    it('should create a booking with valid input', async () => {
      // Specific example test
    });

    it('should reject booking for inactive service', async () => {
      // Edge case test
    });
  });
});
```

