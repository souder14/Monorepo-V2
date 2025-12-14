'use client';

import { trpc } from '@avabooking/trpc/react';
import type { BookingStatus } from '../types/database';

interface UseBookingsOptions {
  dateRange?: {
    start: Date;
    end: Date;
  };
  status?: BookingStatus;
  staffId?: string;
  clientId?: string;
}

/**
 * Hook for managing bookings using tRPC
 * 
 * Provides type-safe access to booking operations including:
 * - Listing bookings with filters
 * - Creating new bookings
 * - Updating booking status
 * - Getting booking by ID
 */
export function useBookings(tenantId: string, options: UseBookingsOptions = {}) {
  // Query for listing bookings
  const bookingsQuery = trpc.booking.list.useQuery(
    {
      tenantId,
      status: options.status,
      startDate: options.dateRange?.start,
      endDate: options.dateRange?.end,
      staffId: options.staffId,
      clientId: options.clientId,
    },
    {
      enabled: !!tenantId,
    }
  );

  // Mutation for creating bookings
  const createMutation = trpc.booking.create.useMutation({
    onSuccess: () => {
      bookingsQuery.refetch();
    },
  });

  // Mutation for updating booking status
  const updateStatusMutation = trpc.booking.updateStatus.useMutation({
    onSuccess: () => {
      bookingsQuery.refetch();
    },
  });

  const createBooking = async (data: {
    serviceId: string;
    clientId: string;
    startTime: Date;
    staffId?: string;
    notes?: string;
  }) => {
    return createMutation.mutateAsync(data);
  };


  const updateStatus = async (
    bookingId: string,
    status: 'confirmed' | 'cancelled' | 'completed' | 'no_show',
    reason?: string
  ) => {
    return updateStatusMutation.mutateAsync({ bookingId, status, reason });
  };

  const getBookingById = (id: string) => {
    return bookingsQuery.data?.find((booking: { id: string }) => booking.id === id);
  };

  return {
    bookings: bookingsQuery.data ?? [],
    isLoading: bookingsQuery.isLoading,
    error: bookingsQuery.error,
    refetch: bookingsQuery.refetch,
    createBooking,
    updateStatus,
    getBookingById,
    isCreating: createMutation.isLoading,
    isUpdating: updateStatusMutation.isLoading,
  };
}

/**
 * Hook for getting a single booking by ID
 */
export function useBooking(bookingId: string) {
  return trpc.booking.getById.useQuery(
    { bookingId },
    { enabled: !!bookingId }
  );
}
