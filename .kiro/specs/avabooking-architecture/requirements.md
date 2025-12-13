# Requirements Document

## Introduction

AVABooking is an AI-powered appointment booking application built as a scalable Next.js monorepo following Cal.com-style architecture patterns. The system enables service-based businesses to manage bookings, staff, services, and clients through a multi-tenant platform with AI-assisted scheduling capabilities. This specification defines the core architectural structure including the database package, feature packages with repositories and services, tRPC integration, and the application layer.

## Glossary

- **AVABooking**: The AI appointment booking application being developed
- **Tenant**: A business entity using the platform, identified by a unique slug/subdomain
- **Booking**: An appointment scheduled between a client and optionally a staff member for a service
- **Service**: A bookable offering provided by a tenant (e.g., haircut, consultation)
- **Staff**: An employee of a tenant who can be assigned to bookings
- **Client**: A customer who books appointments with a tenant
- **Repository**: A class that encapsulates all database queries for a specific domain entity
- **Service Layer**: Business logic classes that orchestrate operations across repositories
- **Feature Package**: A domain-specific package containing repositories, services, and types
- **tRPC**: Type-safe RPC framework for end-to-end type safety between frontend and backend
- **Prisma**: ORM used for database access and schema management

## Requirements

### Requirement 1: Database Package Structure

**User Story:** As a developer, I want a centralized database package that exports a singleton Prisma client, so that all parts of the application use the same connection pool and configuration.

#### Acceptance Criteria

1. WHEN the application initializes THEN the Database_Package SHALL export a singleton Prisma client instance to prevent multiple connection pools
2. WHEN a module imports the database client THEN the Database_Package SHALL provide type-safe access to all database models defined in the Prisma schema
3. WHEN the database client is used in development mode THEN the Database_Package SHALL reuse the existing client instance during hot-reloading
4. WHEN serializing database entities to JSON THEN the Database_Package SHALL provide serialization utilities that handle Date objects and BigInt values correctly
5. WHEN deserializing JSON back to database entities THEN the Database_Package SHALL restore Date objects and BigInt values to their original types

### Requirement 2: Booking Feature Package

**User Story:** As a developer, I want a bookings feature package with repository and service layers, so that booking logic is centralized and reusable across REST API, tRPC, and Server Components.

#### Acceptance Criteria

1. WHEN querying bookings THEN the Booking_Repository SHALL provide methods to find bookings by ID, tenant, client, staff, date range, and status
2. WHEN creating a booking THEN the Booking_Service SHALL validate that the requested time slot is available before persisting
3. WHEN creating a booking THEN the Booking_Service SHALL validate that the service exists and is active for the tenant
4. WHEN updating a booking status THEN the Booking_Service SHALL enforce valid status transitions (pending→confirmed→completed, pending→cancelled, confirmed→cancelled, confirmed→no_show)
5. WHEN cancelling a booking THEN the Booking_Service SHALL check cancellation policies and calculate any applicable fees
6. WHEN a booking is created or updated THEN the Booking_Service SHALL emit events for downstream processing (notifications, calendar sync)

### Requirement 3: Service Feature Package

**User Story:** As a developer, I want a services feature package with repository and service layers, so that service management logic is centralized and reusable.

#### Acceptance Criteria

1. WHEN querying services THEN the Service_Repository SHALL provide methods to find services by ID, tenant, category, and active status
2. WHEN creating a service THEN the Service_Service SHALL validate that required fields (name, duration, price) are provided and valid
3. WHEN updating a service THEN the Service_Service SHALL prevent deactivation if the service has future confirmed bookings
4. WHEN listing services for booking THEN the Service_Repository SHALL return only active services sorted by category and name

### Requirement 4: User and Staff Feature Package

**User Story:** As a developer, I want user and staff feature packages with repository and service layers, so that user management and staff scheduling logic is centralized.

#### Acceptance Criteria

1. WHEN querying users THEN the User_Repository SHALL provide methods to find users by ID, email, tenant, and role
2. WHEN querying staff THEN the Staff_Repository SHALL provide methods to find staff by ID, tenant, and availability
3. WHEN checking staff availability THEN the Staff_Service SHALL calculate available time slots based on working hours and existing bookings
4. WHEN creating a staff member THEN the Staff_Service SHALL validate that working hours are properly formatted and non-overlapping

### Requirement 5: Tenant Feature Package

**User Story:** As a developer, I want a tenant feature package with repository and service layers, so that multi-tenant operations are properly isolated and managed.

#### Acceptance Criteria

1. WHEN querying tenants THEN the Tenant_Repository SHALL provide methods to find tenants by ID, slug, and subdomain
2. WHEN resolving a tenant from a request THEN the Tenant_Service SHALL extract the tenant identifier from subdomain or slug parameter
3. WHEN performing any data operation THEN the Feature_Packages SHALL enforce tenant isolation by requiring tenant_id in all queries
4. WHEN a tenant is deactivated THEN the Tenant_Service SHALL prevent new bookings while preserving existing data

### Requirement 6: tRPC Integration

**User Story:** As a developer, I want tRPC routers that expose feature package functionality, so that the frontend has type-safe access to all booking operations.

#### Acceptance Criteria

1. WHEN defining tRPC procedures THEN the tRPC_Package SHALL use Zod schemas for input validation that match the service layer requirements
2. WHEN a tRPC procedure is called THEN the tRPC_Router SHALL instantiate the appropriate service and delegate to it
3. WHEN authentication is required THEN the tRPC_Context SHALL provide the authenticated user and resolved tenant to procedures
4. WHEN an error occurs in a service THEN the tRPC_Router SHALL transform service errors into appropriate TRPCError responses

### Requirement 7: REST API Integration

**User Story:** As a developer, I want REST API routes that expose feature package functionality, so that external integrations can access booking operations.

#### Acceptance Criteria

1. WHEN a REST endpoint receives a request THEN the API_Route SHALL validate the request body using the same validation logic as tRPC
2. WHEN a REST endpoint processes a request THEN the API_Route SHALL instantiate the appropriate service and delegate to it
3. WHEN authentication is required THEN the API_Route SHALL validate API keys or JWT tokens before processing
4. WHEN an error occurs in a service THEN the API_Route SHALL return appropriate HTTP status codes and error messages

### Requirement 8: Availability Calculation

**User Story:** As a client, I want to see available time slots when booking, so that I can choose a convenient appointment time.

#### Acceptance Criteria

1. WHEN calculating availability THEN the Availability_Service SHALL consider staff working hours for the requested date
2. WHEN calculating availability THEN the Availability_Service SHALL exclude time slots that overlap with existing confirmed bookings
3. WHEN calculating availability THEN the Availability_Service SHALL account for service duration when determining slot boundaries
4. WHEN calculating availability THEN the Availability_Service SHALL respect buffer times between appointments if configured by the tenant
5. WHEN no staff is specified THEN the Availability_Service SHALL aggregate availability across all active staff members

