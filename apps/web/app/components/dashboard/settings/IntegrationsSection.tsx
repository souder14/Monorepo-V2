'use client';

import React, { useEffect, useState } from 'react';
import { Check, Instagram, CreditCard, MessageSquare, Loader2 } from 'lucide-react';

type Provider = 'google_calendar' | 'instagram' | 'stripe' | 'twilio';

const IntegrationsSection = () => {
  // Mock auth state
  const tenant = { id: 'mock-tenant-id' };
  const tenantUser = { tenant_id: 'mock-tenant-id' };
  const isAdmin = true;
  const tenantId = tenant?.id ?? tenantUser?.tenant_id ?? null;

  const [isLoading, setIsLoading] = useState(true);
  const [updating, setUpdating] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState<Record<Provider, boolean>>({
    google_calendar: false,
    instagram: false,
    stripe: false,
    twilio: false,
  });

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      await new Promise(r => setTimeout(r, 600)); // Mock delay

      if (tenantId) {
        setConnected({
          google_calendar: true,
          instagram: false,
          stripe: true,
          twilio: false,
        });
      }
      setIsLoading(false);
    };

    load();
  }, [tenantId]);

  const toggle = async (provider: Provider) => {
    if (!isAdmin) {
      setError('Only admins can manage integrations.');
      return;
    }

    setUpdating(provider);
    setError(null);

    try {
      await new Promise(r => setTimeout(r, 800)); // Mock update
      setConnected((prev) => ({ ...prev, [provider]: !prev[provider] }));
    } catch (e: any) {
      setError(e?.message || 'Failed to update integration');
    } finally {
      setUpdating(null);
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
    <div className="space-y-6 animate-fade-in max-w-4xl">
      {error && (
        <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 text-sm font-medium">
          {error}
        </div>
      )}

      <div className="grid gap-4">
        {/* Google Calendar */}
        <div className="flex flex-col sm:flex-row items-center justify-between p-6 bg-card border border-border rounded-2xl gap-6">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <div className="w-14 h-14 bg-white border border-gray-100 rounded-xl flex items-center justify-center shadow-sm">
              <img
                src="https://upload.wikimedia.org/wikipedia/commons/a/a5/Google_Calendar_icon_%282020%29.svg"
                alt="Google Calendar"
                className="w-8 h-8"
              />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-lg">Google Calendar</h3>
              <p className="text-sm text-muted-foreground">Sync appointments to avoid double bookings.</p>
            </div>
          </div>
          <button
            onClick={() => toggle('google_calendar')}
            disabled={!isAdmin || updating === 'google_calendar'}
            className={`w-full sm:w-auto px-5 py-2.5 font-bold rounded-xl border transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${connected.google_calendar
              ? 'bg-muted/50 text-foreground border-border hover:bg-muted'
              : 'bg-primary-600 text-white border-primary-600 shadow-lg shadow-primary-500/20 hover:bg-primary-500'
              }`}
          >
            {updating === 'google_calendar' ? (
              <Loader2 size={18} className="animate-spin" />
            ) : connected.google_calendar ? (
              <Check size={18} className="text-green-500" />
            ) : null}
            {connected.google_calendar ? 'Connected' : 'Connect'}
          </button>
        </div>

        {/* Instagram */}
        <div className="flex flex-col sm:flex-row items-center justify-between p-6 bg-card border border-border rounded-2xl gap-6">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <div className="w-14 h-14 bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500 rounded-xl flex items-center justify-center shadow-sm text-white">
              <Instagram size={32} />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-lg">Instagram</h3>
              <p className="text-sm text-muted-foreground">Enable Ava to reply to DMs and comments.</p>
            </div>
          </div>
          <button
            onClick={() => toggle('instagram')}
            disabled={!isAdmin || updating === 'instagram'}
            className={`w-full sm:w-auto px-5 py-2.5 font-bold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${connected.instagram
              ? 'bg-muted/50 text-foreground border border-border hover:bg-muted'
              : 'bg-primary-600 text-white font-bold rounded-xl shadow-lg shadow-primary-500/20 hover:bg-primary-500'
              }`}
          >
            {updating === 'instagram' ? (
              <Loader2 size={18} className="animate-spin" />
            ) : connected.instagram ? (
              <Check size={18} className="text-green-500" />
            ) : null}
            {connected.instagram ? 'Connected' : 'Connect'}
          </button>
        </div>

        {/* Stripe */}
        <div className="flex flex-col sm:flex-row items-center justify-between p-6 bg-card border border-border rounded-2xl gap-6">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <div className="w-14 h-14 bg-[#635BFF] rounded-xl flex items-center justify-center shadow-sm text-white">
              <CreditCard size={32} />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-lg">Stripe</h3>
              <p className="text-sm text-muted-foreground">Collect deposits and sell products.</p>
            </div>
          </div>
          <button
            onClick={() => toggle('stripe')}
            disabled={!isAdmin || updating === 'stripe'}
            className={`w-full sm:w-auto px-5 py-2.5 font-bold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${connected.stripe
              ? 'bg-muted/50 text-foreground border border-border hover:bg-muted'
              : 'bg-primary-600 text-white font-bold rounded-xl shadow-lg shadow-primary-500/20 hover:bg-primary-500'
              }`}
          >
            {updating === 'stripe' ? (
              <Loader2 size={18} className="animate-spin" />
            ) : connected.stripe ? (
              <Check size={18} className="text-green-500" />
            ) : null}
            {connected.stripe ? 'Connected' : 'Connect'}
          </button>
        </div>

        {/* Twilio (SMS) */}
        <div className="flex flex-col sm:flex-row items-center justify-between p-6 bg-card border border-border rounded-2xl gap-6">
          <div className="flex items-center gap-4 w-full sm:w-auto">
            <div className="w-14 h-14 bg-red-500 rounded-xl flex items-center justify-center shadow-sm text-white">
              <MessageSquare size={32} />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-lg">SMS (Twilio)</h3>
              <p className="text-sm text-muted-foreground">Send automated texts and reminders.</p>
            </div>
          </div>
          <button
            onClick={() => toggle('twilio')}
            disabled={!isAdmin || updating === 'twilio'}
            className={`w-full sm:w-auto px-5 py-2.5 font-bold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${connected.twilio
              ? 'bg-muted/50 text-foreground border border-border hover:bg-muted'
              : 'bg-primary-600 text-white font-bold rounded-xl shadow-lg shadow-primary-500/20 hover:bg-primary-500'
              }`}
          >
            {updating === 'twilio' ? (
              <Loader2 size={18} className="animate-spin" />
            ) : connected.twilio ? (
              <Check size={18} className="text-green-500" />
            ) : null}
            {connected.twilio ? 'Connected' : 'Connect'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default IntegrationsSection;