/**
 * Availability Service
 * 
 * Business logic for calculating available time slots based on:
 * - Staff working hours
 * - Existing bookings
 * - Service duration
 * - Buffer times (if configured)
 */

import type { PrismaClient } from '@prisma/client';
import type { IAvailabilityService, AvailabilityQuery, TimeSlot } from './types';
import type { WorkingHours, DaySchedule } from '../staff/types';

/**
 * Dependencies for AvailabilityService
 */
export interface AvailabilityServiceDeps {
  prisma: PrismaClient;
}

/**
 * Parse time string (HH:MM) to minutes since midnight
 */
function parseTimeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Create a Date object for a specific time on a given date
 */
function createDateTime(date: Date, timeMinutes: number): Date {
  const result = new Date(date);
  result.setHours(Math.floor(timeMinutes / 60), timeMinutes % 60, 0, 0);
  return result;
}

/**
 * Check if two time ranges overlap
 */
function timeRangesOverlap(
  start1: Date,
  end1: Date,
  start2: Date,
  end2: Date
): boolean {
  return start1 < end2 && start2 < end1;
}

/**
 * Generate time slots for a day based on working hours
 */
function generateDaySlots(
  date: Date,
  schedule: DaySchedule,
  serviceDurationMinutes: number,
  slotIntervalMinutes: number = 15
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  
  const startMinutes = parseTimeToMinutes(schedule.start);
  const endMinutes = parseTimeToMinutes(schedule.end);
  
  // Generate slots at regular intervals
  for (let currentMinutes = startMinutes; currentMinutes + serviceDurationMinutes <= endMinutes; currentMinutes += slotIntervalMinutes) {
    const slotStart = createDateTime(date, currentMinutes);
    const slotEnd = createDateTime(date, currentMinutes + serviceDurationMinutes);
    
    // Check if slot overlaps with any breaks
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

export class AvailabilityService implements IAvailabilityService {
  constructor(private readonly deps: AvailabilityServiceDeps) {}

  /**
   * Get available time slots for a service on a given date
   */
  async getAvailableSlots(query: AvailabilityQuery): Promise<TimeSlot[]> {
    const { tenantId, serviceId, date, staffId } = query;

    // Fetch the service to get duration
    const service = await this.deps.prisma.service.findFirst({
      where: {
        id: serviceId,
        tenantId,
        isActive: true,
      },
      select: {
        id: true,
        durationMinutes: true,
      },
    });

    if (!service) {
      return [];
    }

    // Fetch tenant settings for buffer time
    const tenant = await this.deps.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });

    const bufferMinutes = (tenant?.settings as { bufferMinutes?: number })?.bufferMinutes ?? 0;

    // Determine which staff to check
    let staffList;
    if (staffId) {
      // Specific staff member
      const staff = await this.deps.prisma.staff.findFirst({
        where: {
          id: staffId,
          tenantId,
          isActive: true,
        },
        select: {
          id: true,
          workingHours: true,
        },
      });
      staffList = staff ? [staff] : [];
    } else {
      // All active staff
      staffList = await this.deps.prisma.staff.findMany({
        where: {
          tenantId,
          isActive: true,
        },
        select: {
          id: true,
          workingHours: true,
        },
      });
    }

    if (staffList.length === 0) {
      return [];
    }

    // Get day of week (0 = Sunday, 6 = Saturday)
    const dayOfWeek = date.getDay();

    // Start and end of the day for booking queries
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);

    // Collect all available slots across staff
    const allSlots: TimeSlot[] = [];

    for (const staff of staffList) {
      const workingHours = staff.workingHours as WorkingHours;
      const daySchedule = workingHours[dayOfWeek];

      if (!daySchedule) {
        // Staff doesn't work on this day
        continue;
      }

      // Generate potential slots based on working hours
      const potentialSlots = generateDaySlots(
        date,
        daySchedule,
        service.durationMinutes
      );

      // Fetch existing confirmed bookings for this staff on this day
      const existingBookings = await this.deps.prisma.booking.findMany({
        where: {
          tenantId,
          staffId: staff.id,
          status: 'confirmed',
          startTime: {
            gte: dayStart,
            lte: dayEnd,
          },
        },
        select: {
          startTime: true,
          endTime: true,
        },
        orderBy: {
          startTime: 'asc',
        },
      });

      // Filter out slots that overlap with existing bookings or buffer times
      for (const slot of potentialSlots) {
        let isAvailable = true;

        for (const booking of existingBookings) {
          // Apply buffer time to booking
          const bookingStart = new Date(booking.startTime.getTime() - bufferMinutes * 60 * 1000);
          const bookingEnd = new Date(booking.endTime.getTime() + bufferMinutes * 60 * 1000);

          if (timeRangesOverlap(slot.start, slot.end, bookingStart, bookingEnd)) {
            isAvailable = false;
            break;
          }
        }

        if (isAvailable) {
          allSlots.push({
            ...slot,
            staffId: staff.id,
          });
        }
      }
    }

    // Sort slots by start time
    allSlots.sort((a, b) => a.start.getTime() - b.start.getTime());

    return allSlots;
  }

  /**
   * Check if a specific time slot is available
   */
  async isSlotAvailable(
    tenantId: string,
    staffId: string | null,
    start: Date,
    end: Date
  ): Promise<boolean> {
    // If no staff specified, check if ANY staff is available
    if (!staffId) {
      const activeStaff = await this.deps.prisma.staff.findMany({
        where: {
          tenantId,
          isActive: true,
        },
        select: {
          id: true,
        },
      });

      for (const staff of activeStaff) {
        const available = await this.isSlotAvailable(tenantId, staff.id, start, end);
        if (available) {
          return true;
        }
      }
      return false;
    }

    // Fetch staff working hours
    const staff = await this.deps.prisma.staff.findFirst({
      where: {
        id: staffId,
        tenantId,
        isActive: true,
      },
      select: {
        workingHours: true,
      },
    });

    if (!staff) {
      return false;
    }

    // Check if slot is within working hours
    const workingHours = staff.workingHours as WorkingHours;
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

    // Check if slot overlaps with breaks
    if (daySchedule.breaks) {
      for (const breakPeriod of daySchedule.breaks) {
        const breakStart = createDateTime(start, parseTimeToMinutes(breakPeriod.start));
        const breakEnd = createDateTime(start, parseTimeToMinutes(breakPeriod.end));

        if (timeRangesOverlap(start, end, breakStart, breakEnd)) {
          return false;
        }
      }
    }

    // Check for overlapping confirmed bookings
    const overlappingBooking = await this.deps.prisma.booking.findFirst({
      where: {
        tenantId,
        staffId,
        status: 'confirmed',
        OR: [
          {
            AND: [
              { startTime: { lte: start } },
              { endTime: { gt: start } },
            ],
          },
          {
            AND: [
              { startTime: { lt: end } },
              { endTime: { gte: end } },
            ],
          },
          {
            AND: [
              { startTime: { gte: start } },
              { endTime: { lte: end } },
            ],
          },
        ],
      },
      select: {
        id: true,
      },
    });

    return !overlappingBooking;
  }
}
