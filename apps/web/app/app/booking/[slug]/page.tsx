'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookingLayout } from '@/components/booking/BookingLayout';
import { BookingCalendar } from '@/components/booking/BookingCalendar';
import { PaymentForm } from '@/components/booking/PaymentForm';
import { ServiceSelectionGrid } from '@/components/booking/ServiceSelectionGrid';
import { ServiceSelectionPanel, Service, UpsellItem } from '@/components/booking/ServiceSelectionPanel';
import { BookingTimeSlot, TimeSlotPicker } from '@/components/booking/TimeSlotPicker';
import { UpsellsSection } from '@/components/booking/UpsellsSection';
import { callEdgeFunction } from '@/lib/edge-functions';

type BookingStep = 'service' | 'dateTime' | 'upsells' | 'payment' | 'confirmation';

type BookingPublicResponse = {
  tenant: { slug: string; business_name: string };
  profile: { timezone?: string | null } | null;
  booking_settings: { buffer_minutes: number; booking_window_days: number | null; min_notice_hours: number } | null;
  availability: { day_of_week: number; start_time: string; end_time: string }[];
  services: {
    id: string;
    name: string;
    description: string | null;
    duration_minutes: number;
    price: number;
    category: string;
    color: string;
    requires_deposit: boolean;
    deposit_amount: number | null;
  }[];
  add_ons: { id: string; name: string; description: string | null; price: number }[];
};

type TimeslotsResponse = {
  time_zone: string;
  duration_minutes: number;
  slots: { label: string; start_at: string; end_at: string }[];
};

type BookingCreateResponse = {
  appointment_id: string;
  start_at: string;
  end_at: string;
  total_amount: number;
  amount_due_now: number;
  payment_kind: 'deposit' | 'full';
};

const weekdayToIndex: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

function durationLabel(minutes: number) {
  const n = Number(minutes) || 0;
  return `${n}m`;
}

function isoDateInTimeZone(date: Date, timeZone: string): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0));
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function weekdayIndexInTimeZone(date: Date, timeZone: string): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0));
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long' }).format(d);
  return weekdayToIndex[weekday] ?? 0;
}

function diffDays(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map((n) => parseInt(n, 10));
  const [y2, m2, d2] = toIso.split('-').map((n) => parseInt(n, 10));
  const a = Date.UTC(y1, m1 - 1, d1, 12, 0, 0);
  const b = Date.UTC(y2, m2 - 1, d2, 12, 0, 0);
  return Math.floor((b - a) / 86_400_000);
}

function splitFullName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first_name: null, last_name: null };
  if (parts.length === 1) return { first_name: parts[0], last_name: null };
  return { first_name: parts[0], last_name: parts.slice(1).join(' ') };
}

export default function BookingPage({ params }: { params: { slug: string } }) {
  const slug = params.slug;

  const [step, setStep] = useState<BookingStep>('service');
  const [publicData, setPublicData] = useState<BookingPublicResponse | null>(null);
  const [isLoadingPublic, setIsLoadingPublic] = useState(true);
  const [publicError, setPublicError] = useState<string | null>(null);

  const [selectedService, setSelectedService] = useState<(Service & { requiresDeposit?: boolean; depositAmount?: number | null }) | null>(
    null
  );
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<BookingTimeSlot | null>(null);
  const [selectedUpsells, setSelectedUpsells] = useState<string[]>([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [taxRate] = useState(0.08);

  const [timeSlots, setTimeSlots] = useState<BookingTimeSlot[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<BookingCreateResponse | null>(null);

  const businessName = publicData?.tenant?.business_name ?? slug;
  const timeZone = publicData?.profile?.timezone ?? 'UTC';
  const bookingSettings = publicData?.booking_settings ?? { min_notice_hours: 0, booking_window_days: null, buffer_minutes: 0 };

  const services = useMemo(() => {
    const rows = publicData?.services ?? [];
    return rows.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description ?? '',
      duration: durationLabel(s.duration_minutes ?? 0),
      price: Number(s.price ?? 0),
      category: s.category ?? 'General',
      requiresDeposit: !!s.requires_deposit,
      depositAmount: s.deposit_amount ?? null,
    })) satisfies (Service & { requiresDeposit: boolean; depositAmount: number | null })[];
  }, [publicData]);

  const upsells = useMemo(() => {
    const rows = publicData?.add_ons ?? [];
    return rows.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description ?? undefined,
      price: Number(a.price ?? 0),
    })) satisfies UpsellItem[];
  }, [publicData]);

  const availableDayOfWeek = useMemo(() => {
    return new Set((publicData?.availability ?? []).map((r) => r.day_of_week));
  }, [publicData]);

  const isDateDisabled = useCallback(
    (date: Date) => {
      if (!publicData) return true;
      const iso = isoDateInTimeZone(date, timeZone);
      const todayIso = isoDateInTimeZone(new Date(), timeZone);

      const dDays = diffDays(todayIso, iso);
      if (dDays < 0) return true;
      if (bookingSettings.booking_window_days !== null && dDays > bookingSettings.booking_window_days) return true;

      const dayOfWeek = weekdayIndexInTimeZone(date, timeZone);
      return !availableDayOfWeek.has(dayOfWeek);
    },
    [availableDayOfWeek, bookingSettings.booking_window_days, publicData, timeZone]
  );

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setIsLoadingPublic(true);
      setPublicError(null);
      try {
        const data = await callEdgeFunction<BookingPublicResponse>('booking-public', { slug });
        if (cancelled) return;
        setPublicData(data);
      } catch (e: any) {
        if (!cancelled) setPublicError(e?.message || 'Failed to load booking page');
      } finally {
        if (!cancelled) setIsLoadingPublic(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!publicData) return;

    const seed = new Date(Date.now() + (bookingSettings.min_notice_hours ?? 0) * 60 * 60_000);
    for (let i = 0; i < 365; i += 1) {
      const d = new Date(seed);
      d.setDate(seed.getDate() + i);
      if (!isDateDisabled(d)) {
        setSelectedDate(d);
        return;
      }
    }
  }, [publicData, bookingSettings.min_notice_hours, isDateDisabled]);

  useEffect(() => {
    let cancelled = false;
    const loadSlots = async () => {
      if (!publicData || !selectedService || !selectedDate) return;

      setIsLoadingSlots(true);
      setSlotsError(null);
      try {
        const dateIso = isoDateInTimeZone(selectedDate, timeZone);
        const data = await callEdgeFunction<TimeslotsResponse>('booking-timeslots', {
          slug,
          service_id: selectedService.id,
          date: dateIso,
        });

        if (cancelled) return;
        setTimeSlots(
          (data.slots ?? []).map((s) => ({
            label: s.label,
            startAt: s.start_at,
            endAt: s.end_at,
          }))
        );
      } catch (e: any) {
        if (!cancelled) {
          setTimeSlots([]);
          setSlotsError(e?.message || 'Failed to load times');
        }
      } finally {
        if (!cancelled) setIsLoadingSlots(false);
      }
    };

    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, [publicData, selectedDate, selectedService, slug, timeZone]);

  const handleServiceSelect = (service: Service & { requiresDeposit?: boolean; depositAmount?: number | null }) => {
    setSelectedService(service);
    setSelectedSlot(null);
    setSelectedUpsells([]);
    setStep('dateTime');
  };

  const handleDateSelect = (date: Date) => {
    setSelectedDate(date);
    setSelectedSlot(null);
  };

  const handleTimeSelectionContinue = useCallback(() => {
    if (selectedSlot) {
      setStep('upsells');
    }
  }, [selectedSlot]);

  const handleToggleUpsell = (id: string) => {
    setSelectedUpsells((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleUpsellConfirm = () => {
    if (!selectedService || !selectedDate || !selectedSlot) {
      setStep('service');
      return;
    }
    setStep('payment');
  };

  const calculateTotal = () => {
    const servicePrice = selectedService ? (typeof selectedService.price === 'number' ? selectedService.price : 0) : 0;
    const upsellsTotal = upsells
      .filter((u) => selectedUpsells.includes(u.id))
      .reduce((sum, item) => sum + item.price, 0);

    const subtotal = servicePrice + upsellsTotal;
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = taxable * taxRate;
    return Math.max(0, subtotal - discountAmount + taxAmount);
  };

  const amountDueNow = useMemo(() => {
    const total = calculateTotal();
    const deposit = selectedService?.requiresDeposit ? Number(selectedService.depositAmount ?? 0) : 0;
    if (selectedService?.requiresDeposit && deposit > 0) return deposit;
    return total;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedService, selectedUpsells, discountAmount, taxRate]);

  const handleApplyDiscount = async (code: string) => {
    // Placeholder for future promo logic.
    if (code.toLowerCase() === 'welcome10') {
      setDiscountAmount(10);
      return true;
    }
    return false;
  };

  const handlePaymentComplete = async (input: { fullName: string; email: string; phone: string }) => {
    if (!selectedService || !selectedDate || !selectedSlot) return;

    setBookingError(null);
    try {
      const name = splitFullName(input.fullName);
      const result = await callEdgeFunction<BookingCreateResponse>('booking-create', {
        slug,
        service_id: selectedService.id,
        start_at: selectedSlot.startAt,
        add_on_ids: selectedUpsells,
        customer: {
          first_name: name.first_name,
          last_name: name.last_name,
          email: input.email,
          phone: input.phone,
        },
        notes: null,
      });

      setConfirmation(result);
      setStep('confirmation');
    } catch (e: any) {
      setBookingError(e?.message || 'Booking failed');
      throw e;
    }
  };

  const handleBackToService = () => {
    setStep('service');
  };

  const handleBackToDateTime = () => {
    setStep('dateTime');
  };

  const handleBackToUpsells = () => {
    setStep('upsells');
  };

  if (isLoadingPublic) {
    return (
      <BookingLayout>
        <div className="w-full h-full flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
      </BookingLayout>
    );
  }

  if (publicError || !publicData) {
    return (
      <BookingLayout>
        <div className="w-full h-full flex flex-col items-center justify-center text-center p-8">
          <h2 className="text-lg font-bold mb-2 text-foreground">Unable to load booking page</h2>
          <p className="text-sm text-muted-foreground">{publicError ?? 'Unknown error'}</p>
        </div>
      </BookingLayout>
    );
  }

  return (
    <BookingLayout step={step === 'payment' ? 'payment' : undefined}>
      <AnimatePresence mode="wait">
        {(step === 'service' || step === 'dateTime' || step === 'upsells' || step === 'payment') && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="w-full h-full flex flex-col lg:flex-row"
          >
            <ServiceSelectionPanel
              businessName={businessName}
              selectedService={selectedService}
              selectedDate={selectedDate}
              selectedTime={selectedSlot?.label ?? null}
              upsells={upsells}
              selectedUpsellIds={selectedUpsells}
              taxRate={taxRate}
              discountAmount={discountAmount}
            />

            {step === 'service' && (
              <motion.div
                key="serviceGrid"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="flex-1 p-6 md:p-8 overflow-hidden"
              >
                <ServiceSelectionGrid
                  services={services}
                  selectedServiceId={selectedService?.id ?? null}
                  onSelectService={handleServiceSelect}
                  onContinue={() => {}}
                />
              </motion.div>
            )}

            {step === 'dateTime' && (
              <motion.div
                key="dateTime"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="flex-1 flex flex-col lg:flex-row overflow-hidden"
              >
                <BookingCalendar
                  selectedDate={selectedDate}
                  onSelectDate={handleDateSelect}
                  onBack={handleBackToService}
                  minNoticeHours={bookingSettings.min_notice_hours ?? 0}
                  isDateDisabled={isDateDisabled}
                  className="bg-card"
                  currentStep={2}
                  totalSteps={4}
                />

                <motion.div
                  key="timePicker"
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  className="flex-1 min-w-0 overflow-hidden"
                >
                  <TimeSlotPicker
                    date={selectedDate}
                    slots={timeSlots}
                    selectedStartAt={selectedSlot?.startAt ?? null}
                    isLoading={isLoadingSlots}
                    error={slotsError}
                    onSelectSlot={setSelectedSlot}
                    onContinue={handleTimeSelectionContinue}
                  />
                </motion.div>
              </motion.div>
            )}

            {step === 'upsells' && (
              <motion.div
                key="upsells"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="flex-1 flex justify-center p-0 md:p-0 min-w-0"
              >
                <UpsellsSection
                  onBack={handleBackToDateTime}
                  onConfirm={handleUpsellConfirm}
                  items={upsells}
                  selectedIds={selectedUpsells}
                  onToggle={handleToggleUpsell}
                />
              </motion.div>
            )}

            {step === 'payment' && (
              <motion.div
                key="payment"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3 }}
                className="flex-1 flex justify-center p-0 md:p-0 min-w-0"
              >
                <div className="w-full">
                  {bookingError ? (
                    <div className="p-3 m-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 text-sm font-medium">
                      {bookingError}
                    </div>
                  ) : null}
                  <PaymentForm
                    totalAmount={amountDueNow}
                    onBack={handleBackToUpsells}
                    onComplete={handlePaymentComplete}
                    onApplyDiscount={handleApplyDiscount}
                  />
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {step === 'confirmation' && selectedService && selectedDate && selectedSlot && (
          <motion.div
            key="confirmation"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="flex-1 p-8 flex flex-col items-center justify-center text-center"
          >
            <div className="h-16 w-16 bg-green-500/10 rounded-full flex items-center justify-center mb-6 text-green-500">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            </div>
            <h2 className="text-2xl font-semibold mb-2 text-foreground">Booking Confirmed!</h2>
            <p className="text-muted-foreground mb-2">
              You&apos;re all set for {selectedService.name} on {selectedDate.toLocaleDateString()} at {selectedSlot.label}.
            </p>
            {confirmation ? (
              <p className="text-xs text-muted-foreground mb-6">
                Confirmation ID: <span className="font-mono">{confirmation.appointment_id}</span>
              </p>
            ) : null}
            <button
              onClick={() => {
                setConfirmation(null);
                setSelectedService(null);
                setSelectedSlot(null);
                setSelectedUpsells([]);
                setDiscountAmount(0);
                setStep('service');
              }}
              className="px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              Book Another
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </BookingLayout>
  );
}

