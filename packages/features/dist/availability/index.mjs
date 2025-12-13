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
export {
  AvailabilityService
};
//# sourceMappingURL=index.mjs.map