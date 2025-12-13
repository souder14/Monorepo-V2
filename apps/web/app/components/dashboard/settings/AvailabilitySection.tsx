'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Store, Calendar, Save, Plus, Trash2, Copy, Check, Loader2 } from 'lucide-react';
import { TimeSelect } from '@/components/ui/TimeSelect';
import { Select } from '@/components/ui/Select';

interface TimeSlot {
  start: string;
  end: string;
}

interface DaySchedule {
  name: string;
  isOpen: boolean;
  slots: TimeSlot[];
}

const AvailabilitySection = () => {
  // Mock auth state
  const tenant = { id: 'mock-tenant-id' };
  const tenantUser = { tenant_id: 'mock-tenant-id' };
  const isAdmin = true;
  const tenantId = tenant?.id ?? tenantUser?.tenant_id ?? null;

  const makeDefaultSchedule = (): DaySchedule[] => [
    { name: 'Monday', isOpen: true, slots: [{ start: '09:00', end: '17:00' }] },
    { name: 'Tuesday', isOpen: true, slots: [{ start: '09:00', end: '17:00' }] },
    { name: 'Wednesday', isOpen: true, slots: [{ start: '09:00', end: '17:00' }] },
    { name: 'Thursday', isOpen: true, slots: [{ start: '09:00', end: '17:00' }] },
    { name: 'Friday', isOpen: true, slots: [{ start: '09:00', end: '17:00' }] },
    { name: 'Saturday', isOpen: false, slots: [{ start: '10:00', end: '14:00' }] },
    { name: 'Sunday', isOpen: false, slots: [{ start: '10:00', end: '14:00' }] },
  ];

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [schedule, setSchedule] = useState<DaySchedule[]>(makeDefaultSchedule);

  // Settings State
  const [bufferTime, setBufferTime] = useState('No buffer');
  const [bookingWindow, setBookingWindow] = useState('3 months');

  // Copy Dropdown State
  const [activeCopyDropdown, setActiveCopyDropdown] = useState<number | null>(null);
  const [targetDays, setTargetDays] = useState<number[]>([]);
  const copyDropdownContainerRef = useRef<HTMLDivElement>(null);

  const toggleDay = (index: number) => {
    const newSchedule = [...schedule];
    newSchedule[index].isOpen = !newSchedule[index].isOpen;
    setSchedule(newSchedule);
  };

  const updateSlot = (dayIndex: number, slotIndex: number, field: keyof TimeSlot, value: string) => {
    const newSchedule = [...schedule];
    newSchedule[dayIndex].slots[slotIndex][field] = value;
    setSchedule(newSchedule);
  };

  const addSlot = (dayIndex: number) => {
    const newSchedule = [...schedule];
    if (newSchedule[dayIndex].slots.length < 2) {
      newSchedule[dayIndex].slots.push({ start: '17:15', end: '18:00' });
      setSchedule(newSchedule);
    }
  };

  const removeSlot = (dayIndex: number, slotIndex: number) => {
    const newSchedule = [...schedule];
    newSchedule[dayIndex].slots.splice(slotIndex, 1);
    setSchedule(newSchedule);
  };

  // Click outside listener for dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (copyDropdownContainerRef.current && !copyDropdownContainerRef.current.contains(event.target as Node)) {
        setActiveCopyDropdown(null);
      }
    };

    if (activeCopyDropdown !== null) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [activeCopyDropdown]);

  const toggleCopyDropdown = (index: number) => {
    if (activeCopyDropdown === index) {
      setActiveCopyDropdown(null);
    } else {
      setActiveCopyDropdown(index);
      // Pre-select all other days by default
      setTargetDays(schedule.map((_, i) => i).filter(i => i !== index));
    }
  };

  const toggleTargetDay = (index: number) => {
    if (targetDays.includes(index)) {
      setTargetDays(targetDays.filter(i => i !== index));
    } else {
      setTargetDays([...targetDays, index]);
    }
  };

  const handleCopy = () => {
    if (activeCopyDropdown === null) return;
    const sourceDay = schedule[activeCopyDropdown];

    const newSchedule = schedule.map((day, index) => {
      if (targetDays.includes(index)) {
        return {
          ...day,
          isOpen: sourceDay.isOpen,
          slots: sourceDay.slots.map(s => ({ ...s }))
        };
      }
      return day;
    });

    setSchedule(newSchedule);
    setActiveCopyDropdown(null);
    setTargetDays([]);
  };

  const bufferOptions = [
    { value: 'No buffer', label: 'No buffer' },
    { value: '5 minutes', label: '5 minutes' },
    { value: '10 minutes', label: '10 minutes' },
    { value: '15 minutes', label: '15 minutes' },
    { value: '30 minutes', label: '30 minutes' },
  ];

  const windowOptions = [
    { value: '1 month', label: '1 month' },
    { value: '2 months', label: '2 months' },
    { value: '3 months', label: '3 months' },
    { value: '6 months', label: '6 months' },
    { value: 'Unlimited', label: 'Unlimited' },
  ];

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      // Mock loading
      await new Promise(r => setTimeout(r, 600));
      // Using default schedule for mock
      setSchedule(makeDefaultSchedule());
      setBufferTime('No buffer');
      setBookingWindow('3 months');
      setIsLoading(false);
    };

    load();
  }, [tenantId]);

  const handleSave = async () => {
    if (!isAdmin) {
      setError('Only admins can update availability.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setSaved(false);

    try {
      // Mock save
      await new Promise(r => setTimeout(r, 1000));
      setSaved(true);
    } catch (e: any) {
      setError(e?.message || 'Failed to update availability');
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
    <div className="space-y-8 animate-fade-in max-w-4xl mx-auto relative pb-20">
      {error && (
        <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 text-sm font-medium">
          {error}
        </div>
      )}
      {saved && !error && (
        <div className="p-3 rounded-xl border border-green-500/30 bg-green-500/10 text-green-600 text-sm font-medium">
          Updated (Mock).
        </div>
      )}

      <div className="space-y-1">
        {schedule.map((day, dayIndex) => (
          <div key={day.name} className="flex flex-col md:flex-row gap-4 py-5 border-b border-border/50 last:border-0 group items-start">

            {/* Left: Toggle & Name */}
            <div className="w-40 flex items-center gap-4 pt-2 shrink-0">
              <button
                onClick={() => toggleDay(dayIndex)}
                className={`w-12 h-7 rounded-full relative transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 ${day.isOpen ? 'bg-green-500' : 'bg-muted'}`}
                aria-label={`Toggle ${day.name}`}
              >
                <div className={`absolute top-1 left-1 w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200 ${day.isOpen ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
              <span className={`font-medium transition-colors ${day.isOpen ? 'text-foreground' : 'text-muted-foreground'}`}>{day.name}</span>
            </div>

            {/* Right: Slots */}
            <div className="flex-1 space-y-3">
              {!day.isOpen ? (
                <div className="text-sm text-muted-foreground pt-2.5 italic">Unavailable</div>
              ) : (
                day.slots.map((slot, slotIndex) => (
                  <div key={slotIndex} className="flex items-center gap-4 flex-wrap animate-fade-in">
                    <div className="flex items-center gap-3">
                      <TimeSelect
                        value={slot.start}
                        onChange={(val) => updateSlot(dayIndex, slotIndex, 'start', val)}
                      />
                      <span className="text-muted-foreground font-medium text-sm">-</span>
                      <TimeSelect
                        value={slot.end}
                        onChange={(val) => updateSlot(dayIndex, slotIndex, 'end', val)}
                      />
                    </div>

                    {/* Actions */}
                    <div className={`flex items-center gap-1 relative ${activeCopyDropdown === dayIndex && slotIndex === 0 ? 'z-[100]' : 'z-10'}`}>
                      {slotIndex === 0 ? (
                        <>
                          {day.slots.length < 2 && (
                            <button
                              onClick={() => addSlot(dayIndex)}
                              className="p-2 hover:bg-muted rounded-xl text-muted-foreground hover:text-foreground transition-colors"
                              title="Add time slot"
                            >
                              <Plus size={18} />
                            </button>
                          )}

                          {/* Copy Button Dropdown */}
                          <div className={`relative ${activeCopyDropdown === dayIndex ? 'z-[100]' : ''}`} ref={activeCopyDropdown === dayIndex ? copyDropdownContainerRef : null}>
                            <button
                              onClick={() => toggleCopyDropdown(dayIndex)}
                              className={`p-2 rounded-xl transition-colors ${activeCopyDropdown === dayIndex ? 'bg-primary-50 text-primary-600 ring-2 ring-primary-500/10' : 'hover:bg-muted text-muted-foreground hover:text-foreground'}`}
                              title="Copy schedule to all days"
                            >
                              <Copy size={18} />
                            </button>

                            {activeCopyDropdown === dayIndex && (
                              <div className="absolute top-full right-0 mt-2 w-64 bg-card border border-border rounded-xl shadow-xl z-[100] overflow-hidden animate-fade-in">
                                <div className="p-3 border-b border-border bg-muted/30 flex items-center justify-between">
                                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Copy to</span>
                                  <div className="flex gap-2">
                                    <button
                                      onClick={() => setTargetDays(schedule.map((_, i) => i).filter(i => i !== dayIndex))}
                                      className="text-[10px] font-bold text-primary-600 hover:text-primary-500"
                                    >
                                      All
                                    </button>
                                    <button
                                      onClick={() => setTargetDays([])}
                                      className="text-[10px] font-bold text-muted-foreground hover:text-foreground"
                                    >
                                      None
                                    </button>
                                  </div>
                                </div>
                                <div className="p-2 max-h-48 overflow-y-auto no-scrollbar space-y-0.5">
                                  {schedule.map((d, i) => {
                                    if (i === dayIndex) return null;
                                    const isSelected = targetDays.includes(i);
                                    return (
                                      <button
                                        key={d.name}
                                        onClick={() => toggleTargetDay(i)}
                                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${isSelected
                                            ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300 font-medium'
                                            : 'text-foreground hover:bg-muted/50'
                                          }`}
                                      >
                                        <span>{d.name}</span>
                                        {isSelected && <Check size={14} className="text-primary-600" />}
                                      </button>
                                    );
                                  })}
                                </div>
                                <div className="p-2 border-t border-border bg-muted/30">
                                  <button
                                    onClick={handleCopy}
                                    className="w-full py-2 bg-primary-600 text-white rounded-lg text-xs font-bold shadow-md hover:bg-primary-500 transition-colors"
                                  >
                                    Apply
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <button
                          onClick={() => removeSlot(dayIndex, slotIndex)}
                          className="p-2 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-xl text-muted-foreground hover:text-red-500 transition-colors"
                          title="Remove slot"
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="h-px bg-border/50 my-8"></div>

      <div className="grid md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="p-1.5 bg-orange-500/10 rounded-md text-orange-600">
              <Store size={16} />
            </div>
            <h4 className="font-bold text-foreground">Buffer Time</h4>
          </div>
          <div className="p-4 bg-card border border-border rounded-xl space-y-3 shadow-sm">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Between Appointments</label>
              <Select
                value={bufferTime}
                onChange={(val) => setBufferTime(val)}
                options={bufferOptions}
                triggerClassName="py-2.5"
              />
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Automatically adds clean-up time after every booking so you don't fall behind.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="p-1.5 bg-blue-500/10 rounded-md text-blue-600">
              <Calendar size={16} />
            </div>
            <h4 className="font-bold text-foreground">Booking Window</h4>
          </div>
          <div className="p-4 bg-card border border-border rounded-xl space-y-3 shadow-sm">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">How far in advance</label>
              <Select
                value={bookingWindow}
                onChange={(val) => setBookingWindow(val)}
                options={windowOptions}
                triggerClassName="py-2.5"
              />
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Controls how far into the future clients can see availability on your public link.
            </p>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <button
          onClick={handleSave}
          disabled={!isAdmin || isSaving || !tenantId}
          className="px-6 py-3 bg-foreground text-background font-bold rounded-xl hover:opacity-90 transition-opacity shadow-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
          Update Schedule
        </button>
      </div>
    </div>
  );
};

export default AvailabilitySection;