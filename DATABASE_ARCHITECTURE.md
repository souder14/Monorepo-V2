# Database Architecture & Pattern Guide

This guide outlines how to implement a scalable, reusable database architecture for a Next.js application, modeled after Cal.com's proven structure. This pattern ensures consistency across your REST API, tRPC endpoints, and Server Components.

## 1. The Core Philosophy

**"Centralize the Connection, Abstract the Logic."**

Instead of scattering database queries (e.g., `db.user.findMany...`) throughout your API routes and UI components, you layer your application:
1.  **Database Package:** A single source of truth for the database connection and schema.
2.  **Feature Packages:** Domain-specific "Repositories" that contain all the queries and mutations for a specific entity (e.g., Users, Bookings).
3.  **Application Layer:** Your Next.js App (API, tRPC, UI) simply calls these repositories.

## 2. Implementation Steps

### Step 1: The Shared Database Package

Create a dedicated package (e.g., `packages/db` or `packages/prisma`) to house your Prisma Client. This ensures every part of your app uses the same connection pool and configuration.

**Key Responsibilities:**
*   **Single Instance:** Export a singleton `prisma` instance to prevent multiple connection pools during hot-reloading.
*   **Extensions:** Apply global Prisma extensions here (e.g., for soft deletes, audit logging, or enforcing specific query rules).
*   **Read Replicas:** Optionally export a `readonlyPrisma` instance configured to connect to a database read replica for performance.

### Step 2: The Repository Pattern (Feature Packages)

This is the most critical step. Create a `packages/features` directory and organize it by domain (e.g., `users`, `auth`, `products`). Inside each, create a **Repository** class.

**Why a Repository?**
*   **Reusability:** The query to "find a user by email and include their profile" is written once and used by Auth, API, and tRPC.
*   **Encapsulation:** Complex logic (like "users belong to organizations, so check both tables") is hidden from the rest of the app.
*   **Testing:** You can easily mock the Repository class when testing your API.

**Structure Example:**
`packages/features/users/UserRepository.ts`
*   **Constructor:** Accepts the Prisma Client (allowing for dependency injection if needed).
*   **Methods:** `findById`, `findByEmail`, `createWithProfile`, `getTeamMembers`.
*   **Logic:** Contains the actual Prisma queries (e.g., `prisma.user.findUnique(...)`).

### Step 3: Consuming in Next.js (The Application Layer)

Now, your application simply uses these tools.

#### A. In REST API Routes (External Integrations)
For standard API endpoints (e.g., used by mobile apps or third parties):
1.  Import the singleton `prisma` client.
2.  Instantiate the Repository: `const userRepo = new UserRepository(prisma);`
3.  Call the method: `const user = await userRepo.findByEmail(req.body.email);`

#### B. In tRPC / Server Actions (Internal App Logic)
For your own frontend interactions:
1.  Use the Repository exactly the same way.
2.  Benefit: If you update the "find user" logic in the Repository (e.g., to add a new field), both your REST API and your Frontend automatically get the update.

#### C. In Server Components (App Router)
For data fetching in React Server Components:
1.  You *can* call Prisma directly for simple things.
2.  **Best Practice:** Use the Repository to ensure you aren't leaking logic or fetching sensitive fields (like password hashes) by accident.

## 3. Benefits of This Architecture

1.  **Type Safety:** Your Repositories return typed objects, ensuring your API and UI know exactly what data to expect.
2.  **Maintainability:** Database schema changes only break the Repositories, not every single API route. You fix it in one place.
3.  **Performance:** You can optimize queries inside the Repository (e.g., using `select` to fetch only necessary fields) without rewriting every endpoint.
4.  **Consistency:** Business rules (e.g., "A user cannot be deleted if they have active bookings") are enforced in the Repository/Service layer, so they apply everywhere.
