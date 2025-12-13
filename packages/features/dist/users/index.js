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

// src/users/index.ts
var users_exports = {};
__export(users_exports, {
  UserRepository: () => UserRepository,
  UserService: () => UserService
});
module.exports = __toCommonJS(users_exports);

// src/users/UserRepository.ts
var userSelect = {
  id: true,
  tenantId: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  authUserId: true,
  isActive: true,
  profileImageUrl: true,
  notificationPreferences: true,
  createdAt: true,
  updatedAt: true
};
function transformUser(raw) {
  return {
    ...raw,
    role: raw.role,
    notificationPreferences: raw.notificationPreferences ?? {}
  };
}
var UserRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a user by ID
   * @param id - User UUID
   * @returns User or null if not found
   */
  async findById(id) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userSelect
    });
    if (!user) return null;
    return transformUser(user);
  }
  /**
   * Find a user by email within a tenant
   * @param tenantId - Tenant UUID
   * @param email - User email
   * @returns User or null if not found
   */
  async findByEmail(tenantId, email) {
    const user = await this.prisma.user.findUnique({
      where: {
        tenantId_email: { tenantId, email }
      },
      select: userSelect
    });
    if (!user) return null;
    return transformUser(user);
  }
  /**
   * Find all users for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of users
   */
  async findByTenant(tenantId) {
    const users = await this.prisma.user.findMany({
      where: { tenantId },
      select: userSelect,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }]
    });
    return users.map(transformUser);
  }
  /**
   * Find users by role within a tenant
   * @param tenantId - Tenant UUID
   * @param role - User role
   * @returns Array of users with the specified role
   */
  async findByRole(tenantId, role) {
    const users = await this.prisma.user.findMany({
      where: { tenantId, role },
      select: userSelect,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }]
    });
    return users.map(transformUser);
  }
  /**
   * Create a new user
   * @param data - User creation input
   * @returns Created user
   */
  async create(data) {
    const user = await this.prisma.user.create({
      data: {
        tenantId: data.tenantId,
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: data.role ?? "client",
        authUserId: data.authUserId,
        profileImageUrl: data.profileImageUrl,
        notificationPreferences: data.notificationPreferences ?? {}
      },
      select: userSelect
    });
    return transformUser(user);
  }
  /**
   * Update an existing user
   * @param id - User UUID
   * @param data - Fields to update
   * @returns Updated user
   */
  async update(id, data) {
    const updateData = {};
    if (data.email !== void 0) updateData.email = data.email;
    if (data.firstName !== void 0) updateData.firstName = data.firstName;
    if (data.lastName !== void 0) updateData.lastName = data.lastName;
    if (data.phone !== void 0) updateData.phone = data.phone;
    if (data.role !== void 0) updateData.role = data.role;
    if (data.authUserId !== void 0) updateData.authUserId = data.authUserId;
    if (data.isActive !== void 0) updateData.isActive = data.isActive;
    if (data.profileImageUrl !== void 0) updateData.profileImageUrl = data.profileImageUrl;
    if (data.notificationPreferences !== void 0) {
      updateData.notificationPreferences = data.notificationPreferences;
    }
    const user = await this.prisma.user.update({
      where: { id },
      data: updateData,
      select: userSelect
    });
    return transformUser(user);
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

// src/users/UserService.ts
var UserService = class {
  constructor(deps) {
    this.userRepo = deps.userRepo;
  }
  /**
   * Create a new user with tenant association
   * 
   * Validates that the email is not already in use within the tenant.
   * 
   * @param input - User creation input
   * @returns Created user
   * @throws ValidationError if email is invalid
   * @throws ConflictError if email already exists for the tenant
   */
  async createUser(input) {
    if (!this.isValidEmail(input.email)) {
      throw new ValidationError("Invalid email format", "email");
    }
    const existing = await this.userRepo.findByEmail(input.tenantId, input.email);
    if (existing) {
      throw new ConflictError(
        `User with email ${input.email} already exists for this tenant`
      );
    }
    return this.userRepo.create(input);
  }
  /**
   * Get user by ID
   * 
   * @param userId - User UUID
   * @returns User
   * @throws NotFoundError if user doesn't exist
   */
  async getUserById(userId) {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User", userId);
    }
    return user;
  }
  /**
   * Get user by email within a tenant
   * 
   * @param tenantId - Tenant UUID
   * @param email - User email
   * @returns User or null if not found
   */
  async getUserByEmail(tenantId, email) {
    return this.userRepo.findByEmail(tenantId, email);
  }
  /**
   * Get all users for a tenant
   * 
   * @param tenantId - Tenant UUID
   * @returns Array of users
   */
  async getUsersByTenant(tenantId) {
    return this.userRepo.findByTenant(tenantId);
  }
  /**
   * Get users by role within a tenant
   * 
   * @param tenantId - Tenant UUID
   * @param role - User role to filter by
   * @returns Array of users with the specified role
   */
  async getUsersByRole(tenantId, role) {
    return this.userRepo.findByRole(tenantId, role);
  }
  /**
   * Update an existing user
   * 
   * @param userId - User UUID
   * @param data - Fields to update
   * @returns Updated user
   * @throws NotFoundError if user doesn't exist
   * @throws ValidationError if email format is invalid
   * @throws ConflictError if email already exists for another user in the tenant
   */
  async updateUser(userId, data) {
    const existing = await this.userRepo.findById(userId);
    if (!existing) {
      throw new NotFoundError("User", userId);
    }
    if (data.email && !this.isValidEmail(data.email)) {
      throw new ValidationError("Invalid email format", "email");
    }
    if (data.email && data.email !== existing.email) {
      const emailConflict = await this.userRepo.findByEmail(
        existing.tenantId,
        data.email
      );
      if (emailConflict && emailConflict.id !== userId) {
        throw new ConflictError(
          `User with email ${data.email} already exists for this tenant`
        );
      }
    }
    return this.userRepo.update(userId, data);
  }
  /**
   * Validate email format
   * 
   * @param email - Email to validate
   * @returns true if email is valid
   */
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  UserRepository,
  UserService
});
//# sourceMappingURL=index.js.map