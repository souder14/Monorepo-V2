# Building a Scalable Next.js Monorepo Architecture (Cal.com Style)

This guide outlines how to replicate the architectural pattern used in Cal.com, which separates the application into a high-performance Monorepo with a hybrid API strategy (tRPC + REST) and shared business logic.

## 1. High-Level Concept

The core philosophy is **"Write Logic Once, Expose Everywhere."**

Instead of writing business logic directly inside Next.js API routes or tRPC procedures, you extract it into dedicated **Feature Packages**. This allows you to call the exact same booking logic from:
1.  **tRPC** (for your Frontend <-> Backend type-safety).
2.  **REST API** (for external partners/webhooks).
3.  **CLI / Scripts** (for cron jobs or admin tasks).

## 2. Directory Structure

Organize your code using a Monorepo tool like **Turborepo** with **Yarn Workspaces** or **PNPM**.

```text
my-app/
├── apps/
│   └── web/                 # Main Next.js Application
│       ├── pages/api/       # REST Endpoints (external)
│       └── app/             # App Router (UI)
├── packages/
│   ├── features/            # CORE LOGIC (The "Brain")
│   │   ├── bookings/        # Domain specific logic
│   │   └── auth/
│   ├── trpc/                # tRPC Router Definitions
│   │   ├── server/          # Routers & Procedures
│   │   └── react/           # React hooks
│   ├── db/                  # Prisma/Database Schema
│   └── ui/                  # Shared UI Components
├── package.json             # Root workspace config
└── turbo.json               # Pipeline config
```

## 3. Implementation Steps

### Step 1: Create the "Feature" Package
This is where your business logic lives. It should be framework-agnostic (pure TypeScript functions or classes).

**File:** `packages/features/bookings/BookingService.ts`
```typescript
import { db } from "@my-app/db";

export class BookingService {
  async createBooking(data: { userId: string; date: Date }) {
    // 1. Validation Logic
    if (data.date < new Date()) throw new Error("Invalid date");

    // 2. Database Interaction
    const booking = await db.booking.create({
      data: {
        userId: data.userId,
        date: data.date,
        status: "PENDING"
      }
    });

    // 3. Side Effects (Emails, etc.)
    await sendConfirmationEmail(booking.id);

    return booking;
  }
}
```

### Step 2: Expose via REST (Next.js API Route)
Use this for external integrations (e.g., Zapier, Webhooks).

**File:** `apps/web/pages/api/v1/book.ts`
```typescript
import type { NextApiRequest, NextApiResponse } from "next";
import { BookingService } from "@my-app/features/bookings/BookingService";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  try {
    const service = new BookingService();
    // Logic is reused here!
    const booking = await service.createBooking({
      userId: req.body.userId,
      date: new Date(req.body.date)
    });

    return res.status(200).json(booking);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
}
```

### Step 3: Expose via tRPC (For Frontend)
Use this for your own React frontend to get full end-to-end type safety.

**File:** `packages/trpc/server/routers/bookingRouter.ts`
```typescript
import { z } from "zod";
import { router, publicProcedure } from "../trpc";
import { BookingService } from "@my-app/features/bookings/BookingService";

export const bookingRouter = router({
  create: publicProcedure
    .input(z.object({ userId: z.string(), date: z.date() }))
    .mutation(async ({ input }) => {
      const service = new BookingService();
      // Exact same logic used here!
      return await service.createBooking(input);
    }),
});
```

### Step 4: Connecting Dependencies
Ensure your `apps/web/package.json` imports the local packages.

```json
{
  "name": "web",
  "dependencies": {
    "@my-app/features": "workspace:*",
    "@my-app/trpc": "workspace:*",
    "@my-app/db": "workspace:*",
    "next": "latest"
  }
}
```

## 4. Key Benefits of This Architecture

1.  **Code Reuse**: You don't duplicate validation or database logic between your API and your Frontend.
2.  **Type Safety**: The `packages/features` exports typed interfaces that both the API and tRPC consume.
3.  **Isolation**: You can test `BookingService` in isolation without spinning up a Next.js server.
4.  **Scalability**: If you decide to spin up a separate `apps/worker` for background jobs, it can simply import `@my-app/features` and process bookings without HTTP calls.
