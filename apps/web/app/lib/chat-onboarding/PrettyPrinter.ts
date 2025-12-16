/**
 * PrettyPrinter utility for formatting structured data into human-readable text
 * 
 * This module provides methods to convert DaySchedule and ServiceItem arrays
 * into natural language strings that can be displayed to users and potentially
 * re-parsed by the LLM.
 */

import type { DaySchedule, ServiceItem } from './types';

/**
 * Days of the week in order
 */
const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

/**
 * Formats time from 24-hour format to 12-hour format with AM/PM
 * @param time - Time string in "HH:MM" format
 * @returns Formatted time string (e.g., "9:00 AM", "5:30 PM")
 */
function formatTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
}

/**
 * Groups consecutive days with the same schedule
 * @param schedule - Array of DaySchedule objects
 * @returns Array of grouped schedules with day ranges
 */
function groupConsecutiveDays(schedule: DaySchedule[]): Array<{
  days: string[];
  isOpen: boolean;
  openTime?: string;
  closeTime?: string;
}> {
  if (schedule.length === 0) return [];

  const groups: Array<{
    days: string[];
    isOpen: boolean;
    openTime?: string;
    closeTime?: string;
  }> = [];

  let currentGroup = {
    days: [schedule[0].dayOfWeek],
    isOpen: schedule[0].isOpen,
    openTime: schedule[0].isOpen ? schedule[0].openTime : undefined,
    closeTime: schedule[0].isOpen ? schedule[0].closeTime : undefined,
  };

  for (let i = 1; i < schedule.length; i++) {
    const day = schedule[i];
    
    // Check if days are consecutive in the week
    const prevDay = currentGroup.days[currentGroup.days.length - 1];
    const prevDayIdx = DAYS_OF_WEEK.indexOf(prevDay as (typeof DAYS_OF_WEEK)[number]);
    const currDayIdx = DAYS_OF_WEEK.indexOf(day.dayOfWeek as (typeof DAYS_OF_WEEK)[number]);
    const isConsecutive = currDayIdx === prevDayIdx + 1;

    const sameSchedule =
      isConsecutive &&
      day.isOpen === currentGroup.isOpen &&
      (!day.isOpen ||
        (day.openTime === currentGroup.openTime &&
          day.closeTime === currentGroup.closeTime));

    if (sameSchedule) {
      currentGroup.days.push(day.dayOfWeek);
    } else {
      groups.push(currentGroup);
      currentGroup = {
        days: [day.dayOfWeek],
        isOpen: day.isOpen,
        openTime: day.isOpen ? day.openTime : undefined,
        closeTime: day.isOpen ? day.closeTime : undefined,
      };
    }
  }

  groups.push(currentGroup);
  return groups;
}

/**
 * Formats a day range (e.g., "Monday-Friday" or "Saturday")
 * @param days - Array of day names
 * @returns Formatted day range string
 */
function formatDayRange(days: string[]): string {
  if (days.length === 1) return days[0];
  if (days.length === 2) return `${days[0]} and ${days[1]}`;
  return `${days[0]}-${days[days.length - 1]}`;
}

/**
 * Parses a day range string back into array of day names
 * @param dayRange - Day range string (e.g., "Monday-Friday", "Saturday", "Tuesday and Thursday")
 * @returns Array of day names
 */
function parseDayRange(dayRange: string): string[] {
  // Handle "X and Y" format
  if (dayRange.includes(' and ')) {
    return dayRange.split(' and ').map((d) => d.trim());
  }

  // Handle "X-Y" range format
  if (dayRange.includes('-')) {
    const [start, end] = dayRange.split('-').map((d) => d.trim());
    const startIdx = DAYS_OF_WEEK.indexOf(start as (typeof DAYS_OF_WEEK)[number]);
    const endIdx = DAYS_OF_WEEK.indexOf(end as (typeof DAYS_OF_WEEK)[number]);
    if (startIdx !== -1 && endIdx !== -1 && startIdx <= endIdx) {
      return DAYS_OF_WEEK.slice(startIdx, endIdx + 1) as unknown as string[];
    }
  }

  // Single day
  return [dayRange.trim()];
}

/**
 * Parses 12-hour time format to 24-hour format
 * @param time12 - Time in "H:MM AM/PM" format
 * @returns Time in "HH:MM" 24-hour format
 */
function parseTime12to24(time12: string): string {
  const match = time12.match(/^(\d{1,2}):(\d{2})\s+(AM|PM)$/);
  if (!match) {
    throw new Error(`Invalid time format: ${time12}`);
  }

  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const period = match[3];

  if (period === 'PM' && hours !== 12) {
    hours += 12;
  } else if (period === 'AM' && hours === 12) {
    hours = 0;
  }

  return `${hours.toString().padStart(2, '0')}:${minutes}`;
}

export class PrettyPrinter {
  /**
   * Formats a DaySchedule array into human-readable text
   * 
   * Example outputs:
   * - "Monday-Friday 9:00 AM - 5:00 PM, Saturday 10:00 AM - 2:00 PM, Sunday closed"
   * - "Monday-Sunday 8:00 AM - 6:00 PM"
   * - "Monday, Wednesday, Friday 9:00 AM - 5:00 PM, Tuesday and Thursday closed"
   * 
   * @param schedule - Array of DaySchedule objects (should contain 7 days)
   * @returns Human-readable schedule string
   */
  static formatSchedule(schedule: DaySchedule[]): string {
    if (schedule.length === 0) {
      return 'No schedule provided';
    }

    const groups = groupConsecutiveDays(schedule);
    const parts: string[] = [];

    for (const group of groups) {
      const dayRange = formatDayRange(group.days);
      if (group.isOpen && group.openTime && group.closeTime) {
        const openTime = formatTime(group.openTime);
        const closeTime = formatTime(group.closeTime);
        parts.push(`${dayRange} ${openTime} - ${closeTime}`);
      } else {
        parts.push(`${dayRange} closed`);
      }
    }

    return parts.join(', ');
  }

  /**
   * Formats a ServiceItem array into human-readable text
   * 
   * Example outputs:
   * - "Haircut ($50, 60 min), Color Treatment ($120, 90 min), Blowout ($35, 30 min)"
   * - "Personal Training ($80, 60 min)"
   * 
   * @param services - Array of ServiceItem objects
   * @returns Human-readable service list string
   */
  static formatServices(services: ServiceItem[]): string {
    if (services.length === 0) {
      return 'No services provided';
    }

    const parts = services.map((service) => {
      const price = `$${service.price.toFixed(2)}`;
      const duration = `${service.durationMinutes} min`;
      return `${service.name} (${price}, ${duration})`;
    });

    return parts.join(', ');
  }

  /**
   * Parses a formatted schedule string back into DaySchedule array
   * This is the inverse of formatSchedule for round-trip testing
   * 
   * @param formatted - Formatted schedule string from formatSchedule
   * @returns Array of DaySchedule objects
   */
  static parseFormattedSchedule(formatted: string): DaySchedule[] {
    if (formatted === 'No schedule provided') {
      return [];
    }

    // Map to store schedule for each day
    const scheduleMap = new Map<string, DaySchedule>();

    // Split by comma to get each group
    const parts = formatted.split(', ');

    for (const part of parts) {
      const trimmed = part.trim();
      
      // Check if this is a closed day
      const closedMatch = trimmed.match(/^(.+?)\s+closed$/);
      if (closedMatch) {
        const dayRange = closedMatch[1];
        const days = parseDayRange(dayRange);
        for (const day of days) {
          scheduleMap.set(day, { dayOfWeek: day, isOpen: false });
        }
        continue;
      }

      // Parse open day with times: "Monday-Friday 9:00 AM - 5:00 PM"
      const openMatch = trimmed.match(/^(.+?)\s+(\d{1,2}:\d{2}\s+(?:AM|PM))\s+-\s+(\d{1,2}:\d{2}\s+(?:AM|PM))$/);
      if (openMatch) {
        const dayRange = openMatch[1];
        const openTime12 = openMatch[2];
        const closeTime12 = openMatch[3];
        const openTime = parseTime12to24(openTime12);
        const closeTime = parseTime12to24(closeTime12);
        const days = parseDayRange(dayRange);
        for (const day of days) {
          scheduleMap.set(day, { dayOfWeek: day, isOpen: true, openTime, closeTime });
        }
      }
    }

    // Return in day order
    return DAYS_OF_WEEK.filter((day) => scheduleMap.has(day)).map(
      (day) => scheduleMap.get(day)!
    );
  }

  /**
   * Parses a formatted service string back into ServiceItem array
   * This is the inverse of formatServices for round-trip testing
   * 
   * @param formatted - Formatted service string from formatServices
   * @returns Array of ServiceItem objects
   */
  static parseFormattedServices(formatted: string): ServiceItem[] {
    if (formatted === 'No services provided') {
      return [];
    }

    const services: ServiceItem[] = [];
    
    // Match pattern: "Service Name ($price, duration min)"
    // The pattern needs to handle service names that may contain spaces
    // but not capture the comma separator between services
    // Note: price is prefixed with $ sign
    const servicePattern = /(?:^|,\s*)([^(]+?)\s*\(\$(\d+(?:\.\d+)?),\s*(\d+)\s*min\)/g;
    let match;
    
    while ((match = servicePattern.exec(formatted)) !== null) {
      const name = match[1].trim();
      const price = parseFloat(match[2]);
      const durationMinutes = parseInt(match[3], 10);
      
      services.push({
        name,
        price,
        durationMinutes,
      });
    }

    return services;
  }
}
