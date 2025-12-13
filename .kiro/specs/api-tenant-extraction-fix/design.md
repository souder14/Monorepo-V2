# Design Document

## Overview

This design addresses a bug in the `extractTenant` function within `apps/web/pages/api/v1/_middleware.ts`. The current implementation fails when the HTTP Host header includes a port number (e.g., `tenant.localhost:3000`), which is common in development environments and some deployment scenarios. The fix will implement a robust subdomain extraction pipeline that:

1. Strips port numbers from the host header
2. Validates extracted subdomains against security criteria
3. Detects and excludes IP addresses
4. Maintains backward compatibility with existing fallback behavior

This is a focused bug fix that improves reliability without changing the API surface or behavior for valid inputs.

## Architecture

The solution follows a pipeline architecture within the `extractTenant` function:

```
Host Header → Port Stripping → Subdomain Extraction → Validation → Return or Fallback
```

### Pipeline Stages

1. **Port Stripping**: Remove `:port` suffix from host header
2. **Subdomain Extraction**: Split by `.` and take first segment
3. **Validation**: Apply multiple validation checks in sequence
4. **Fallback**: If any stage fails, proceed to query parameter check

### Design Principles

- **Fail-safe**: Invalid inputs result in fallback, not errors
- **Single Responsibility**: Each validation is a separate, testable concern
- **Minimal Change**: Modify only the `extractTenant` function
- **No Breaking Changes**: Existing valid inputs continue to work

## Components and Interfaces

### Modified Function: `extractTenant`

```typescript
export function extractTenant(req: NextRequest): string | null
```

**Current Behavior:**
- Splits host by `.` and takes first segment
- Excludes `localhost` and `www`
- Falls back to query parameter `tenant`

**New Behavior:**
- Strips port from host before processing
- Validates subdomain format (alphanumeric + hyphens)
- Detects and excludes IP addresses
- Excludes `localhost` and `www`
- Falls back to query parameter `tenant`

### Internal Helper Functions (Optional)

While the implementation can be inline, these logical helpers clarify the design:

```typescript
// Strip port from host header
function stripPort(host: string): string

// Check if string is an IPv4 address
function isIPv4(host: string): boolean

// Validate subdomain format
function isValidSubdomain(subdomain: string): boolean
```

## Data Models

No new data models are required. The function continues to work with:

- **Input**: `NextRequest` object
- **Output**: `string | null` (tenant identifier or null)

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Port stripping preserves hostname

*For any* host string with a port, stripping the port should return only the hostname portion, and the hostname should not contain a colon
**Validates: Requirements 1.1, 1.2, 1.3**

### Property 2: Valid subdomains are extracted correctly

*For any* valid subdomain format (letters, numbers, hyphens, reasonable length), the extraction should return that subdomain when it's the first segment of a multi-segment hostname
**Validates: Requirements 2.1, 3.4**

### Property 3: Invalid subdomains trigger fallback

*For any* subdomain that fails validation (invalid characters, excessive length, empty), the function should return null from subdomain extraction and proceed to query parameter fallback
**Validates: Requirements 2.2, 2.3, 2.4**

### Property 4: Special hostnames are excluded

*For any* hostname that is `localhost`, `www`, or an IPv4 address, subdomain extraction should be skipped and the function should proceed to query parameter fallback
**Validates: Requirements 3.1, 3.2, 3.3, 4.1, 4.2**

### Property 5: IPv4 detection is accurate

*For any* string matching the IPv4 pattern `\d{1,3}.\d{1,3}.\d{1,3}.\d{1,3}`, the IP detection should return true, and for any string not matching this pattern, it should return false
**Validates: Requirements 4.1, 4.2, 4.3**

### Property 6: Fallback behavior is preserved

*For any* request where subdomain extraction returns null, the function should check the query parameter `tenant` and return its value if present, otherwise return null
**Validates: Requirements 5.1, 5.2, 5.3**

### Property 7: Subdomain takes precedence over query parameter

*For any* request with both a valid subdomain and a query parameter `tenant`, the function should return the subdomain value
**Validates: Requirements 5.4**

## Error Handling

This function does not throw errors. All validation failures result in:
1. Returning `null` from the subdomain extraction path
2. Proceeding to query parameter fallback
3. Ultimately returning `null` if no tenant identifier is found

This fail-safe approach ensures that invalid or malicious inputs cannot crash the API middleware.

## Testing Strategy

### Unit Tests

Unit tests will cover specific examples and edge cases:

1. **Port Stripping Examples**:
   - `tenant.localhost:3000` → extracts `tenant`
   - `mycompany.example.com:8080` → extracts `mycompany`
   - `example.com` (no port) → extracts `example`

2. **Special Hostname Examples**:
   - `localhost:3000` → returns null (falls back to query)
   - `www.example.com` → returns null (falls back to query)
   - `192.168.1.1:3000` → returns null (falls back to query)

3. **Validation Edge Cases**:
   - Empty subdomain → returns null
   - Subdomain with special characters → returns null
   - Very long subdomain → returns null
   - Valid alphanumeric with hyphens → extracts correctly

4. **Fallback Behavior**:
   - No subdomain, query param present → returns query param
   - No subdomain, no query param → returns null
   - Valid subdomain, query param present → returns subdomain

### Property-Based Tests

Property-based tests will verify universal properties across many generated inputs using **fast-check** (the standard PBT library for TypeScript/JavaScript). Each test will run a minimum of 100 iterations.

1. **Property 1: Port stripping preserves hostname**
   - Generate: random hostnames with random ports
   - Verify: stripped result contains no colon, matches hostname portion

2. **Property 2: Valid subdomains are extracted correctly**
   - Generate: valid subdomain + valid domain + optional port
   - Verify: extraction returns the subdomain

3. **Property 3: Invalid subdomains trigger fallback**
   - Generate: invalid subdomains (special chars, too long, empty)
   - Verify: extraction returns null

4. **Property 4: Special hostnames are excluded**
   - Generate: `localhost`, `www`, or IPv4 addresses with optional ports
   - Verify: extraction returns null

5. **Property 5: IPv4 detection is accurate**
   - Generate: valid IPv4 addresses and non-IPv4 strings
   - Verify: detection returns true for IPv4, false otherwise

6. **Property 6: Fallback behavior is preserved**
   - Generate: requests with no valid subdomain but with query params
   - Verify: function returns query param value

7. **Property 7: Subdomain takes precedence over query parameter**
   - Generate: requests with both valid subdomain and query param
   - Verify: function returns subdomain, not query param

Each property-based test will be tagged with:
```typescript
// Feature: api-tenant-extraction-fix, Property N: <property description>
```

## Implementation Notes

### Validation Rules

**Subdomain Format Validation**:
- Pattern: `/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i`
- Allows: letters, numbers, hyphens (not at start/end)
- Length: 1-63 characters (DNS label limit)

**IPv4 Detection**:
- Pattern: `/^\d{1,3}(\.\d{1,3}){3}$/`
- Matches: four dot-separated numeric segments
- Note: Does not validate ranges (0-255), as we only need to detect the format

### Code Location

- **File**: `apps/web/pages/api/v1/_middleware.ts`
- **Function**: `extractTenant`
- **Lines**: Approximately 22-40 (current implementation)

### Backward Compatibility

All existing valid inputs will continue to work:
- `tenant.example.com` → `tenant` (unchanged)
- `example.com?tenant=mycompany` → `mycompany` (unchanged)
- `localhost?tenant=test` → `test` (unchanged)

New inputs that previously failed will now work:
- `tenant.localhost:3000` → `tenant` (fixed)
- `mycompany.example.com:8080` → `mycompany` (fixed)

## Security Considerations

1. **Input Validation**: Subdomain validation prevents injection of malicious characters
2. **Length Limits**: 63-character limit prevents buffer overflow or DoS via extremely long inputs
3. **IP Exclusion**: Prevents confusion between IP addresses and subdomains
4. **Fail-Safe**: Invalid inputs cannot crash the middleware; they fall back gracefully

## Performance Considerations

- **Minimal Overhead**: Added operations are simple string operations (split, regex match)
- **No External Calls**: All validation is synchronous and in-memory
- **Early Exit**: Validation checks fail fast, minimizing wasted computation
- **Regex Efficiency**: Simple patterns with no backtracking

The performance impact is negligible (< 1ms per request).
