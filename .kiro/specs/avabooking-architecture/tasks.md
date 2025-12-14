# Implementation Plan

- [x] 1. Set up database package structure





  - [x] 1.1 Create packages/db directory and package.json with Prisma dependencies


    - Initialize package with @avabooking/db name
    - Add prisma, @prisma/client as dependencies
    - Configure TypeScript and build scripts
    - _Requirements: 1.1, 1.2_
  - [x] 1.2 Create Prisma schema with all models


    - Define Tenant, User, Staff, Service, Booking models
    - Add enums for UserRole and BookingStatus
    - Configure indexes for common query patterns
    - _Requirements: 1.2_
  - [x] 1.3 Implement singleton Prisma client


    - Create client.ts with global singleton pattern
    - Handle development hot-reload scenario
    - Export from index.ts
    - _Requirements: 1.1, 1.3_
  - [x] 1.4 Write property test for singleton client identity






    - **Property 1: Singleton Client Identity**
    - **Validates: Requirements 1.1**
  - [x] 1.5 Implement serialization utilities


    - Create serialize function for Date and BigInt handling
    - Create deserialize function to restore types
    - Export from serialization.ts
    - _Requirements: 1.4, 1.5_
  - [x] 1.6 Write property test for serialization round-trip






    - **Property 2: Serialization Round-Trip**
    - **Validates: Requirements 1.4, 1.5**

- [x] 2. Checkpoint - Ensure all tests pass





  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Create shared feature package utilities






  - [x] 3.1 Create packages/features directory structure

    - Initialize package with @avabooking/features name
    - Set up shared types and error classes
    - Configure TypeScript paths
    - _Requirements: 5.3_

  - [-] 3.2 Implement error classes

    - Create ErrorWithCode base class
    - Create BookingError, ValidationError, NotFoundError, ConflictError, TenantInactiveError
    - _Requirements: 6.4, 7.4_

- [x] 4. Implement tenant feature package





  - [x] 4.1 Create TenantRepository


    - Implement findById, findBySlug, findBySubdomain methods
    - Ensure all queries use select for performance
    - _Requirements: 5.1_

  - [x] 4.2 Create TenantService

    - Implement resolveTenant from request (subdomain/slug)
    - Implement tenant activation/deactivation logic
    - _Requirements: 5.2, 5.4_
  - [x] 4.3 Write property test for tenant resolution






    - **Property 12: Tenant Resolution**
    - **Validates: Requirements 5.2**
  - [x] 4.4 Write property test for tenant isolation






    - **Property 13: Tenant Isolation**
    - **Validates: Requirements 5.3**

- [x] 5. Implement service feature package





  - [x] 5.1 Create ServiceRepository


    - Implement findById, findByTenant, findByCategory, findActive methods
    - Implement create, update, delete methods
    - _Requirements: 3.1, 3.4_

  - [x] 5.2 Create ServiceService

    - Implement createService with validation
    - Implement updateService with deactivation checks
    - Implement listActiveServices with sorting
    - _Requirements: 3.2, 3.3, 3.4_
  - [x] 5.3 Write property test for service required field validation






    - **Property 7: Service Required Field Validation**
    - **Validates: Requirements 3.2**

  - [x] 5.4 Write property test for service deactivation with future bookings





    - **Property 8: Service Deactivation with Future Bookings**
    - **Validates: Requirements 3.3**
  - [x] 5.5 Write property test for active services listing






    - **Property 9: Active Services Listing**
    - **Validates: Requirements 3.4**

- [x] 6. Checkpoint - Ensure all tests pass





  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement staff feature package





  - [x] 7.1 Create StaffRepository


    - Implement findById, findByTenant, findByEmail methods
    - Implement create, update methods
    - _Requirements: 4.2_


  - [x] 7.2 Create StaffService





    - Implement createStaff with working hours validation
    - Implement updateStaff with working hours validation
    - _Requirements: 4.4_
  - [x] 7.3 Write property test for working hours validation






    - **Property 11: Working Hours Validation**
    - **Validates: Requirements 4.4**

- [x] 8. Implement user feature package




  - [x] 8.1 Create UserRepository


    - Implement findById, findByEmail, findByTenant, findByRole methods
    - Implement create, update methods
    - _Requirements: 4.1_
  - [x] 8.2 Create UserService


    - Implement user creation with tenant association
    - Implement user lookup methods
    - _Requirements: 4.1_

- [x] 9. Implement availability feature package




  - [x] 9.1 Create AvailabilityService


    - Implement getAvailableSlots method
    - Implement isSlotAvailable method
    - Handle working hours parsing and slot generation
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_
  - [x] 9.2 Write property test for availability excludes booked slots






    - **Property 15: Availability Excludes Booked Slots**
    - **Validates: Requirements 8.2**
  - [x] 9.3 Write property test for availability respects service duration






    - **Property 16: Availability Respects Service Duration**
    - **Validates: Requirements 8.3**
  - [x] 9.4 Write property test for availability respects buffer times






    - **Property 17: Availability Respects Buffer Times**
    - **Validates: Requirements 8.4**
  - [x] 9.5 Write property test for availability aggregation across staff






    - **Property 18: Availability Aggregation Across Staff**
    - **Validates: Requirements 8.5**

- [x] 10. Checkpoint - Ensure all tests pass







  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Implement booking feature package





  - [x] 11.1 Create BookingRepository


    - Implement findById, findByTenant, findByFilter, findByDateRange methods
    - Implement create, updateStatus, delete methods
    - _Requirements: 2.1_
  - [x] 11.2 Create BookingService


    - Implement createBooking with slot and service validation
    - Implement status transition methods (confirm, cancel, complete, markNoShow)
    - Implement event emission for booking changes
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6_
  - [x] 11.3 Write property test for booking slot availability validation













    - **Property 3: Booking Slot Availability Validation**
    - **Validates: Requirements 2.2**
  - [x] 11.4 Write property test for service existence validation






    - **Property 4: Service Existence Validation for Bookings**
    - **Validates: Requirements 2.3**
  - [x] 11.5 Write property test for booking status transition validity






    - **Property 5: Booking Status Transition Validity**
    - **Validates: Requirements 2.4**
  - [x] 11.6 Write property test for booking event emission






    - **Property 6: Booking Event Emission**
    - **Validates: Requirements 2.6**
  - [x] 11.7 Write property test for deactivated tenant booking prevention






    - **Property 14: Deactivated Tenant Booking Prevention**
    - **Validates: Requirements 5.4**
  - [x] 11.8 Write property test for staff availability calculation






    - **Property 10: Staff Availability Calculation**
    - **Validates: Requirements 4.3**

- [x] 12. Checkpoint - Ensure all tests pass





  - Ensure all tests pass, ask the user if questions arise.

- [x] 13. Set up tRPC package





  - [x] 13.1 Create packages/trpc directory and package.json


    - Initialize package with @/trpc name
    - Add @trpc/server, @trpc/client, @trpc/react-query, zod dependencies
    - _Requirements: 6.1_
  - [x] 13.2 Create tRPC base setup


    - Create trpc.ts with router and procedure definitions
    - Create context.ts with user/tenant resolution
    - Create error mapper for service errors to TRPCError
    - _Requirements: 6.2, 6.3, 6.4_
  - [x] 13.3 Create booking router


    - Define Zod schemas for booking inputs
    - Implement create, list, getById, updateStatus procedures
    - Wire to BookingService
    - _Requirements: 6.1, 6.2_
  - [x] 13.4 Create service router


    - Define Zod schemas for service inputs
    - Implement create, list, getById, update procedures
    - Wire to ServiceService
    - _Requirements: 6.1, 6.2_
  - [x] 13.5 Create availability router


    - Define Zod schemas for availability queries
    - Implement getSlots procedure
    - Wire to AvailabilityService
    - _Requirements: 6.1, 6.2_
  - [x] 13.6 Create root router and React hooks


    - Combine all routers into appRouter
    - Export React Query hooks for frontend
    - _Requirements: 6.1_

- [x] 14. Set up REST API routes





  - [x] 14.1 Create API route structure in apps/web


    - Create pages/api/v1 directory structure
    - Set up shared middleware for auth and tenant resolution
    - _Requirements: 7.1, 7.3_
  - [x] 14.2 Create bookings API routes


    - Implement POST /api/v1/bookings (create)
    - Implement GET /api/v1/bookings (list)
    - Implement GET /api/v1/bookings/[id] (get by id)
    - Implement PATCH /api/v1/bookings/[id]/status (update status)
    - _Requirements: 7.1, 7.2_
  - [x] 14.3 Create services API routes


    - Implement CRUD endpoints for services
    - _Requirements: 7.1, 7.2_

  - [x] 14.4 Create availability API routes

    - Implement GET /api/v1/availability
    - _Requirements: 7.1, 7.2_

- [x] 15. Checkpoint - Ensure all tests pass





  - Ensure all tests pass, ask the user if questions arise.

- [x] 16. Wire packages to Next.js app

  - [x] 16.1 Update apps/web/app/package.json
    - Add workspace dependencies for @avabooking/db, @avabooking/features, @avabooking/trpc
    - _Requirements: 6.2, 7.2_

  - [x] 16.2 Set up tRPC provider in app
    - Create tRPC client configuration
    - Wrap app with QueryClientProvider and tRPC provider
    - _Requirements: 6.2_

  - [x] 16.3 Update existing booking components to use tRPC

    - Replace direct API calls with tRPC hooks
    - Update BookingCalendar to use availability router
    - _Requirements: 6.2_

- [ ] 17. Final Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

