"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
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
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  AuthError: () => AuthError,
  AuthRepository: () => AuthRepository,
  AuthService: () => AuthService,
  AvailabilityService: () => AvailabilityService,
  BookingError: () => BookingError,
  BookingRepository: () => BookingRepository,
  BookingService: () => BookingService,
  ConflictError: () => ConflictError,
  ErrorWithCode: () => ErrorWithCode,
  NotFoundError: () => NotFoundError,
  TenantInactiveError: () => TenantInactiveError,
  UserRepository: () => UserRepository,
  UserService: () => UserService,
  VALID_STATUS_TRANSITIONS: () => VALID_STATUS_TRANSITIONS,
  ValidationError: () => ValidationError
});
module.exports = __toCommonJS(index_exports);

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
var BookingError = class extends ErrorWithCode {
  constructor(message, code) {
    super(message, `BOOKING_${code}`, 400);
    this.name = "BookingError";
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
var TenantInactiveError = class extends ErrorWithCode {
  constructor(tenantId) {
    super(`Tenant ${tenantId} is inactive`, "TENANT_INACTIVE", 403);
    this.name = "TenantInactiveError";
    this.tenantId = tenantId;
  }
};

// src/auth/AuthRepository.ts
var userWithAuthSelect = {
  id: true,
  tenantId: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  authUserId: true,
  passwordHash: true,
  emailVerified: true,
  isActive: true,
  profileImageUrl: true,
  createdAt: true,
  updatedAt: true,
  tenant: {
    select: {
      id: true,
      slug: true,
      businessName: true
    }
  }
};
var oauthAccountSelect = {
  id: true,
  userId: true,
  provider: true,
  providerAccountId: true,
  accessToken: true,
  refreshToken: true,
  expiresAt: true,
  tokenType: true,
  scope: true,
  createdAt: true,
  updatedAt: true
};
var resetTokenSelect = {
  id: true,
  userId: true,
  token: true,
  expiresAt: true,
  createdAt: true
};
function transformUserWithAuth(raw) {
  return {
    ...raw,
    role: raw.role
  };
}
var AuthRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a user by email, optionally scoped to a tenant
   * @param email - User email
   * @param tenantId - Optional tenant ID for scoping
   * @returns User with auth data or null
   */
  async findUserByEmail(email, tenantId) {
    const where = tenantId ? { tenantId_email: { tenantId, email } } : { email };
    const user = await this.prisma.user.findFirst({
      where: tenantId ? { tenantId, email } : { email },
      select: userWithAuthSelect
    });
    if (!user) return null;
    return transformUserWithAuth(user);
  }
  /**
   * Find a user by ID
   * @param id - User UUID
   * @returns User with auth data or null
   */
  async findUserById(id) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userWithAuthSelect
    });
    if (!user) return null;
    return transformUserWithAuth(user);
  }
  /**
   * Find a user by auth user ID (external auth provider ID)
   * @param authUserId - External auth user ID
   * @returns User with auth data or null
   */
  async findUserByAuthUserId(authUserId) {
    const user = await this.prisma.user.findUnique({
      where: { authUserId },
      select: userWithAuthSelect
    });
    if (!user) return null;
    return transformUserWithAuth(user);
  }
  /**
   * Create a new user with authentication data
   * @param data - User creation input with password hash
   * @returns Created user with auth data
   */
  async createUser(data) {
    const user = await this.prisma.user.create({
      data: {
        tenantId: data.tenantId,
        email: data.email,
        passwordHash: data.passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: data.role ?? "client"
      },
      select: userWithAuthSelect
    });
    return transformUserWithAuth(user);
  }
  /**
   * Update a user's password hash
   * @param userId - User UUID
   * @param passwordHash - New bcrypt password hash
   */
  async updateUserPassword(userId, passwordHash) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash }
    });
  }
  /**
   * Find an OAuth account by provider and provider account ID
   * @param provider - OAuth provider name (e.g., 'google')
   * @param providerAccountId - Provider's account ID
   * @returns OAuth account or null
   */
  async findOAuthAccount(provider, providerAccountId) {
    const account = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: { provider, providerAccountId }
      },
      select: oauthAccountSelect
    });
    return account;
  }
  /**
   * Create a new OAuth account
   * @param data - OAuth account creation input
   * @returns Created OAuth account
   */
  async createOAuthAccount(data) {
    const account = await this.prisma.oAuthAccount.create({
      data: {
        userId: data.userId,
        provider: data.provider,
        providerAccountId: data.providerAccountId,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        tokenType: data.tokenType,
        scope: data.scope
      },
      select: oauthAccountSelect
    });
    return account;
  }
  /**
   * Link an OAuth account to an existing user
   * @param userId - User UUID to link to
   * @param data - OAuth account data (without userId)
   */
  async linkOAuthAccount(userId, data) {
    await this.prisma.oAuthAccount.create({
      data: {
        userId,
        provider: data.provider,
        providerAccountId: data.providerAccountId,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        tokenType: data.tokenType,
        scope: data.scope
      }
    });
  }
  /**
   * Create a password reset token
   * @param userId - User UUID
   * @param token - Secure random token
   * @param expiresAt - Token expiration date
   */
  async createResetToken(userId, token, expiresAt) {
    await this.prisma.passwordResetToken.deleteMany({
      where: { userId }
    });
    await this.prisma.passwordResetToken.create({
      data: {
        userId,
        token,
        expiresAt
      }
    });
  }
  /**
   * Find a password reset token
   * @param token - Token string
   * @returns Reset token or null
   */
  async findResetToken(token) {
    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { token },
      select: resetTokenSelect
    });
    return resetToken;
  }
  /**
   * Delete a password reset token
   * @param token - Token string to delete
   */
  async deleteResetToken(token) {
    await this.prisma.passwordResetToken.delete({
      where: { token }
    });
  }
};

// src/auth/AuthService.ts
var import_bcryptjs = __toESM(require("bcryptjs"));
var BCRYPT_COST_FACTOR = 10;
var MIN_PASSWORD_LENGTH = 8;
var AuthError = class extends ErrorWithCode {
  constructor(message, code, statusCode = 401) {
    super(message, `AUTH_${code}`, statusCode);
    this.name = "AuthError";
  }
};
function toAuthUser(user) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    tenantId: user.tenantId,
    tenantSlug: user.tenant.slug,
    tenantName: user.tenant.businessName
  };
}
var AuthService = class {
  constructor(authRepository) {
    this.authRepository = authRepository;
  }
  /**
   * Hash a password using bcrypt with the configured cost factor
   * @param password - Plain text password
   * @returns Bcrypt hash string
   */
  async hashPassword(password) {
    return import_bcryptjs.default.hash(password, BCRYPT_COST_FACTOR);
  }
  /**
   * Verify a password against a bcrypt hash
   * @param password - Plain text password to verify
   * @param hash - Bcrypt hash to compare against
   * @returns True if password matches, false otherwise
   */
  async verifyPassword(password, hash) {
    return import_bcryptjs.default.compare(password, hash);
  }
  /**
   * Verify user credentials for login
   * @param email - User email
   * @param password - Plain text password
   * @param tenantId - Optional tenant ID for scoping
   * @returns AuthUser if credentials valid, null otherwise
   */
  async verifyCredentials(email, password, tenantId) {
    const user = await this.authRepository.findUserByEmail(email, tenantId);
    if (!user) {
      return null;
    }
    if (!user.passwordHash) {
      return null;
    }
    if (!user.isActive) {
      return null;
    }
    const isValid = await this.verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return null;
    }
    return toAuthUser(user);
  }
  /**
   * Create a new user with email/password authentication
   * @param data - User creation input
   * @returns Created AuthUser
   * @throws AuthError if validation fails or email exists
   */
  async createUser(data) {
    if (data.password.length < MIN_PASSWORD_LENGTH) {
      throw new AuthError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
        "INVALID_PASSWORD",
        400
      );
    }
    const existingUser = await this.authRepository.findUserByEmail(
      data.email,
      data.tenantId
    );
    if (existingUser) {
      throw new AuthError(
        "An account with this email already exists",
        "EMAIL_EXISTS",
        400
      );
    }
    const passwordHash = await this.hashPassword(data.password);
    const user = await this.authRepository.createUser({
      tenantId: data.tenantId,
      email: data.email,
      passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      role: data.role
    });
    return toAuthUser(user);
  }
};

// src/bookings/types.ts
var VALID_STATUS_TRANSITIONS = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled", "no_show"],
  cancelled: [],
  completed: [],
  no_show: []
};

// src/bookings/BookingRepository.ts
var bookingSelect = {
  id: true,
  tenantId: true,
  clientId: true,
  staffId: true,
  serviceId: true,
  startTime: true,
  endTime: true,
  status: true,
  price: true,
  depositPaid: true,
  depositAmount: true,
  notes: true,
  internalNotes: true,
  source: true,
  calendarEventId: true,
  createdAt: true,
  updatedAt: true
};
function transformBooking(raw) {
  return {
    ...raw,
    status: raw.status,
    price: raw.price,
    depositAmount: raw.depositAmount
  };
}
var BookingRepository = class {
  constructor(prisma) {
    this.prisma = prisma;
  }
  /**
   * Find a booking by ID
   * @param id - Booking UUID
   * @returns Booking or null if not found
   */
  async findById(id) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      select: bookingSelect
    });
    if (!booking) return null;
    return transformBooking(booking);
  }
  /**
   * Find all bookings for a tenant
   * @param tenantId - Tenant UUID
   * @returns Array of bookings
   */
  async findByTenant(tenantId) {
    const bookings = await this.prisma.booking.findMany({
      where: { tenantId },
      select: bookingSelect,
      orderBy: { startTime: "desc" }
    });
    return bookings.map(transformBooking);
  }
  /**
   * Find bookings by filter criteria
   * @param filter - Filter criteria
   * @returns Array of bookings matching the filter
   */
  async findByFilter(filter) {
    const where = {
      tenantId: filter.tenantId
    };
    if (filter.clientId) {
      where.clientId = filter.clientId;
    }
    if (filter.staffId) {
      where.staffId = filter.staffId;
    }
    if (filter.status) {
      where.status = filter.status;
    }
    if (filter.startDate || filter.endDate) {
      where.startTime = {};
      if (filter.startDate) {
        where.startTime.gte = filter.startDate;
      }
      if (filter.endDate) {
        where.startTime.lte = filter.endDate;
      }
    }
    const bookings = await this.prisma.booking.findMany({
      where,
      select: bookingSelect,
      orderBy: { startTime: "desc" }
    });
    return bookings.map(transformBooking);
  }
  /**
   * Find bookings within a date range for a tenant
   * @param tenantId - Tenant UUID
   * @param start - Start date
   * @param end - End date
   * @returns Array of bookings in the date range
   */
  async findByDateRange(tenantId, start, end) {
    const bookings = await this.prisma.booking.findMany({
      where: {
        tenantId,
        startTime: {
          gte: start,
          lte: end
        }
      },
      select: bookingSelect,
      orderBy: { startTime: "asc" }
    });
    return bookings.map(transformBooking);
  }
  /**
   * Create a new booking
   * @param data - Booking creation input with calculated endTime and price
   * @returns Created booking
   */
  async create(data) {
    const booking = await this.prisma.booking.create({
      data: {
        tenantId: data.tenantId,
        clientId: data.clientId,
        staffId: data.staffId,
        serviceId: data.serviceId,
        startTime: data.startTime,
        endTime: data.endTime,
        price: data.price,
        notes: data.notes,
        status: "pending",
        depositPaid: false,
        depositAmount: 0,
        source: "web"
      },
      select: bookingSelect
    });
    return transformBooking(booking);
  }
  /**
   * Update booking status
   * @param id - Booking UUID
   * @param status - New status
   * @returns Updated booking
   */
  async updateStatus(id, status) {
    const booking = await this.prisma.booking.update({
      where: { id },
      data: { status },
      select: bookingSelect
    });
    return transformBooking(booking);
  }
  /**
   * Update a booking
   * @param id - Booking UUID
   * @param data - Fields to update
   * @returns Updated booking
   */
  async update(id, data) {
    const booking = await this.prisma.booking.update({
      where: { id },
      data,
      select: bookingSelect
    });
    return transformBooking(booking);
  }
  /**
   * Delete a booking
   * @param id - Booking UUID
   */
  async delete(id) {
    await this.prisma.booking.delete({
      where: { id }
    });
  }
};

// src/bookings/BookingService.ts
var SimpleEventEmitter = class {
  constructor() {
    this.handlers = /* @__PURE__ */ new Map();
  }
  emit(event, payload) {
    const eventHandlers = this.handlers.get(event);
    if (eventHandlers) {
      eventHandlers.forEach((handler) => handler(payload));
    }
  }
  on(event, handler) {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event).push(handler);
  }
  off(event, handler) {
    const eventHandlers = this.handlers.get(event);
    if (eventHandlers) {
      const index = eventHandlers.indexOf(handler);
      if (index > -1) {
        eventHandlers.splice(index, 1);
      }
    }
  }
};
var BookingService = class {
  constructor(deps) {
    this.bookingRepo = deps.bookingRepo;
    this.prisma = deps.prisma;
    this.eventEmitter = deps.eventEmitter ?? new SimpleEventEmitter();
  }
  /**
   * Emit a booking event
   */
  emitEvent(type, bookingId, tenantId, metadata) {
    const event = {
      type,
      bookingId,
      tenantId,
      timestamp: /* @__PURE__ */ new Date(),
      metadata
    };
    this.eventEmitter.emit(type, event);
  }
  /**
   * Validate that a status transition is allowed
   */
  validateStatusTransition(currentStatus, newStatus) {
    const validTransitions = VALID_STATUS_TRANSITIONS[currentStatus];
    if (!validTransitions.includes(newStatus)) {
      throw new BookingError(
        `Invalid status transition from ${currentStatus} to ${newStatus}`,
        "INVALID_STATUS_TRANSITION"
      );
    }
  }
  /**
   * Check if a tenant is active
   */
  async validateTenantActive(tenantId) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { isActive: true }
    });
    if (!tenant) {
      throw new NotFoundError("Tenant", tenantId);
    }
    if (!tenant.isActive) {
      throw new TenantInactiveError(tenantId);
    }
  }
  /**
   * Validate that a service exists and is active
   */
  async validateService(serviceId, tenantId) {
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
      select: {
        id: true,
        tenantId: true,
        isActive: true,
        durationMinutes: true,
        price: true
      }
    });
    if (!service) {
      throw new NotFoundError("Service", serviceId);
    }
    if (service.tenantId !== tenantId) {
      throw new ValidationError("Service does not belong to the specified tenant", "serviceId");
    }
    if (!service.isActive) {
      throw new BookingError("Cannot book an inactive service", "SERVICE_INACTIVE");
    }
    return {
      durationMinutes: service.durationMinutes,
      price: service.price
    };
  }
  /**
   * Validate that a time slot is available
   */
  async validateSlotAvailability(tenantId, staffId, startTime, endTime) {
    const overlappingBookings = await this.prisma.booking.count({
      where: {
        tenantId,
        staffId: staffId ?? null,
        status: "confirmed",
        OR: [
          // New booking starts during existing booking
          {
            AND: [
              { startTime: { lte: startTime } },
              { endTime: { gt: startTime } }
            ]
          },
          // New booking ends during existing booking
          {
            AND: [
              { startTime: { lt: endTime } },
              { endTime: { gte: endTime } }
            ]
          },
          // New booking completely contains existing booking
          {
            AND: [
              { startTime: { gte: startTime } },
              { endTime: { lte: endTime } }
            ]
          }
        ]
      }
    });
    if (overlappingBookings > 0) {
      throw new ConflictError("The requested time slot is not available");
    }
  }
  /**
   * Create a new booking with validation
   * 
   * Validates:
   * - Tenant is active
   * - Service exists and is active
   * - Time slot is available
   * 
   * @param input - Booking creation input
   * @returns Created booking
   * @throws TenantInactiveError if tenant is deactivated
   * @throws NotFoundError if service doesn't exist
   * @throws ValidationError if service doesn't belong to tenant
   * @throws BookingError if service is inactive
   * @throws ConflictError if time slot is not available
   */
  async createBooking(input) {
    await this.validateTenantActive(input.tenantId);
    const service = await this.validateService(input.serviceId, input.tenantId);
    const endTime = new Date(input.startTime.getTime() + service.durationMinutes * 60 * 1e3);
    await this.validateSlotAvailability(input.tenantId, input.staffId, input.startTime, endTime);
    const booking = await this.bookingRepo.create({
      ...input,
      endTime,
      price: service.price
    });
    this.emitEvent("booking.created", booking.id, booking.tenantId, {
      serviceId: booking.serviceId,
      startTime: booking.startTime
    });
    return booking;
  }
  /**
   * Confirm a booking
   * 
   * Transitions booking from pending to confirmed.
   * 
   * @param bookingId - Booking UUID
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist
   * @throws BookingError if status transition is invalid
   */
  async confirmBooking(bookingId) {
    const booking = await this.bookingRepo.findById(bookingId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "confirmed");
    const updated = await this.bookingRepo.updateStatus(bookingId, "confirmed");
    this.emitEvent("booking.confirmed", updated.id, updated.tenantId);
    return updated;
  }
  /**
   * Cancel a booking
   * 
   * Transitions booking to cancelled status.
   * 
   * @param bookingId - Booking UUID
   * @param reason - Optional cancellation reason
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist
   * @throws BookingError if status transition is invalid
   */
  async cancelBooking(bookingId, reason) {
    const booking = await this.bookingRepo.findById(bookingId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "cancelled");
    const updated = await this.bookingRepo.updateStatus(bookingId, "cancelled");
    this.emitEvent("booking.cancelled", updated.id, updated.tenantId, {
      reason,
      cancelledAt: /* @__PURE__ */ new Date()
    });
    return updated;
  }
  /**
   * Complete a booking
   * 
   * Transitions booking to completed status.
   * 
   * @param bookingId - Booking UUID
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist
   * @throws BookingError if status transition is invalid
   */
  async completeBooking(bookingId) {
    const booking = await this.bookingRepo.findById(bookingId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "completed");
    const updated = await this.bookingRepo.updateStatus(bookingId, "completed");
    this.emitEvent("booking.completed", updated.id, updated.tenantId);
    return updated;
  }
  /**
   * Mark a booking as no-show
   * 
   * Transitions booking to no_show status.
   * 
   * @param bookingId - Booking UUID
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist
   * @throws BookingError if status transition is invalid
   */
  async markNoShow(bookingId) {
    const booking = await this.bookingRepo.findById(bookingId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "no_show");
    const updated = await this.bookingRepo.updateStatus(bookingId, "no_show");
    this.emitEvent("booking.no_show", updated.id, updated.tenantId);
    return updated;
  }
  /**
   * Get bookings by filter
   * 
   * @param filter - Filter criteria
   * @returns Array of bookings matching the filter
   */
  async getBookings(filter) {
    return this.bookingRepo.findByFilter(filter);
  }
  /**
   * Get a booking by ID
   * 
   * @param bookingId - Booking UUID
   * @returns Booking
   * @throws NotFoundError if booking doesn't exist
   */
  async getBookingById(bookingId) {
    const booking = await this.bookingRepo.findById(bookingId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    return booking;
  }
  /**
   * Check if a status transition is valid (utility method for testing)
   * 
   * @param currentStatus - Current booking status
   * @param newStatus - Desired new status
   * @returns True if transition is valid
   */
  canTransition(currentStatus, newStatus) {
    const validTransitions = VALID_STATUS_TRANSITIONS[currentStatus];
    return validTransitions.includes(newStatus);
  }
};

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

// src/availability/AvailabilityService.ts
function parseTimeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
function createDateTime(date, timeMinutes) {
  const result = new Date(date);
  result.setHours(Math.floor(timeMinutes / 60), timeMinutes % 60, 0, 0);
  return result;
}
function timeRangesOverlap(start1, end1, start2, end2) {
  return start1 < end2 && start2 < end1;
}
function generateDaySlots(date, schedule, serviceDurationMinutes, slotIntervalMinutes = 15) {
  const slots = [];
  const startMinutes = parseTimeToMinutes(schedule.start);
  const endMinutes = parseTimeToMinutes(schedule.end);
  for (let currentMinutes = startMinutes; currentMinutes + serviceDurationMinutes <= endMinutes; currentMinutes += slotIntervalMinutes) {
    const slotStart = createDateTime(date, currentMinutes);
    const slotEnd = createDateTime(date, currentMinutes + serviceDurationMinutes);
    let overlapsBreak = false;
    if (schedule.breaks) {
      for (const breakPeriod of schedule.breaks) {
        const breakStart = createDateTime(date, parseTimeToMinutes(breakPeriod.start));
        const breakEnd = createDateTime(date, parseTimeToMinutes(breakPeriod.end));
        if (timeRangesOverlap(slotStart, slotEnd, breakStart, breakEnd)) {
          overlapsBreak = true;
          break;
        }
      }
    }
    if (!overlapsBreak) {
      slots.push({ start: slotStart, end: slotEnd });
    }
  }
  return slots;
}
var AvailabilityService = class {
  constructor(deps) {
    this.deps = deps;
  }
  /**
   * Get available time slots for a service on a given date
   */
  async getAvailableSlots(query) {
    const { tenantId, serviceId, date, staffId } = query;
    const service = await this.deps.prisma.service.findFirst({
      where: {
        id: serviceId,
        tenantId,
        isActive: true
      },
      select: {
        id: true,
        durationMinutes: true
      }
    });
    if (!service) {
      return [];
    }
    const tenant = await this.deps.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true }
    });
    const bufferMinutes = tenant?.settings?.bufferMinutes ?? 0;
    let staffList;
    if (staffId) {
      const staff = await this.deps.prisma.staff.findFirst({
        where: {
          id: staffId,
          tenantId,
          isActive: true
        },
        select: {
          id: true,
          workingHours: true
        }
      });
      staffList = staff ? [staff] : [];
    } else {
      staffList = await this.deps.prisma.staff.findMany({
        where: {
          tenantId,
          isActive: true
        },
        select: {
          id: true,
          workingHours: true
        }
      });
    }
    if (staffList.length === 0) {
      return [];
    }
    const dayOfWeek = date.getDay();
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);
    const allSlots = [];
    for (const staff of staffList) {
      const workingHours = staff.workingHours;
      const daySchedule = workingHours[dayOfWeek];
      if (!daySchedule) {
        continue;
      }
      const potentialSlots = generateDaySlots(
        date,
        daySchedule,
        service.durationMinutes
      );
      const existingBookings = await this.deps.prisma.booking.findMany({
        where: {
          tenantId,
          staffId: staff.id,
          status: "confirmed",
          startTime: {
            gte: dayStart,
            lte: dayEnd
          }
        },
        select: {
          startTime: true,
          endTime: true
        },
        orderBy: {
          startTime: "asc"
        }
      });
      for (const slot of potentialSlots) {
        let isAvailable = true;
        for (const booking of existingBookings) {
          const bookingStart = new Date(booking.startTime.getTime() - bufferMinutes * 60 * 1e3);
          const bookingEnd = new Date(booking.endTime.getTime() + bufferMinutes * 60 * 1e3);
          if (timeRangesOverlap(slot.start, slot.end, bookingStart, bookingEnd)) {
            isAvailable = false;
            break;
          }
        }
        if (isAvailable) {
          allSlots.push({
            ...slot,
            staffId: staff.id
          });
        }
      }
    }
    allSlots.sort((a, b) => a.start.getTime() - b.start.getTime());
    return allSlots;
  }
  /**
   * Check if a specific time slot is available
   */
  async isSlotAvailable(tenantId, staffId, start, end) {
    if (!staffId) {
      const activeStaff = await this.deps.prisma.staff.findMany({
        where: {
          tenantId,
          isActive: true
        },
        select: {
          id: true
        }
      });
      for (const staff2 of activeStaff) {
        const available = await this.isSlotAvailable(tenantId, staff2.id, start, end);
        if (available) {
          return true;
        }
      }
      return false;
    }
    const staff = await this.deps.prisma.staff.findFirst({
      where: {
        id: staffId,
        tenantId,
        isActive: true
      },
      select: {
        workingHours: true
      }
    });
    if (!staff) {
      return false;
    }
    const workingHours = staff.workingHours;
    const dayOfWeek = start.getDay();
    const daySchedule = workingHours[dayOfWeek];
    if (!daySchedule) {
      return false;
    }
    const startMinutes = start.getHours() * 60 + start.getMinutes();
    const endMinutes = end.getHours() * 60 + end.getMinutes();
    const workStartMinutes = parseTimeToMinutes(daySchedule.start);
    const workEndMinutes = parseTimeToMinutes(daySchedule.end);
    if (startMinutes < workStartMinutes || endMinutes > workEndMinutes) {
      return false;
    }
    if (daySchedule.breaks) {
      for (const breakPeriod of daySchedule.breaks) {
        const breakStart = createDateTime(start, parseTimeToMinutes(breakPeriod.start));
        const breakEnd = createDateTime(start, parseTimeToMinutes(breakPeriod.end));
        if (timeRangesOverlap(start, end, breakStart, breakEnd)) {
          return false;
        }
      }
    }
    const overlappingBooking = await this.deps.prisma.booking.findFirst({
      where: {
        tenantId,
        staffId,
        status: "confirmed",
        OR: [
          {
            AND: [
              { startTime: { lte: start } },
              { endTime: { gt: start } }
            ]
          },
          {
            AND: [
              { startTime: { lt: end } },
              { endTime: { gte: end } }
            ]
          },
          {
            AND: [
              { startTime: { gte: start } },
              { endTime: { lte: end } }
            ]
          }
        ]
      },
      select: {
        id: true
      }
    });
    return !overlappingBooking;
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AuthError,
  AuthRepository,
  AuthService,
  AvailabilityService,
  BookingError,
  BookingRepository,
  BookingService,
  ConflictError,
  ErrorWithCode,
  NotFoundError,
  TenantInactiveError,
  UserRepository,
  UserService,
  VALID_STATUS_TRANSITIONS,
  ValidationError
});
//# sourceMappingURL=index.js.map