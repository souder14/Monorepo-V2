'use client';

import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { trpc, createTRPCClient } from '@avabooking/trpc/react';
import { useTenant } from '@/hooks/useTenant';

interface TRPCProviderProps {
  children: ReactNode;
}

/**
 * Inner provider that has access to tenant context
 */
function TRPCProviderInner({ children }: TRPCProviderProps) {
  const { tenant } = useTenant();

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 1000, // 5 seconds
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const [trpcClient] = useState(() =>
    createTRPCClient('/api/trpc', () => {
      const headers: Record<string, string> = {};
      if (tenant?.slug) {
        headers['x-tenant-id'] = tenant.slug;
      }
      return headers;
    })
  );

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </trpc.Provider>
  );
}

/**
 * tRPC Provider component that wraps the app with QueryClient and tRPC client.
 * 
 * This provider:
 * - Creates a singleton QueryClient for React Query
 * - Creates a tRPC client configured to use the /api/trpc endpoint
 * - Automatically includes tenant identifier in request headers
 * - Provides type-safe API access throughout the app
 */
export function TRPCProvider({ children }: TRPCProviderProps) {
  return <TRPCProviderInner>{children}</TRPCProviderInner>;
}
