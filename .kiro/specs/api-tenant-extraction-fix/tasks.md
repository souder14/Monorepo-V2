# Implementation Plan

- [ ] 1. Update extractTenant function with port stripping and validation




  - Modify the `extractTenant` function in `apps/web/pages/api/v1/_middleware.ts`
  - Add port stripping logic: split host at ':' and use left part
  - Add IPv4 detection regex: `/^\d{1,3}(\.\d{1,3}){3}$/`
  - Add subdomain validation regex: `/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i`
  - Update special hostname checks to include IP address detection
  - Preserve existing fallback behavior to query parameter
  - _Requirements: 1.1, 1.4, 2.1, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 5.1, 5.3, 5.4_

- [ ]* 1.1 Write property test for port stripping
  - **Property 1: Port stripping preserves hostname**
  - **Validates: Requirements 1.1, 1.2, 1.3**

- [ ] 1.2 Write property test for valid subdomain extraction

  - **Property 2: Valid subdomains are extracted correctly**
  - **Validates: Requirements 2.1, 3.4**

- [ ]* 1.3 Write property test for invalid subdomain rejection
  - **Property 3: Invalid subdomains trigger fallback**
  - **Validates: Requirements 2.2, 2.3, 2.4**

- [ ]* 1.4 Write property test for special hostname exclusion
  - **Property 4: Special hostnames are excluded**
  - **Validates: Requirements 3.1, 3.2, 3.3, 4.1, 4.2**

- [ ]* 1.5 Write property test for IPv4 detection
  - **Property 5: IPv4 detection is accurate**
  - **Validates: Requirements 4.1, 4.2, 4.3**

- [ ]* 1.6 Write property test for fallback behavior
  - **Property 6: Fallback behavior is preserved**
  - **Validates: Requirements 5.1, 5.2, 5.3**

- [ ]* 1.7 Write property test for subdomain precedence
  - **Property 7: Subdomain takes precedence over query parameter**
  - **Validates: Requirements 5.4**

- [ ]* 1.8 Write unit tests for specific examples
  - Test `tenant.localhost:3000` → extracts `tenant`
  - Test `mycompany.example.com:8080` → extracts `mycompany`
  - Test `localhost:3000` → returns null (falls back)
  - Test `www.example.com` → returns null (falls back)
  - Test `192.168.1.1:3000` → returns null (falls back)
  - Test empty subdomain → returns null
  - Test subdomain with special characters → returns null
  - Test no subdomain, query param present → returns query param
  - Test valid subdomain, query param present → returns subdomain
  - _Requirements: 1.2, 1.3, 3.1, 3.2, 4.1, 4.2, 5.2, 5.4_

- [ ] 2. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.
