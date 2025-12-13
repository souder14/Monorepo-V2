'use client';

import React, { useEffect, useState } from 'react';
import { Zap, Sparkles, AlertCircle, Save, Loader2 } from 'lucide-react';

const AiSection = () => {
  // Mock auth state
  const tenant = { id: 'mock-tenant-id' };
  const tenantUser = { tenant_id: 'mock-tenant-id' };
  const isAdmin = true;
  const tenantId = tenant?.id ?? tenantUser?.tenant_id ?? null;

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [autopilotEnabled, setAutopilotEnabled] = useState(true);
  const [smartWaitlistEnabled, setSmartWaitlistEnabled] = useState(true);
  const [flashBookingLinksEnabled, setFlashBookingLinksEnabled] = useState(false);
  const [tone, setTone] = useState<'professional' | 'friendly' | 'casual'>('friendly');
  const [customInstructions, setCustomInstructions] = useState('');

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      await new Promise(r => setTimeout(r, 600)); // Mock delay

      if (tenantId) {
          setAutopilotEnabled(true);
          setSmartWaitlistEnabled(true);
          setFlashBookingLinksEnabled(false);
          setTone('friendly');
          setCustomInstructions('');
      }
      setIsLoading(false);
    };

    load();
  }, [tenantId]);

  const handleSave = async () => {
    if (!isAdmin) {
      setError('Only admins can update AI settings.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setSaved(false);

    try {
      await new Promise(r => setTimeout(r, 1000)); // Mock save
      setSaved(true);
    } catch (e: any) {
      setError(e?.message || 'Failed to save AI settings');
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
        {saved && !error && (
          <div className="p-3 rounded-xl border border-green-500/30 bg-green-500/10 text-green-600 text-sm font-medium">
            Saved.
          </div>
        )}

        {/* Autopilot Toggle */}
        <div className="p-6 bg-gradient-to-br from-primary-600 to-purple-600 dark:from-primary-900 dark:to-purple-900 rounded-3xl text-white shadow-xl relative overflow-hidden transition-colors duration-300">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
            
            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-start gap-4">
                    <div className="p-3 bg-white/10 rounded-2xl backdrop-blur-sm">
                        <Zap size={32} className="text-yellow-300 fill-yellow-300" />
                    </div>
                    <div>
                        <h3 className="text-2xl font-bold mb-2">Ava Autopilot</h3>
                        <p className="text-primary-50 dark:text-primary-100 max-w-md leading-relaxed">
                            When enabled, Ava will automatically reply to new booking inquiries on Instagram and SMS. She will check your calendar and secure the deposit.
                        </p>
                    </div>
                </div>
                
                <div className="flex items-center gap-3 bg-black/20 p-2 rounded-2xl backdrop-blur-sm border border-white/10 shadow-inner">
                    <button 
                        onClick={() => setAutopilotEnabled(false)}
                        disabled={!isAdmin || isSaving}
                        className={`text-sm font-bold px-2 transition-colors duration-300 outline-none disabled:opacity-50 ${!autopilotEnabled ? 'text-white' : 'text-white/50 hover:text-white'}`}
                    >
                        OFF
                    </button>
                    <button 
                        onClick={() => setAutopilotEnabled(!autopilotEnabled)}
                        disabled={!isAdmin || isSaving}
                        className={`w-14 h-8 rounded-full p-1 transition-all duration-300 relative shadow-inner focus:outline-none focus:ring-2 focus:ring-white/20 disabled:opacity-60 ${autopilotEnabled ? 'bg-green-500' : 'bg-black/40'}`}
                        aria-label="Toggle Autopilot"
                    >
                        <div className={`w-6 h-6 bg-white rounded-full shadow-md absolute top-1 left-1 transition-transform duration-300 ${autopilotEnabled ? 'translate-x-6' : 'translate-x-0'}`}></div>
                    </button>
                    <button 
                        onClick={() => setAutopilotEnabled(true)}
                        disabled={!isAdmin || isSaving}
                        className={`text-sm font-bold px-2 transition-colors duration-300 outline-none disabled:opacity-50 ${autopilotEnabled ? 'text-white' : 'text-white/50 hover:text-white'}`}
                    >
                        ON
                    </button>
                </div>
            </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
            {/* Smart Waitlist */}
            <div className="p-6 bg-card border border-border rounded-2xl hover:border-primary-500/30 transition-colors">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-purple-500/10 rounded-lg text-purple-600">
                        <Sparkles size={20} />
                    </div>
                    <h4 className="text-lg font-bold text-foreground">Smart Waitlist</h4>
                </div>
                <p className="text-sm text-muted-foreground mb-6 h-10">
                    Automatically notify clients when a slot opens up due to a cancellation.
                </p>
                <div className="flex items-center justify-between border-t border-border pt-4">
                    <span className="text-sm font-medium text-foreground">Status</span>
                    <button
                      type="button"
                      onClick={() => setSmartWaitlistEnabled(!smartWaitlistEnabled)}
                      disabled={!isAdmin || isSaving}
                      className={`w-12 h-6 rounded-full p-1 transition-colors cursor-pointer disabled:opacity-50 ${smartWaitlistEnabled ? 'bg-primary-600' : 'bg-muted'}`}
                      aria-label="Toggle smart waitlist"
                    >
                      <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${smartWaitlistEnabled ? 'translate-x-6' : 'translate-x-0'}`}></div>
                    </button>
                </div>
            </div>

            {/* Flash Booking */}
            <div className="p-6 bg-card border border-border rounded-2xl hover:border-primary-500/30 transition-colors">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-orange-500/10 rounded-lg text-orange-600">
                        <AlertCircle size={20} />
                    </div>
                    <h4 className="text-lg font-bold text-foreground">Flash Booking Links</h4>
                </div>
                <p className="text-sm text-muted-foreground mb-6 h-10">
                    Send time-sensitive booking links (e.g., "Expires in 15 mins") to fill spots fast.
                </p>
                <div className="flex items-center justify-between border-t border-border pt-4">
                    <span className="text-sm font-medium text-foreground">Status</span>
                    <button
                      type="button"
                      onClick={() => setFlashBookingLinksEnabled(!flashBookingLinksEnabled)}
                      disabled={!isAdmin || isSaving}
                      className={`w-12 h-6 rounded-full p-1 transition-colors cursor-pointer disabled:opacity-50 ${flashBookingLinksEnabled ? 'bg-primary-600' : 'bg-muted'}`}
                      aria-label="Toggle flash booking links"
                    >
                      <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${flashBookingLinksEnabled ? 'translate-x-6' : 'translate-x-0'}`}></div>
                    </button>
                </div>
            </div>
        </div>

        {/* Persona Settings */}
        <div className="space-y-4 pt-4 border-t border-border/50">
            <h3 className="text-lg font-bold text-foreground">AI Personality</h3>
            
            <div className="grid md:grid-cols-3 gap-4">
                 {[
                   { label: 'Professional', value: 'professional' as const },
                   { label: 'Friendly', value: 'friendly' as const },
                   { label: 'Casual', value: 'casual' as const },
                 ].map((opt) => {
                   const active = tone === opt.value;
                   return (
                     <button
                       key={opt.value}
                       type="button"
                       onClick={() => setTone(opt.value)}
                       disabled={!isAdmin || isSaving}
                       className={`p-4 rounded-xl border cursor-pointer text-center transition-all disabled:opacity-50 ${active
                         ? 'bg-primary-500/10 border-primary-500 text-primary-700 dark:text-primary-300'
                         : 'bg-card border-border hover:bg-muted'
                         }`}
                     >
                       <span className="font-bold text-sm text-foreground">{opt.label}</span>
                     </button>
                   );
                 })}
            </div>
            
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Custom Instructions</label>
              <textarea 
                rows={4}
                placeholder="E.g. Always mention that we require a 24h cancellation notice. Be polite but firm about deposits." 
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                disabled={!isAdmin || isSaving}
                className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:ring-2 focus:ring-primary-500 outline-none transition-all text-sm font-medium"
              />
            </div>
        </div>

        <div className="flex justify-end pt-4">
          <button
            onClick={handleSave}
            disabled={!isAdmin || isSaving || !tenantId}
            className="px-6 py-3 bg-foreground text-background font-bold rounded-xl hover:opacity-90 transition-opacity shadow-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            Save Changes
          </button>
        </div>
    </div>
  );
};

export default AiSection;