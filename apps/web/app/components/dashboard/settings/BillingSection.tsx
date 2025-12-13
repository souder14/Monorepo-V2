'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Copy, CreditCard, Loader2, Plus } from 'lucide-react';

type SubscriptionRow = {
  plan_code: string;
  status: string;
  current_period_end: string | null;
  billing_plans?: { name: string; price_cents: number; interval: string } | null;
};

type InvoiceRow = {
  id: string;
  invoice_number: string | null;
  amount_cents: number;
  status: string;
  invoice_date: string;
};

export default function BillingSection() {
  // Mock auth state
  const tenant = { id: 'mock-tenant-id' };
  const tenantUser = { tenant_id: 'mock-tenant-id' };
  const isAdmin = true;
  const tenantId = tenant?.id ?? tenantUser?.tenant_id ?? null;

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionRow | null>(null);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      await new Promise(r => setTimeout(r, 600)); // Mock delay

      if (tenantId) {
        setSubscription({
          plan_code: 'pro',
          status: 'active',
          current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          billing_plans: { name: 'Pro Plan', price_cents: 2900, interval: 'month' }
        });
        setInvoices([
            { id: '1', invoice_number: 'INV-001', amount_cents: 2900, status: 'paid', invoice_date: new Date().toISOString() },
            { id: '2', invoice_number: 'INV-002', amount_cents: 2900, status: 'paid', invoice_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString() },
        ]);
      }
      setIsLoading(false);
    };

    load();
  }, [tenantId]);

  const planName = subscription?.billing_plans?.name ?? subscription?.plan_code ?? 'Plan';
  const price = subscription?.billing_plans?.price_cents != null
    ? (subscription.billing_plans.price_cents / 100).toFixed(2)
    : null;
  const interval = subscription?.billing_plans?.interval ?? 'month';
  const status = subscription?.status ?? 'active';

  const nextBillingDate = subscription?.current_period_end ? new Date(subscription.current_period_end) : null;
  const nextBillingLabel = nextBillingDate
    ? nextBillingDate.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    : '—';

  const setPlan = async (plan_code: string) => {
    if (!isAdmin) {
      setError('Only admins can manage billing.');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      await new Promise(r => setTimeout(r, 800)); // Mock save
      setSubscription((prev) => (prev ? { ...prev, plan_code } : prev));
    } catch (e: any) {
      setError(e?.message || 'Failed to update subscription');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-primary-500" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in max-w-4xl">
      {error && (
        <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 text-sm font-medium">
          {error}
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h3 className="text-2xl font-bold text-foreground">{planName}</h3>
            <span className="px-3 py-1 bg-green-500/10 text-green-600 text-xs font-bold uppercase rounded-full border border-green-500/20">
              {status}
            </span>
          </div>
          <p className="text-muted-foreground">
            {price ? `$${price}/${interval}` : '—'} · Next billing date:{' '}
            <span className="text-foreground font-medium">{nextBillingLabel}</span>
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setPlan('free')}
            disabled={!isAdmin || isSaving || subscription?.plan_code === 'free'}
            className="px-5 py-2.5 bg-background border border-border text-foreground font-bold rounded-xl hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Manage Subscription
          </button>
          <button
            onClick={() => setPlan('pro')}
            disabled={!isAdmin || isSaving || subscription?.plan_code === 'pro'}
            className="px-5 py-2.5 bg-primary-600 text-white font-bold rounded-xl shadow-lg shadow-primary-500/20 hover:bg-primary-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? <Loader2 size={18} className="animate-spin" /> : 'Upgrade Plan'}
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h4 className="font-bold text-foreground flex items-center gap-2">
            <CreditCard size={18} /> Payment Methods
          </h4>
          <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-6 bg-muted rounded flex items-center justify-center text-muted-foreground text-[10px] font-bold">
                Visa
              </div>
              <div className="text-sm font-medium text-foreground">•••• 4242</div>
            </div>
            <span className="text-xs text-muted-foreground">Expires 12/28</span>
          </div>
          <button
            className="text-sm font-bold text-primary-600 hover:text-primary-500 flex items-center gap-1 opacity-50 cursor-not-allowed"
            disabled
          >
            <Plus size={16} /> Add new method
          </button>
        </div>

        <div className="space-y-4">
          <h4 className="font-bold text-foreground flex items-center gap-2">
            <ArrowUpRight size={18} /> Usage
          </h4>
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-muted-foreground">AI Bookings</span>
                <span className="font-bold text-foreground">42 / 100</span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary-600 w-[42%] rounded-full"></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-muted-foreground">SMS Segments</span>
                <span className="font-bold text-foreground">150 / 500</span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-purple-600 w-[30%] rounded-full"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="pt-8 border-t border-border">
        <h4 className="font-bold text-foreground mb-4">Invoice History</h4>
        {invoices.length === 0 ? (
          <div className="text-sm text-muted-foreground">No invoices yet.</div>
        ) : (
          <div className="space-y-2">
            {invoices.map((inv) => {
              const amount = `$${(inv.amount_cents / 100).toFixed(2)}`;
              const dateLabel = new Date(inv.invoice_date).toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              });
              return (
                <div
                  key={inv.id}
                  className="flex items-center justify-between p-4 hover:bg-muted/30 rounded-xl transition-colors cursor-pointer border-b border-border/50 last:border-0"
                >
                  <div className="flex items-center gap-4">
                    <div className="p-2 bg-muted rounded-lg text-muted-foreground">
                      <Copy size={16} />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-foreground">
                        Invoice {inv.invoice_number ? `#${inv.invoice_number}` : ''}
                      </div>
                      <div className="text-xs text-muted-foreground">{dateLabel}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-foreground">{amount}</div>
                    <div className="text-xs text-muted-foreground font-medium">{inv.status}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}