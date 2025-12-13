'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Tenant } from '@/types/database';

interface TenantContextType {
    tenant: Tenant | null;
    isLoading: boolean;
    error: Error | null;
    refreshTenant: () => Promise<void>;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

// Mock tenant data
const MOCK_TENANT: Tenant = {
    id: 'mock-tenant-id',
    subdomain: 'demo-salon',
    business_name: 'Demo Salon',
    slug: 'demo-salon',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    plan_id: null,
    is_active: true,
    settings: {},
    ai_config: {},
    ai_credits: 100,
};

export function TenantProvider({ children }: { children: ReactNode }) {
    const [tenant, setTenant] = useState<Tenant | null>(MOCK_TENANT);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);

    const refreshTenant = async () => {
        // Mock refresh - no-op
        setTenant(MOCK_TENANT);
    };

    return (
        <TenantContext.Provider value={{ tenant, isLoading, error, refreshTenant }}>
            {children}
        </TenantContext.Provider>
    );
}

export function useTenant() {
    const context = useContext(TenantContext);
    if (context === undefined) {
        throw new Error('useTenant must be used within a TenantProvider');
    }
    return context;
}

// Hook to get tenant client - returns mock client interface
export function useTenantClient() {
    const { tenant } = useTenant();

    return {
        client: null,
        isLoading: false,
        tenantId: tenant?.id
    };
}

// Hook to resolve tenant from URL/subdomain
export function useTenantResolution() {
    return {
        tenantId: 'mock-tenant-id',
        isLoading: false
    };
}