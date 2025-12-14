'use client';

import { trpc } from '@avabooking/trpc/react';

interface UseServicesOptions {
  category?: string;
  activeOnly?: boolean;
}

/**
 * Hook for fetching services using tRPC
 * 
 * Provides type-safe access to service operations including:
 * - Listing services with optional filters
 * - Getting service by ID
 */
export function useServices(options: UseServicesOptions = {}) {
  const { category, activeOnly } = options;

  const query = trpc.service.list.useQuery({
    category,
    isActive: activeOnly,
  });

  return {
    services: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for getting a single service by ID
 */
export function useService(serviceId: string) {
  return trpc.service.getById.useQuery(
    { serviceId },
    { enabled: !!serviceId }
  );
}

/**
 * Hook for listing active services (for booking flow)
 */
export function useActiveServices() {
  return useServices({ activeOnly: true });
}
