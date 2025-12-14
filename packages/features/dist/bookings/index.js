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

// src/bookings/index.ts
var bookings_exports = {};
__export(bookings_exports, {
  BookingRepository: () => BookingRepository,
  BookingService: () => BookingService,
  VALID_STATUS_TRANSITIONS: () => VALID_STATUS_TRANSITIONS
});
module.exports = __toCommonJS(bookings_exports);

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
   * Find a booking by ID with tenant isolation
   * Uses findUnique with composite key for optimal performance
   * @param id - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Booking or null if not found
   */
  async findById(id, tenantId) {
    const booking = await this.prisma.booking.findUnique({
      where: { id_tenantId: { id, tenantId } },
      select: bookingSelect
    });
    if (!booking) return null;
    return transformBooking(booking);
  }
  /**
   * Verify booking exists and belongs to tenant
   * Uses findUnique with composite key for optimal performance
   * @param id - Booking UUID
   * @param tenantId - Tenant UUID
   * @throws Error if booking not found or doesn't belong to tenant
   */
  async verifyBookingAccess(id, tenantId) {
    const booking = await this.prisma.booking.findUnique({
      where: { id_tenantId: { id, tenantId } },
      select: { id: true }
    });
    if (!booking) {
      throw new Error(`Booking ${id} not found or access denied for tenant ${tenantId}`);
    }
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
   * Update booking status with tenant isolation
   * @param id - Booking UUID
   * @param status - New status
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws Error if booking not found or doesn't belong to tenant
   */
  async updateStatus(id, status, tenantId) {
    await this.verifyBookingAccess(id, tenantId);
    const booking = await this.prisma.booking.update({
      where: { id },
      data: { status },
      select: bookingSelect
    });
    return transformBooking(booking);
  }
  /**
   * Update a booking with tenant isolation
   * @param id - Booking UUID
   * @param data - Fields to update
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws Error if booking not found or doesn't belong to tenant
   */
  async update(id, data, tenantId) {
    await this.verifyBookingAccess(id, tenantId);
    const booking = await this.prisma.booking.update({
      where: { id },
      data,
      select: bookingSelect
    });
    return transformBooking(booking);
  }
  /**
   * Delete a booking with tenant isolation
   * @param id - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @throws Error if booking not found or doesn't belong to tenant
   */
  async delete(id, tenantId) {
    await this.verifyBookingAccess(id, tenantId);
    await this.prisma.booking.delete({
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
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async confirmBooking(bookingId, tenantId) {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "confirmed");
    const updated = await this.bookingRepo.updateStatus(bookingId, "confirmed", tenantId);
    this.emitEvent("booking.confirmed", updated.id, updated.tenantId);
    return updated;
  }
  /**
   * Cancel a booking
   * 
   * Transitions booking to cancelled status.
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @param reason - Optional cancellation reason
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async cancelBooking(bookingId, tenantId, reason) {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "cancelled");
    const updated = await this.bookingRepo.updateStatus(bookingId, "cancelled", tenantId);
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
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async completeBooking(bookingId, tenantId) {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "completed");
    const updated = await this.bookingRepo.updateStatus(bookingId, "completed", tenantId);
    this.emitEvent("booking.completed", updated.id, updated.tenantId);
    return updated;
  }
  /**
   * Mark a booking as no-show
   * 
   * Transitions booking to no_show status.
   * 
   * @param bookingId - Booking UUID
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Updated booking
   * @throws NotFoundError if booking doesn't exist or doesn't belong to the tenant
   * @throws BookingError if status transition is invalid
   */
  async markNoShow(bookingId, tenantId) {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
    if (!booking) {
      throw new NotFoundError("Booking", bookingId);
    }
    this.validateStatusTransition(booking.status, "no_show");
    const updated = await this.bookingRepo.updateStatus(bookingId, "no_show", tenantId);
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
   * @param tenantId - Tenant UUID for tenant isolation
   * @returns Booking
   * @throws NotFoundError if booking doesn't exist
   */
  async getBookingById(bookingId, tenantId) {
    const booking = await this.bookingRepo.findById(bookingId, tenantId);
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
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  BookingRepository,
  BookingService,
  VALID_STATUS_TRANSITIONS
});
//# sourceMappingURL=index.js.map