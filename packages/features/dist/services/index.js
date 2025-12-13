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

// src/services/index.ts
var services_exports = {};
__export(services_exports, {
  ServiceRepository: () => ServiceRepository,
  ServiceService: () => ServiceService
});
module.exports = __toCommonJS(services_exports);

// src/services/ServiceRepository.ts
var serviceSelect = {
  id: true,
  tenantId: true,
  name: true,
  description: true,
  durationMinutes: true,
  price: true,
  category: true,
  color: true,
  isActive: true,
  requiresDeposit: true,
  depositAmount: true,
  createdAt: true,
  updatedAt: true
};
var ServiceRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a service by ID
   * @param id - Service UUID
   * @returns Service or null if not found
   */
  async findById(id) {
    const service = await this.prisma.service.findUnique({
      where: { id },
      select: serviceSelect
    });
    return service;
  }
  /**
   * Find all services for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of services
   */
  async findByTenant(tenantId) {
    const services = await this.prisma.service.findMany({
      where: { tenantId },
      select: serviceSelect,
      orderBy: [{ category: "asc" }, { name: "asc" }]
    });
    return services;
  }
  /**
   * Find services by category for a tenant
   * @param tenantId - Tenant UUID
   * @param category - Service category
   * @returns Array of services in the category
   */
  async findByCategory(tenantId, category) {
    const services = await this.prisma.service.findMany({
      where: { tenantId, category },
      select: serviceSelect,
      orderBy: { name: "asc" }
    });
    return services;
  }
  /**
   * Find active services for a tenant, sorted by category then name
   * Used for booking service selection
   * @param tenantId - Tenant UUID
   * @returns Array of active services sorted by category and name
   */
  async findActive(tenantId) {
    const services = await this.prisma.service.findMany({
      where: { tenantId, isActive: true },
      select: serviceSelect,
      orderBy: [{ category: "asc" }, { name: "asc" }]
    });
    return services;
  }
  /**
   * Create a new service
   * @param data - Service creation input
   * @returns Created service
   */
  async create(data) {
    const service = await this.prisma.service.create({
      data: {
        tenantId: data.tenantId,
        name: data.name,
        description: data.description,
        durationMinutes: data.durationMinutes,
        price: data.price,
        category: data.category ?? "general",
        color: data.color ?? "#0ea5e9",
        requiresDeposit: data.requiresDeposit ?? false,
        depositAmount: data.depositAmount ?? 0
      },
      select: serviceSelect
    });
    return service;
  }
  /**
   * Update an existing service
   * @param id - Service UUID
   * @param data - Fields to update
   * @returns Updated service
   */
  async update(id, data) {
    const service = await this.prisma.service.update({
      where: { id },
      data,
      select: serviceSelect
    });
    return service;
  }
  /**
   * Delete a service
   * @param id - Service UUID
   */
  async delete(id) {
    await this.prisma.service.delete({
      where: { id }
    });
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
var ValidationError = class extends ErrorWithCode {
  constructor(message, field) {
    super(message, "VALIDATION_ERROR", 400);
    this.name = "ValidationError";
    this.field = field;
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
var ConflictError = class extends ErrorWithCode {
  constructor(message) {
    super(message, "CONFLICT", 409);
    this.name = "ConflictError";
  }
};

// src/services/ServiceService.ts
var ServiceService = class {
  constructor(deps) {
    this.serviceRepo = deps.serviceRepo;
    this.prisma = deps.prisma;
  }
  /**
   * Validate service creation input
   * @throws ValidationError if validation fails
   */
  validateCreateInput(input) {
    if (!input.name || input.name.trim().length === 0) {
      throw new ValidationError("Service name is required", "name");
    }
    if (input.durationMinutes === void 0 || input.durationMinutes === null) {
      throw new ValidationError("Service duration is required", "durationMinutes");
    }
    if (input.durationMinutes <= 0) {
      throw new ValidationError("Service duration must be positive", "durationMinutes");
    }
    if (input.price === void 0 || input.price === null) {
      throw new ValidationError("Service price is required", "price");
    }
    if (input.price < 0) {
      throw new ValidationError("Service price cannot be negative", "price");
    }
    if (input.depositAmount !== void 0 && input.depositAmount < 0) {
      throw new ValidationError("Deposit amount cannot be negative", "depositAmount");
    }
  }
  /**
   * Validate service update input
   * @throws ValidationError if validation fails
   */
  validateUpdateInput(input) {
    if (input.name !== void 0 && input.name.trim().length === 0) {
      throw new ValidationError("Service name cannot be empty", "name");
    }
    if (input.durationMinutes !== void 0 && input.durationMinutes <= 0) {
      throw new ValidationError("Service duration must be positive", "durationMinutes");
    }
    if (input.price !== void 0 && input.price < 0) {
      throw new ValidationError("Service price cannot be negative", "price");
    }
    if (input.depositAmount !== void 0 && input.depositAmount < 0) {
      throw new ValidationError("Deposit amount cannot be negative", "depositAmount");
    }
  }
  /**
   * Check if service has future confirmed bookings
   * @param serviceId - Service UUID
   * @returns true if service has future confirmed bookings
   */
  async hasFutureConfirmedBookings(serviceId) {
    const count = await this.prisma.booking.count({
      where: {
        serviceId,
        status: "confirmed",
        startTime: { gt: /* @__PURE__ */ new Date() }
      }
    });
    return count > 0;
  }
  /**
   * Create a new service with validation
   * 
   * @param input - Service creation input
   * @returns Created service
   * @throws ValidationError if required fields are missing or invalid
   */
  async createService(input) {
    this.validateCreateInput(input);
    return this.serviceRepo.create({
      ...input,
      name: input.name.trim()
    });
  }
  /**
   * Update an existing service
   * 
   * Prevents deactivation if service has future confirmed bookings.
   * 
   * @param serviceId - Service UUID
   * @param input - Fields to update
   * @returns Updated service
   * @throws NotFoundError if service doesn't exist
   * @throws ValidationError if input is invalid
   * @throws ConflictError if trying to deactivate with future bookings
   */
  async updateService(serviceId, input) {
    const existing = await this.serviceRepo.findById(serviceId);
    if (!existing) {
      throw new NotFoundError("Service", serviceId);
    }
    this.validateUpdateInput(input);
    if (input.isActive === false && existing.isActive) {
      const hasFutureBookings = await this.hasFutureConfirmedBookings(serviceId);
      if (hasFutureBookings) {
        throw new ConflictError(
          "Cannot deactivate service with future confirmed bookings"
        );
      }
    }
    const updateData = { ...input };
    if (updateData.name) {
      updateData.name = updateData.name.trim();
    }
    return this.serviceRepo.update(serviceId, updateData);
  }
  /**
   * Get a service by ID
   * 
   * @param serviceId - Service UUID
   * @returns Service
   * @throws NotFoundError if service doesn't exist
   */
  async getServiceById(serviceId) {
    const service = await this.serviceRepo.findById(serviceId);
    if (!service) {
      throw new NotFoundError("Service", serviceId);
    }
    return service;
  }
  /**
   * List all services for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of services
   */
  async listServices(tenantId) {
    return this.serviceRepo.findByTenant(tenantId);
  }
  /**
   * List active services for booking purposes
   * 
   * Returns only active services sorted by category then name.
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of active services sorted by category and name
   */
  async listActiveServices(tenantId) {
    return this.serviceRepo.findActive(tenantId);
  }
  /**
   * List services by category
   * 
   * @param tenantId - Tenant UUID
   * @param category - Service category
   * @returns Array of services in the category
   */
  async listServicesByCategory(tenantId, category) {
    return this.serviceRepo.findByCategory(tenantId, category);
  }
  /**
   * Deactivate a service
   * 
   * Convenience method for deactivating a service.
   * 
   * @param serviceId - Service UUID
   * @returns Updated service
   * @throws NotFoundError if service doesn't exist
   * @throws ConflictError if service has future confirmed bookings
   */
  async deactivateService(serviceId) {
    return this.updateService(serviceId, { isActive: false });
  }
  /**
   * Activate a service
   * 
   * @param serviceId - Service UUID
   * @returns Updated service
   * @throws NotFoundError if service doesn't exist
   */
  async activateService(serviceId) {
    return this.updateService(serviceId, { isActive: true });
  }
  /**
   * Delete a service
   * 
   * @param serviceId - Service UUID
   * @throws NotFoundError if service doesn't exist
   * @throws ConflictError if service has any bookings
   */
  async deleteService(serviceId) {
    const existing = await this.serviceRepo.findById(serviceId);
    if (!existing) {
      throw new NotFoundError("Service", serviceId);
    }
    const bookingCount = await this.prisma.booking.count({
      where: { serviceId }
    });
    if (bookingCount > 0) {
      throw new ConflictError(
        "Cannot delete service with existing bookings. Consider deactivating instead."
      );
    }
    await this.serviceRepo.delete(serviceId);
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  ServiceRepository,
  ServiceService
});
//# sourceMappingURL=index.js.map