# Phone Verification Schema Migration

## Issues Identified

1. **Missing Audit Trail**: No `phoneVerifiedAt` timestamp for tracking when verification occurred
2. **Type Inconsistency**: `phoneVerified` is non-nullable while `phoneNumber` is nullable, creating invalid states

## Recommended Schema Changes

Add to `packages/db/prisma/schema.prisma`:

```prisma
model Tenant {
  // ... existing fields ...
  
  // Onboarding fields
  onboardingCompleted   Boolean   @default(false) @map("onboarding_completed")
  onboardingCompletedAt DateTime? @map("onboarding_completed_at")
  phoneNumber           String?   @map("phone_number")
  phoneVerified         Boolean   @default(false) @map("phone_verified")
  phoneVerifiedAt       DateTime? @map("phone_verified_at")  // NEW FIELD
  depositEnabled        Boolean   @default(false) @map("deposit_enabled")
  
  // ... rest of fields ...
}
```

## Migration Steps

1. **Create migration**:
   ```bash
   yarn workspace @/prisma db-migrate --name add_phone_verified_at
   ```

2. **Update TypeScript types** in `packages/features/src/tenants/types.ts`:
   ```typescript
   export interface Tenant {
     // ... existing fields ...
     phoneNumber: string | null;
     phoneVerified: boolean;
     phoneVerifiedAt: Date | null;  // NEW FIELD
     // ... rest of fields ...
   }
   ```

3. **Update repository select** in `packages/features/src/tenants/TenantRepository.ts`:
   ```typescript
   const tenantSelect = {
     // ... existing fields ...
     phoneNumber: true,
     phoneVerified: true,
     phoneVerifiedAt: true,  // NEW FIELD
     // ... rest of fields ...
   };
   ```

4. **Update `markPhoneVerified` method**:
   ```typescript
   async markPhoneVerified(id: string): Promise<Tenant> {
     const current = await this.prisma.tenant.findUnique({
       where: { id },
       select: { phoneNumber: true },
     });

     if (!current?.phoneNumber) {
       throw new Error('Cannot verify phone number: No phone number set for tenant');
     }

     const tenant = await this.prisma.tenant.update({
       where: { id },
       data: { 
         phoneVerified: true,
         phoneVerifiedAt: new Date(),  // NEW FIELD
       },
       select: tenantSelect,
     });

     return tenant as Tenant;
   }
   ```

5. **Update `updatePhoneNumber` method** to clear verification timestamp:
   ```typescript
   async updatePhoneNumber(id: string, phoneNumber: string): Promise<Tenant> {
     const tenant = await this.prisma.tenant.update({
       where: { id },
       data: { 
         phoneNumber, 
         phoneVerified: false,
         phoneVerifiedAt: null,  // Clear timestamp when phone changes
       },
       select: tenantSelect,
     });

     return tenant as Tenant;
   }
   ```

## PII Compliance Checklist

- [ ] Ensure `phoneNumber` is encrypted at rest in production database
- [ ] Verify no logging of `phoneNumber` in application logs
- [ ] Document data retention policy for phone numbers
- [ ] Implement GDPR/CCPA deletion procedures for phone data
- [ ] Add phone number to data export functionality
- [ ] Review access controls for phone number fields

## Testing

After migration, verify:

1. New tenants have `phoneVerifiedAt: null` by default
2. Calling `markPhoneVerified()` sets both `phoneVerified: true` and `phoneVerifiedAt: <timestamp>`
3. Calling `updatePhoneNumber()` resets both `phoneVerified: false` and `phoneVerifiedAt: null`
4. Cannot call `markPhoneVerified()` when `phoneNumber` is null

## Rollback Plan

If issues arise, rollback migration:

```bash
yarn workspace @/prisma db-migrate --rollback
```

Then remove the field from TypeScript types and repository.
