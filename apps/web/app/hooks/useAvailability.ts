'use client';

import { trpc } from '@avabooking/trpc/react';

interface UseAvailabilityOptions {
  serviceId: string;
  date: Date;
  staffId?: string;
  enabled?: boolean;
}

/**
 * Hook for fetching available time slots using tRPC
 * 
 * Provides type-safe access to availability calculations including:
 * - Getting available slots for a service on a given date
 * - Optional staff filtering
 */
export function useAvailability(options: UseAvailabilityOptions) {
  const { serviceId, date, staffId, enabled = true } = options;

  const query = trpc.availability.getSlots.useQuery(
    {
      serviceId,
      date,
      staffId,
    },
    {
      enabled: enabled && !!serviceId && !!date,
    }
  );

  return {
    slots: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
