# Requirements Document

## Introduction

This specification addresses a bug in the REST API middleware's tenant extraction logic. Currently, the `extractTenant` function in `apps/web/pages/api/v1/_middleware.ts` fails to properly extract subdomains when the host header includes a port number (e.g., `tenant.localhost:3000`). This causes tenant resolution to fail in local development environments and any deployment scenarios where ports are included in the host header. The fix will implement robust subdomain extraction with proper validation.

## Glossary

- **API_Middleware**: The shared middleware layer for REST API routes that handles tenant resolution and authentication
- **Host_Header**: The HTTP Host header containing the domain name and optional port (e.g., `tenant.example.com:3000`)
- **Subdomain**: The leftmost part of a domain name used to identify a tenant (e.g., `tenant` in `tenant.example.com`)
- **Tenant_Slug**: An alternative identifier for a tenant passed via query parameter or request body
- **Port_Number**: The optional numeric suffix in a host header following a colon (e.g., `:3000`)

## Requirements

### Requirement 1: Port Stripping from Host Header

**User Story:** As a developer, I want the tenant extraction logic to handle host headers with ports, so that tenant resolution works correctly in development and non-standard port deployments.

#### Acceptance Criteria

1. WHEN the host header contains a port number THEN the API_Middleware SHALL strip the port before extracting the subdomain
2. WHEN the host header is `tenant.localhost:3000` THEN the API_Middleware SHALL extract `tenant` as the subdomain
3. WHEN the host header is `mycompany.example.com:8080` THEN the API_Middleware SHALL extract `mycompany` as the subdomain
4. WHEN the host header contains no port THEN the API_Middleware SHALL process it normally without errors

### Requirement 2: Subdomain Validation

**User Story:** As a security engineer, I want subdomain extraction to validate the extracted value, so that invalid or malicious subdomains are rejected.

#### Acceptance Criteria

1. WHEN extracting a subdomain THEN the API_Middleware SHALL validate it matches the pattern of letters, numbers, and hyphens only
2. WHEN the subdomain contains invalid characters THEN the API_Middleware SHALL reject it and fall back to query/body slug handling
3. WHEN the subdomain length exceeds reasonable limits THEN the API_Middleware SHALL reject it
4. WHEN the subdomain is empty or whitespace-only THEN the API_Middleware SHALL reject it

### Requirement 3: Special Hostname Handling

**User Story:** As a developer, I want common development hostnames to be excluded from tenant extraction, so that local development works without configuration.

#### Acceptance Criteria

1. WHEN the hostname is `localhost` THEN the API_Middleware SHALL skip subdomain extraction and fall back to slug parameter
2. WHEN the hostname is `www` THEN the API_Middleware SHALL skip subdomain extraction and fall back to slug parameter
3. WHEN the hostname is an IP address THEN the API_Middleware SHALL skip subdomain extraction and fall back to slug parameter
4. WHEN the hostname is a valid domain with a valid subdomain THEN the API_Middleware SHALL extract the subdomain

### Requirement 4: IP Address Detection

**User Story:** As a developer, I want IP addresses to be detected and excluded from subdomain extraction, so that direct IP access falls back to slug-based tenant resolution.

#### Acceptance Criteria

1. WHEN the host is an IPv4 address (e.g., `192.168.1.1`) THEN the API_Middleware SHALL detect it and skip subdomain extraction
2. WHEN the host is an IPv4 address with port (e.g., `192.168.1.1:3000`) THEN the API_Middleware SHALL detect it after port stripping
3. WHEN the host matches the IPv4 pattern THEN the API_Middleware SHALL use the regex `/^\d{1,3}(\.\d{1,3}){3}$/` for detection
4. WHEN an IP address is detected THEN the API_Middleware SHALL fall back to query/body slug handling

### Requirement 5: Fallback Behavior Preservation

**User Story:** As a developer, I want the existing fallback behavior to remain unchanged, so that query and body-based tenant resolution continues to work.

#### Acceptance Criteria

1. WHEN subdomain extraction fails or returns null THEN the API_Middleware SHALL check the query parameter `tenant` for a slug
2. WHEN no subdomain is found and no query parameter exists THEN the API_Middleware SHALL return null
3. WHEN validation rejects a subdomain THEN the API_Middleware SHALL proceed to query/body slug handling without throwing errors
4. WHEN both subdomain and query parameter are present THEN the API_Middleware SHALL prefer the subdomain
