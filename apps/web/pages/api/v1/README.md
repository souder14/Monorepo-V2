# REST API v1

This directory contains the REST API routes for AVABooking.

## Setup

Before using these API routes, ensure the workspace packages are built:

```bash
# From the workspace root
cd packages/db
yarn build

cd ../features
yarn build
```

## API Routes

### Bookings

- `POST /api/v1/bookings` - Create a new booking
- `GET /api/v1/bookings` - List bookings with filters
- `GET /api/v1/bookings/[id]` - Get booking by ID
- `PATCH /api/v1/bookings/[id]/status` - Update booking status

### Services

- `POST /api/v1/services` - Create a new service
- `GET /api/v1/services` - List services with filters
- `GET /api/v1/services/[id]` - Get service by ID
- `PATCH /api/v1/services/[id]` - Update service
- `DELETE /api/v1/services/[id]` - Delete service

### Availability

- `GET /api/v1/availability` - Get available time slots

## Authentication

Authentication middleware is currently a placeholder. The `_middleware.ts` file provides the structure for:
- Tenant resolution from subdomain or query parameter
- User authentication from Authorization header

## Error Handling

All routes use consistent error handling via `handleAPIError` utility:
- Returns structured error responses with error codes
- Maps service layer errors to appropriate HTTP status codes
- Provides field-level validation errors when applicable

## Request/Response Format

### Success Response
```json
{
  "data": { ... }
}
```

### Error Response
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Error message",
    "field": "fieldName" // optional
  }
}
```

## Dependencies

These routes depend on:
- `@avabooking/db` - Database client and types
- `@avabooking/features` - Service layer and repositories

Make sure these packages are added to `apps/web/app/package.json` dependencies.
