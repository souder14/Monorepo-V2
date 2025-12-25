"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/tenants/index.ts
var tenants_exports = {};
__export(tenants_exports, {
  TenantRepository: () => TenantRepository,
  TenantService: () => TenantService
});
module.exports = __toCommonJS(tenants_exports);

// src/tenants/TenantRepository.ts
var tenantSelect = {
  id: true,
  slug: true,
  businessName: true,
  subdomain: true,
  isActive: true,
  settings: true,
  aiConfig: true,
  aiCredits: true,
  // Onboarding fields
  onboardingCompleted: true,
  onboardingCompletedAt: true,
  phoneNumber: true,
  phoneVerified: true,
  depositEnabled: true,
  createdAt: true,
  updatedAt: true
};
var TenantRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a tenant by ID
   * @param id - Tenant UUID
   * @returns Tenant or null if not found
   */
  async findById(id) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Find a tenant by slug
   * @param slug - Unique tenant slug
   * @returns Tenant or null if not found
   */
  async findBySlug(slug) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Find a tenant by subdomain
   * @param subdomain - Unique tenant subdomain
   * @returns Tenant or null if not found
   */
  async findBySubdomain(subdomain) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { subdomain },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Create a new tenant
   * @param data - Tenant creation input
   * @returns Created tenant
   */
  async create(data) {
    const tenant = await this.prisma.tenant.create({
      data: {
        slug: data.slug,
        businessName: data.businessName,
        subdomain: data.subdomain,
        settings: data.settings ?? {},
        aiConfig: data.aiConfig ?? {}
      },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Update an existing tenant
   * @param id - Tenant UUID
   * @param data - Fields to update
   * @returns Updated tenant
   */
  async update(id, data) {
    const updateData = {};
    if (data.businessName !== void 0) updateData.businessName = data.businessName;
    if (data.settings !== void 0) updateData.settings = data.settings;
    if (data.aiConfig !== void 0) updateData.aiConfig = data.aiConfig;
    if (data.aiCredits !== void 0) updateData.aiCredits = data.aiCredits;
    if (data.isActive !== void 0) updateData.isActive = data.isActive;
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: updateData,
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Update tenant phone number
   * @param id - Tenant UUID
   * @param phoneNumber - Normalized phone number in E.164 format
   * @returns Updated tenant
   * @remarks Always resets phoneVerified to false when phone number changes
   * @security phoneNumber is PII - ensure proper encryption and logging policies
   */
  async updatePhoneNumber(id, phoneNumber) {
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: {
        phoneNumber,
        phoneVerified: false
        // Always reset verification when phone changes
      },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Mark tenant phone as verified
   * @param id - Tenant UUID
   * @returns Updated tenant
   * @throws Error if no phone number is set (enforces invariant)
   * @remarks Enforces invariant: phoneVerified can only be true when phoneNumber exists
   */
  async markPhoneVerified(id) {
    const current = await this.prisma.tenant.findUnique({
      where: { id },
      select: { phoneNumber: true }
    });
    if (!current?.phoneNumber) {
      throw new Error("Cannot verify phone number: No phone number set for tenant");
    }
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: { phoneVerified: true },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Update tenant deposit preference
   * @param id - Tenant UUID
   * @param enabled - Whether deposits are enabled
   * @returns Updated tenant
   */
  async updateDepositPreference(id, enabled) {
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: { depositEnabled: enabled },
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Mark tenant onboarding as complete
   * @param id - Tenant UUID
   * @returns Updated tenant
   */
  async markOnboardingComplete(id) {
    const current = await this.prisma.tenant.findUnique({
      where: { id },
      select: { onboardingCompleted: true }
    });
    const data = {
      onboardingCompleted: true
    };
    if (!current?.onboardingCompleted) {
      data.onboardingCompletedAt = /* @__PURE__ */ new Date();
    }
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data,
      select: tenantSelect
    });
    return tenant;
  }
  /**
   * Update tenant settings
   * @param id - Tenant UUID
   * @param settings - New settings object (will be merged with existing settings)
   * @returns Updated tenant
   */
  async updateSettings(id, settings) {
    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: { settings },
      select: tenantSelect
    });
    return tenant;
  }
};

// src/shared/errors.ts
var ErrorWithCode = class extends Error {
  constructor(message, code, statusCode = 400) {
    super(message);
    this.name = "ErrorWithCode";
    this.code = code;
    this.statusCode = statusCode;
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
};
var NotFoundError = class extends ErrorWithCode {
  constructor(entity, id) {
    super(`${entity} with id ${id} not found`, "NOT_FOUND", 404);
    this.name = "NotFoundError";
    this.entity = entity;
    this.entityId = id;
  }
};
var TenantInactiveError = class extends ErrorWithCode {
  constructor(tenantId) {
    super(`Tenant ${tenantId} is inactive`, "TENANT_INACTIVE", 403);
    this.name = "TenantInactiveError";
    this.tenantId = tenantId;
  }
};

// src/tenants/TenantService.ts
var TenantService = class {
  constructor(deps) {
    this.tenantRepo = deps.tenantRepo;
  }
  /**
   * Resolve tenant from request context (subdomain or slug)
   * 
   * Priority: subdomain > slug
   * 
   * @param context - Request context containing subdomain or slug
   * @returns Resolved tenant or null if not found
   */
  async resolveTenant(context) {
    if (context.subdomain) {
      const tenant = await this.tenantRepo.findBySubdomain(context.subdomain);
      if (tenant) {
        return tenant;
      }
    }
    if (context.slug) {
      const tenant = await this.tenantRepo.findBySlug(context.slug);
      if (tenant) {
        return tenant;
      }
    }
    return null;
  }
  /**
   * Get tenant by ID
   * 
   * @param id - Tenant UUID
   * @returns Tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async getTenantById(id) {
    const tenant = await this.tenantRepo.findById(id);
    if (!tenant) {
      throw new NotFoundError("Tenant", id);
    }
    return tenant;
  }
  /**
   * Activate a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Updated tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async activateTenant(tenantId) {
    const existing = await this.tenantRepo.findById(tenantId);
    if (!existing) {
      throw new NotFoundError("Tenant", tenantId);
    }
    if (existing.isActive) {
      return existing;
    }
    return this.tenantRepo.update(tenantId, { isActive: true });
  }
  /**
   * Deactivate a tenant
   * 
   * Deactivated tenants cannot create new bookings but existing
   * data remains queryable.
   * 
   * @param tenantId - Tenant UUID
   * @returns Updated tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async deactivateTenant(tenantId) {
    const existing = await this.tenantRepo.findById(tenantId);
    if (!existing) {
      throw new NotFoundError("Tenant", tenantId);
    }
    if (!existing.isActive) {
      return existing;
    }
    return this.tenantRepo.update(tenantId, { isActive: false });
  }
  /**
   * Check if a tenant is active
   * 
   * @param tenantId - Tenant UUID
   * @returns true if tenant is active
   * @throws NotFoundError if tenant doesn't exist
   */
  async isTenantActive(tenantId) {
    const tenant = await this.getTenantById(tenantId);
    return tenant.isActive;
  }
  /**
   * Ensure tenant is active, throwing if not
   * 
   * Use this before operations that require an active tenant
   * (e.g., creating bookings)
   * 
   * @param tenantId - Tenant UUID
   * @throws NotFoundError if tenant doesn't exist
   * @throws TenantInactiveError if tenant is deactivated
   */
  async ensureTenantActive(tenantId) {
    const tenant = await this.getTenantById(tenantId);
    if (!tenant.isActive) {
      throw new TenantInactiveError(tenantId);
    }
    return tenant;
  }
  /**
   * Update tenant settings
   * 
   * @param tenantId - Tenant UUID
   * @param data - Fields to update
   * @returns Updated tenant
   * @throws NotFoundError if tenant doesn't exist
   */
  async updateTenant(tenantId, data) {
    const existing = await this.tenantRepo.findById(tenantId);
    if (!existing) {
      throw new NotFoundError("Tenant", tenantId);
    }
    return this.tenantRepo.update(tenantId, data);
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  TenantRepository,
  TenantService
});
//# sourceMappingURL=index.js.map