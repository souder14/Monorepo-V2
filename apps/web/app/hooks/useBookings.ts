'use client';

import { useState } from 'react';
import { Booking, Service, User, Staff, BookingStatus } from '../types/database';

interface BookingWithDetails extends Booking {
  services: Service | null;
  clients: User | null;
  staff_details: Staff | null;
}

interface UseBookingsOptions {
  dateRange?: {
    start: Date;
    end: Date;
  };
  status?: string[];
  staffId?: string;
  serviceId?: string;
  search?: string;
}

// Mock booking data
const MOCK_BOOKINGS: BookingWithDetails[] = [
  {
    id: '1',
    tenant_id: 'mock-tenant-id',
    client_id: 'client-1',
    staff_id: 'staff-1',
    service_id: 'service-1',
    start_time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    end_time: new Date(Date.now() + 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(),
    status: 'confirmed',
    price: 75.00,
    deposit_paid: true,
    deposit_amount: 25.00,
    notes: 'Regular client',
    internal_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    source: 'web',
    channel_specific_id: null,
    upsells: [],
    calendar_event_id: null,
    services: {
      id: 'service-1',
      tenant_id: 'mock-tenant-id',
      name: 'Haircut & Style',
      description: 'Professional haircut with styling',
      duration_minutes: 60,
      price: 75.00,
      category: 'Hair',
      color: '#8B5CF6',
      is_active: true,
      requires_deposit: true,
      deposit_amount: 25.00,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    clients: {
      id: 'client-1',
      tenant_id: 'mock-tenant-id',
      email: 'emma.watson@email.com',
      first_name: 'Emma',
      last_name: 'Watson',
      phone: '+1234567890',
      phone_encrypted: null,
      role: 'client',
      auth_user_id: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      is_active: true,
      profile_image_url: null,
      notification_preferences: {},
    },
    staff_details: {
      id: 'staff-1',
      tenant_id: 'mock-tenant-id',
      user_id: null,
      name: 'Sarah Johnson',
      email: 'sarah@demo-salon.com',
      phone: null,
      specialties: ['Hair', 'Color'],
      commission_rate: 0.4,
      working_hours: {},
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  },
  {
    id: '2',
    tenant_id: 'mock-tenant-id',
    client_id: 'client-2',
    staff_id: 'staff-2',
    service_id: 'service-2',
    start_time: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    end_time: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 90 * 60 * 1000).toISOString(),
    status: 'pending',
    price: 120.00,
    deposit_paid: false,
    deposit_amount: 40.00,
    notes: null,
    internal_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    source: 'web',
    channel_specific_id: null,
    upsells: [],
    calendar_event_id: null,
    services: {
      id: 'service-2',
      tenant_id: 'mock-tenant-id',
      name: 'Color & Highlights',
      description: 'Full color treatment with highlights',
      duration_minutes: 90,
      price: 120.00,
      category: 'Color',
      color: '#EC4899',
      is_active: true,
      requires_deposit: true,
      deposit_amount: 40.00,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    clients: {
      id: 'client-2',
      tenant_id: 'mock-tenant-id',
      email: 'john.doe@email.com',
      first_name: 'John',
      last_name: 'Doe',
      phone: '+1987654321',
      phone_encrypted: null,
      role: 'client',
      auth_user_id: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      is_active: true,
      profile_image_url: null,
      notification_preferences: {},
    },
    staff_details: {
      id: 'staff-2',
      tenant_id: 'mock-tenant-id',
      user_id: null,
      name: 'Mike Brown',
      email: 'mike@demo-salon.com',
      phone: null,
      specialties: ['Color', 'Treatment'],
      commission_rate: 0.45,
      working_hours: {},
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  },
];

export function useBookings(tenantId: string, options: UseBookingsOptions = {}) {
  const [bookings] = useState<BookingWithDetails[]>(MOCK_BOOKINGS);
  const [isLoading] = useState(false);
  const [error] = useState<Error | null>(null);

  // Filter bookings based on options
  const filteredBookings = bookings.filter(booking => {
    if (options.search) {
      const searchLower = options.search.toLowerCase();
      const matchesClient =
        booking.clients?.first_name?.toLowerCase().includes(searchLower) ||
        booking.clients?.last_name?.toLowerCase().includes(searchLower) ||
        booking.clients?.email?.toLowerCase().includes(searchLower);
      const matchesService = booking.services?.name?.toLowerCase().includes(searchLower);
      if (!matchesClient && !matchesService) return false;
    }

    if (options.status && options.status.length > 0) {
      if (!options.status.includes(booking.status)) return false;
    }

    if (options.serviceId && booking.service_id !== options.serviceId) {
      return false;
    }

    if (options.staffId && booking.staff_id !== options.staffId) {
      return false;
    }

    return true;
  });

  const refetch = async () => {
    // No-op in mock
  };

  const createBooking = async (bookingData: Partial<Booking>) => {
    console.log('Mock: Creating booking', bookingData);
    return MOCK_BOOKINGS[0];
  };

  const updateBooking = async (data: Partial<Booking> & { id: string }) => {
    console.log('Mock: Updating booking', data);
    return MOCK_BOOKINGS[0];
  };

  const deleteBooking = async (id: string) => {
    console.log('Mock: Deleting booking', id);
  };

  const getBookingById = (id: string): BookingWithDetails | undefined => {
    return bookings.find(booking => booking.id === id);
  };

  const updateStatus = async (id: string, status: BookingStatus) => {
    console.log('Mock: Updating status', id, status);
  };

  return {
    bookings: filteredBookings,
    isLoading,
    error,
    refetch,
    createBooking,
    updateBooking,
    deleteBooking,
    getBookingById,
    updateStatus,
    isCreating: false,
    isUpdating: false,
    isDeleting: false,
  };
}