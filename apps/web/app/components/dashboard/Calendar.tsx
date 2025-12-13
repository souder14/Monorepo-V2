'use client';

import React, { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  X,
  User,
  Calendar as CalendarIcon,
  Clock,
  DollarSign
} from 'lucide-react';
import { Appointment, AppointmentColor } from './bookings/types';
import { BookingDetailsModal } from './bookings/BookingDetailsModal';
import { BookingFormModal } from './bookings/BookingFormModal';
import { DeleteBookingDialog } from './bookings/DeleteBookingDialog';

type ViewType = 'day' | 'week' | 'month';

// --- Date Helper Functions ---
const getStartOfWeek = (date: Date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const isSameDate = (d1: Date, d2: Date) => {
  return d1.getDate() === d2.getDate() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getFullYear() === d2.getFullYear();
};

const formatTime = (hour: number) => {
  return hour > 12 ? `${hour - 12} PM` : hour === 12 ? '12 PM' : `${hour} AM`;
};

// Deterministic mock data generator
const pseudoRandom = (seed: number) => {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
};

// Generate initial mock data
const generateInitialAppointments = (): Appointment[] => {
  const apts: Appointment[] = [];
  const services = ["Haircut", "Balayage", "Color", "Trim", "Styling"];
  const staffs = ["Sarah", "Mike", "Jessica", "Arya"];
  const colors: ('blue' | 'purple' | 'green' | 'orange')[] = ['blue', 'purple', 'green', 'orange'];

  const baseDate = new Date();

  // Generate for +/- 60 days
  for (let d = -60; d <= 60; d++) {
    const date = new Date(baseDate);
    date.setDate(date.getDate() + d);

    // Hardcoded special appointments for "Today"
    if (isSameDate(date, new Date())) {
      apts.push(
        { id: 101, client: "Sam", service: "Haircut & Beard", start: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0), duration: 60, color: "blue", status: "confirmed", price: "60", staff: "Agolsh" },
        { id: 102, client: "John Doe", service: "Haircut", start: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 13, 0), duration: 45, color: "purple", status: "confirmed", price: "45", staff: "Arya" },
        { id: 103, client: "Eil King", service: "Haircut & Beard", start: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 14, 0), duration: 70, color: "green", status: "confirmed", price: "80", staff: "Agolsh" },
        { id: 105, client: "Arya", service: "Haircut (VIP)", start: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 16, 15), duration: 60, color: "blue", status: "confirmed", price: "65", staff: "Agolsh" }
      );
      continue;
    }

    const seed = date.getFullYear() * 10000 + date.getMonth() * 100 + date.getDate();
    const count = Math.floor(pseudoRandom(seed) * 3); // 0 to 2 appointments per day

    for (let i = 0; i < count; i++) {
      const hour = 9 + Math.floor(pseudoRandom(seed + i) * 8); // 9am to 5pm
      const duration = 30 + Math.floor(pseudoRandom(seed + i * 2) * 3) * 15; // 30, 45, 60, 75
      apts.push({
        id: seed + i,
        client: `Client ${Math.floor(pseudoRandom(seed + i) * 100)}`,
        service: services[Math.floor(pseudoRandom(seed + i) * services.length)],
        start: new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, 0),
        duration: duration,
        color: colors[Math.floor(pseudoRandom(seed + i) * colors.length)],
        status: 'confirmed',
        price: `${40 + Math.floor(pseudoRandom(seed + i) * 100)}`,
        staff: staffs[Math.floor(pseudoRandom(seed + i) * staffs.length)]
      });
    }
  }
  return apts;
};

const Calendar: React.FC = () => {
  const [view, setView] = useState<ViewType>('week');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerDate, setPickerDate] = useState(new Date());

  // --- Data State ---
  const [appointments, setAppointments] = useState<Appointment[]>(() => generateInitialAppointments());

  // --- Modal State ---
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [createNewOpen, setCreateNewOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const mobileScrollRef = useRef<HTMLDivElement>(null);
  const monthListRef = useRef<HTMLDivElement>(null);

  // --- Month View Virtualization State ---
  const [loadedMonths, setLoadedMonths] = useState<Date[]>([]);
  const isPrependingRef = useRef(false);
  const previousScrollHeightRef = useRef(0);

  // --- Configuration ---
  const startHour = 8;
  const endHour = 20;
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => i + startHour);
  const cellHeight = 100; // pixels per hour

  // Scroll to 8am on mount for time views
  useEffect(() => {
    if (view !== 'month') {
      if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 100;
      if (mobileScrollRef.current) mobileScrollRef.current.scrollTop = 100;
    }
  }, [view]);

  // Sync picker date when opening
  useEffect(() => {
    if (showDatePicker) {
      setPickerDate(new Date(currentDate));
    }
  }, [showDatePicker]);

  // Initialize Loaded Months when switching to Month View
  useEffect(() => {
    if (view === 'month') {
      const center = new Date(currentDate);
      const initialMonths = [];
      // Load -2 to +2 months initially
      for (let i = -2; i <= 2; i++) {
        initialMonths.push(new Date(center.getFullYear(), center.getMonth() + i, 1));
      }
      setLoadedMonths(initialMonths);
    }
  }, [view]);

  // Scroll current month into view on initial load of month view
  useEffect(() => {
    if (view === 'month' && loadedMonths.length > 0 && monthListRef.current && !isPrependingRef.current) {
      const monthId = `month-${currentDate.getFullYear()}-${currentDate.getMonth()}`;
      const el = document.getElementById(monthId);
      if (el) {
        el.scrollIntoView({ block: 'start' });
      }
    }
  }, [view, loadedMonths.length === 5]);

  // Handle Scroll Position Restoration when Prepending
  useLayoutEffect(() => {
    if (isPrependingRef.current && monthListRef.current) {
      const newScrollHeight = monthListRef.current.scrollHeight;
      const diff = newScrollHeight - previousScrollHeightRef.current;
      monthListRef.current.scrollTop += diff;
      isPrependingRef.current = false;
    }
  }, [loadedMonths]);

  // Generate Days for Day/Week View
  const days = useMemo(() => {
    if (view === 'day') {
      return [currentDate];
    }
    if (view === 'week') {
      const start = getStartOfWeek(currentDate);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    return [];
  }, [view, currentDate]);

  // Mobile Date Strip Generator
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();

  const mobileDateStrip = useMemo(() => {
    const dates = [];
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    for (let i = 1; i <= daysInMonth; i++) {
      dates.push(new Date(currentYear, currentMonth, i));
    }
    return dates;
  }, [currentYear, currentMonth]);

  // Auto-scroll selected date into start view (first in view)
  useEffect(() => {
    if (view === 'day') {
      const dateId = `mobile-date-${currentDate.getDate()}-${currentDate.getMonth()}`;
      const el = document.getElementById(dateId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
      }
    }
  }, [currentDate, view]);

  const staff = [
    { id: 1, name: 'All Staff', image: null },
    { id: 2, name: 'Sarah', image: 'https://picsum.photos/100/100?random=20' },
    { id: 3, name: 'Mike', image: 'https://picsum.photos/100/100?random=21' },
    { id: 4, name: 'Jessica', image: 'https://picsum.photos/100/100?random=22' },
  ];

  const staffOptions = staff.filter(s => s.id !== 1).map(s => ({ value: s.name, label: s.name }));
  const durationOptions = [15, 30, 45, 60, 75, 90, 120].map(m => ({ value: m, label: `${m} mins` }));

  // Helper to get appointments for a date from state
  const getAppointmentsForDate = (date: Date): Appointment[] => {
    return appointments.filter(apt => isSameDate(apt.start, date));
  };

  const currentViewAppointments = useMemo(() => {
    if (view === 'month') return [];
    return days.flatMap(day => getAppointmentsForDate(day));
  }, [view, days, appointments]);


  // --- Event Handling ---

  // --- Event Handling ---

  const handleEventClick = (e: React.MouseEvent, apt: Appointment) => {
    e.stopPropagation();
    setSelectedAppointment(apt);
    setIsDetailsOpen(true);
  };

  const handleCreateNew = () => {
    setSelectedAppointment(null);
    setCreateNewOpen(true);
  }

  const handleCreateSubmit = (data: Partial<Appointment>) => {
    const newId = Math.max(...appointments.map(a => a.id)) + 1;
    const newApt = { ...data, id: newId } as Appointment;
    setAppointments(prev => [...prev, newApt]);
    setCreateNewOpen(false);
  };

  const handleEdit = (apt: Appointment) => {
    setSelectedAppointment(apt);
    setIsDetailsOpen(false);
    setIsEditOpen(true);
  };

  const handleUpdate = (data: Partial<Appointment>) => {
    if (!selectedAppointment) return;
    setAppointments(prev => prev.map(a =>
      a.id === selectedAppointment.id ? { ...a, ...data } as Appointment : a
    ));
    setIsEditOpen(false);
    setSelectedAppointment(null);
  };

  const handleDeleteClick = (apt: Appointment) => {
    setSelectedAppointment(apt);
    setIsDetailsOpen(false);
    setIsDeleteOpen(true);
  };

  const handleConfirmDelete = () => {
    if (selectedAppointment) {
      setAppointments(prev => prev.filter(a => a.id !== selectedAppointment.id));
      setIsDeleteOpen(false);
      setSelectedAppointment(null);
    }
  };


  // --- Navigation Logic ---
  const handlePrevious = () => {
    const newDate = new Date(currentDate);
    if (view === 'day') newDate.setDate(newDate.getDate() - 1);
    if (view === 'week') newDate.setDate(newDate.getDate() - 7);
    if (view === 'month') newDate.setMonth(newDate.getMonth() - 1);
    setCurrentDate(newDate);
  };

  const handleNext = () => {
    const newDate = new Date(currentDate);
    if (view === 'day') newDate.setDate(newDate.getDate() + 1);
    if (view === 'week') newDate.setDate(newDate.getDate() + 7);
    if (view === 'month') newDate.setMonth(newDate.getMonth() + 1);
    setCurrentDate(newDate);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
    if (view === 'month') {
      const center = new Date();
      const initialMonths = [];
      for (let i = -2; i <= 2; i++) {
        initialMonths.push(new Date(center.getFullYear(), center.getMonth() + i, 1));
      }
      setLoadedMonths(initialMonths);
    }
  };

  // --- Picker Logic ---
  const handlePickerPrevYear = () => {
    const d = new Date(pickerDate);
    d.setFullYear(d.getFullYear() - 1);
    setPickerDate(d);
  };

  const handlePickerNextYear = () => {
    const d = new Date(pickerDate);
    d.setFullYear(d.getFullYear() + 1);
    setPickerDate(d);
  };

  const handlePickerSelectMonth = (monthIndex: number) => {
    const d = new Date(pickerDate);
    d.setMonth(monthIndex);
    setCurrentDate(d);

    if (view === 'month') {
      const initialMonths = [];
      for (let i = -2; i <= 2; i++) {
        initialMonths.push(new Date(d.getFullYear(), d.getMonth() + i, 1));
      }
      setLoadedMonths(initialMonths);
    }
    setShowDatePicker(false);
  };

  // --- Styles ---
  const getEventStyle = (start: Date, duration: number) => {
    const hoursFromStart = start.getHours() - startHour + (start.getMinutes() / 60);
    const top = hoursFromStart * cellHeight;
    const height = (duration / 60) * cellHeight;
    return { top: `${top}px`, height: `${height}px` };
  };

  const getColorClasses = (color: string) => {
    const colors = {
      blue: 'bg-blue-500/20 border-blue-500/50 text-blue-600 dark:text-blue-300 hover:bg-blue-500/30',
      purple: 'bg-purple-500/20 border-purple-500/50 text-purple-600 dark:text-purple-300 hover:bg-purple-500/30',
      green: 'bg-green-500/20 border-green-500/50 text-green-600 dark:text-green-300 hover:bg-green-500/30',
      orange: 'bg-orange-500/20 border-orange-500/50 text-orange-600 dark:text-orange-300 hover:bg-orange-500/30',
    };
    return colors[color as keyof typeof colors] || colors.blue;
  };

  const getBorderColor = (color: string) => {
    const colors = {
      blue: 'border-blue-500',
      purple: 'border-purple-500',
      green: 'border-green-500',
      orange: 'border-orange-500',
    };
    return colors[color as keyof typeof colors] || colors.blue;
  };

  const getMonthTitle = () => {
    return currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  };

  // --- Month Infinite Scroll Handler ---
  const handleMonthListScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    const threshold = 200;

    if (scrollTop < threshold && !isPrependingRef.current && loadedMonths.length > 0) {
      isPrependingRef.current = true;
      previousScrollHeightRef.current = scrollHeight;

      const first = loadedMonths[0];
      const newMonths: Date[] = [];
      for (let i = 1; i <= 2; i++) {
        newMonths.unshift(new Date(first.getFullYear(), first.getMonth() - i, 1));
      }
      setLoadedMonths(prev => [...newMonths, ...prev]);
    }

    if (scrollHeight - scrollTop - clientHeight < threshold && loadedMonths.length > 0) {
      const last = loadedMonths[loadedMonths.length - 1];
      const newMonths: Date[] = [];
      for (let i = 1; i <= 2; i++) {
        newMonths.push(new Date(last.getFullYear(), last.getMonth() + i, 1));
      }
      setLoadedMonths(prev => [...prev, ...newMonths]);
    }

    if (monthListRef.current) {
      const containerRect = monthListRef.current.getBoundingClientRect();
      const centerY = containerRect.top + containerRect.height / 2;

      const monthElements = monthListRef.current.querySelectorAll('[data-month-date]');
      for (const el of monthElements) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= centerY && rect.bottom >= centerY) {
          const dateStr = el.getAttribute('data-month-date');
          if (dateStr) {
            const newDate = new Date(dateStr);
            if (!isSameDate(newDate, currentDate) && newDate.getMonth() !== currentDate.getMonth()) {
              setCurrentDate(newDate);
            }
          }
          break;
        }
      }
    }
  };


  // --- Render Functions ---
  const renderMobileDayView = () => {
    const dayAppointments = getAppointmentsForDate(currentDate);
    const totalHeight = hours.length * cellHeight;

    return (
      <div ref={mobileScrollRef} className="flex bg-transparent h-full overflow-y-auto relative no-scrollbar md:hidden">
        {/* Time Labels Column */}
        <div
          className="w-14 flex-shrink-0 border-r border-border relative bg-card/80 z-10 backdrop-blur-sm transition-colors duration-300"
          style={{ height: `${totalHeight + 96}px` }}
        >
          {hours.map((hour, i) => (
            <div
              key={hour}
              className="absolute w-full text-right pr-3 text-xs font-medium text-muted-foreground flex items-center justify-center justify-items-end"
              style={{ top: `${i * cellHeight}px`, height: '20px', transform: 'translateY(-50%)' }}
            >
              {formatTime(hour).replace(' ', '')}
            </div>
          ))}
        </div>

        {/* Events Area */}
        <div className="flex-1 relative bg-card/30 transition-colors duration-300" style={{ height: `${totalHeight + 96}px` }}>
          {hours.map((hour, i) => (
            <div
              key={hour}
              className="absolute left-0 right-0"
              style={{ top: `${i * cellHeight}px` }}
            >
              <div className="absolute -left-[3px] top-[-3px] w-1.5 h-1.5 rounded-full bg-border"></div>
              <div className="w-full border-b border-border/50"></div>
            </div>
          ))}

          {isSameDate(currentDate, new Date()) && (() => {
            const now = new Date();
            const currentHour = now.getHours();
            if (currentHour >= startHour && currentHour <= endHour) {
              const minutes = now.getMinutes();
              const top = ((currentHour - startHour) * cellHeight) + ((minutes / 60) * cellHeight);
              return (
                <div className="absolute left-0 right-0 z-20 flex items-center pointer-events-none" style={{ top: `${top}px` }}>
                  <div className="w-3 h-3 rounded-full bg-primary-500 -ml-1.5 border-2 border-background shadow-lg shadow-primary-500/50"></div>
                  <div className="h-0.5 bg-primary-500 flex-1 shadow-[0_0_10px_rgba(14,165,233,0.5)]"></div>
                </div>
              )
            }
            return null;
          })()}

          {dayAppointments.map(apt => {
            const style = getEventStyle(apt.start, apt.duration);
            const endTime = new Date(apt.start.getTime() + apt.duration * 60000);

            return (
              <div
                key={apt.id}
                onClick={(e) => handleEventClick(e, apt)}
                className={`absolute left-2 right-4 p-3 rounded-xl border-l-4 shadow-lg backdrop-blur-md cursor-pointer transition-transform active:scale-[0.98] ${getBorderColor(apt.color)} ${getColorClasses(apt.color)}`}
                style={{
                  ...style,
                  height: `max(${style.height}, 60px)`
                }}
              >
                <div className="flex flex-col h-full justify-center">
                  <div className="font-bold text-sm text-foreground">{apt.client}</div>
                  <div className="text-xs text-foreground/70 font-medium mb-1">{apt.service}</div>
                  <div className="text-[10px] text-foreground/50 flex items-center gap-1 font-mono">
                    {apt.start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} - {endTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderTimeGridView = () => (
    <div className="flex flex-col h-full bg-transparent overflow-hidden relative">
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto overflow-x-auto no-scrollbar relative snap-x snap-mandatory">
        <div className={`flex ${view === 'week' ? 'min-w-[180%] md:min-w-full' : 'w-full'}`}>
          <div className="sticky left-0 z-40 w-14 md:w-20 shrink-0 bg-card/90 backdrop-blur-md border-r border-border transition-colors duration-300">
            <div className="h-16 border-b border-border bg-transparent sticky top-0 z-50"></div>

            {hours.map((hour) => (
              <div key={hour} className="relative border-b border-transparent" style={{ height: `${cellHeight}px` }}>
                <span className="absolute -top-3 right-2 md:right-3 text-muted-foreground font-bold text-[10px] md:text-xs z-10 font-sans tracking-wide">
                  {formatTime(hour)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex-1 min-w-0 relative bg-background/50 transition-colors duration-300">
            <div className={`sticky top-0 z-30 bg-card/90 backdrop-blur-xl border-b border-border flex h-16 transition-colors duration-300 ${view === 'day' ? 'hidden md:flex' : 'flex'}`}>
              <div className={`w-full grid ${view === 'day' ? 'grid-cols-1' : 'grid-cols-7'} divide-x divide-border`}>
                {days.map((day, i) => {
                  const isToday = isSameDate(day, new Date());
                  return (
                    <div key={i} className={`flex flex-col items-center justify-center snap-start ${isToday ? 'bg-primary-500/5' : ''}`}>
                      <div className={`text-xs font-bold uppercase tracking-widest mb-1 ${isToday ? 'text-primary-600 dark:text-primary-400' : 'text-zinc-500'}`}>
                        {day.toLocaleDateString('en-US', { weekday: 'short' })}
                      </div>
                      <div className={`w-8 h-8 flex items-center justify-center rounded-full text-sm font-bold ${isToday ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/20' : 'text-foreground'
                        }`}>
                        {day.getDate()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={`relative grid divide-x divide-border ${view === 'day' ? 'grid-cols-1' : 'grid-cols-7'}`}>
              <div className="absolute inset-0 grid grid-rows-[repeat(13,1fr)] pointer-events-none z-0">
                {hours.map((_, i) => (
                  <div key={i} className="border-b border-border/50 w-full" style={{ height: `${cellHeight}px` }}></div>
                ))}
              </div>

              {isSameDate(currentDate, new Date()) && view === 'day' && (() => {
                const now = new Date();
                const currentHour = now.getHours();
                if (currentHour >= startHour && currentHour <= endHour) {
                  const minutes = now.getMinutes();
                  const top = ((currentHour - startHour) * cellHeight) + ((minutes / 60) * cellHeight);
                  return (
                    <div className="absolute left-0 right-0 z-20 flex items-center pointer-events-none" style={{ top: `${top}px` }}>
                      <div className="w-2.5 h-2.5 rounded-full bg-primary-500 -ml-1.5 border-2 border-background shadow-lg shadow-primary-500/50"></div>
                      <div className="h-0.5 bg-primary-500 flex-1 shadow-[0_0_10px_rgba(14,165,233,0.5)]"></div>
                    </div>
                  )
                }
              })()}

              {days.map((day, i) => {
                const dayAppointments = getAppointmentsForDate(day);
                const isToday = isSameDate(day, new Date());

                return (
                  <div key={i} className="relative h-full snap-start border-r border-border last:border-0" style={{ minHeight: `${hours.length * cellHeight}px` }}>

                    {isToday && view !== 'day' && (() => {
                      const now = new Date();
                      const currentHour = now.getHours();
                      if (currentHour >= startHour && currentHour <= endHour) {
                        const minutes = now.getMinutes();
                        const top = ((currentHour - startHour) * cellHeight) + ((minutes / 60) * cellHeight);
                        return (
                          <div className="absolute left-0 right-0 z-20 flex items-center pointer-events-none" style={{ top: `${top}px` }}>
                            <div className="w-2 h-2 rounded-full bg-primary-500 -ml-1 border border-background shadow-lg"></div>
                            <div className="h-px bg-primary-500 flex-1 opacity-70"></div>
                          </div>
                        )
                      }
                    })()}

                    {dayAppointments.map(apt => (
                      <div
                        key={apt.id}
                        onClick={(e) => handleEventClick(e, apt)}
                        className={`absolute left-1 right-1 p-2 rounded-lg border-l-[3px] cursor-pointer shadow-lg backdrop-blur-sm transition-all hover:scale-[1.02] hover:z-20 overflow-hidden group ${getColorClasses(apt.color)}`}
                        style={getEventStyle(apt.start, apt.duration)}
                      >
                        <div className="flex flex-col h-full">
                          <div className="font-bold truncate text-[10px] md:text-xs leading-tight text-foreground group-hover:text-foreground">{apt.client}</div>
                          <div className="opacity-80 truncate text-[10px] md:text-xs mt-0.5 font-medium group-hover:opacity-100">{apt.service}</div>

                          {/* Duration Indicator for longer events */}
                          {(apt.duration >= 45) && (
                            <div className="mt-auto pt-1 flex items-center gap-1 opacity-60 group-hover:opacity-100">
                              <Clock size={10} />
                              <span className="font-mono text-[10px] leading-none">
                                {Math.floor(apt.duration / 60) > 0 ? `${Math.floor(apt.duration / 60)}h ` : ''}
                                {apt.duration % 60 > 0 ? `${apt.duration % 60}m` : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderScrollableMonthView = () => {
    return (
      <div className="flex flex-col h-full bg-transparent overflow-hidden relative">
        <div className="grid grid-cols-7 border-b border-border bg-card/80 backdrop-blur-xl sticky top-0 z-50 shadow-sm transition-colors duration-300">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
            <div key={d} className="py-4 text-center text-xs font-bold text-muted-foreground uppercase tracking-widest">
              {d}
            </div>
          ))}
        </div>

        <div
          ref={monthListRef}
          onScroll={handleMonthListScroll}
          className="flex-1 overflow-y-auto relative no-scrollbar"
        >
          {loadedMonths.map((monthDate) => {
            const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
            const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);

            const startDate = getStartOfWeek(monthStart);
            const endDate = getStartOfWeek(monthEnd);
            endDate.setDate(endDate.getDate() + 6);

            const gridDays = [];
            let d = new Date(startDate);
            while (d <= endDate) {
              gridDays.push(new Date(d));
              d.setDate(d.getDate() + 1);
            }

            const monthId = `month-${monthStart.getFullYear()}-${monthStart.getMonth()}`;

            return (
              <div key={monthId} id={monthId} data-month-date={monthStart.toISOString()} className="pb-24 md:pb-0">
                <div className="hidden md:flex sticky top-0 z-40 bg-card/90 backdrop-blur-xl border-b border-border px-6 py-3 font-bold text-lg text-foreground items-center gap-3 transition-colors duration-300">
                  <span className="text-red-500 uppercase">{monthStart.toLocaleString('default', { month: 'short' })}</span>
                  {monthStart.getMonth() === new Date().getMonth() && monthStart.getFullYear() === new Date().getFullYear() && (
                    <span className="text-[10px] bg-primary-600 text-white px-2 py-0.5 rounded-full font-bold shadow-lg shadow-primary-500/20">Current</span>
                  )}
                </div>

                <div className="grid grid-cols-7">
                  {gridDays.map((date, i) => {
                    const isCurrentMonth = date.getMonth() === monthStart.getMonth();
                    const isToday = isSameDate(date, new Date());
                    const dayAppointments = getAppointmentsForDate(date);
                    const isFirstDay = date.getDate() === 1;
                    const isCurrentMonthActual = date.getMonth() === new Date().getMonth() && date.getFullYear() === new Date().getFullYear();

                    if (!isCurrentMonth) {
                      return <div key={i} className="min-h-[100px] md:min-h-[140px] border-b border-transparent md:border-b md:border-border md:border-r bg-muted/20 transition-colors duration-300"></div>;
                    }

                    return (
                      <div
                        key={i}
                        onClick={() => { setCurrentDate(date); setView('day'); }}
                        className={`p-2 md:p-3 min-h-[100px] md:min-h-[140px] flex flex-col transition-colors duration-300 hover:bg-muted/50 cursor-pointer border-b border-border md:border-r border-border bg-transparent group`}
                      >
                        <div className="flex flex-col items-center justify-start md:justify-end md:items-end mb-2 w-full relative">
                          {isFirstDay && isCurrentMonth && (
                            <span className={`md:hidden absolute -top-8 left-1/2 -translate-x-1/2 text-lg font-bold ${isCurrentMonthActual ? 'text-primary-600 dark:text-primary-400' : 'text-foreground'
                              }`}>
                              {date.toLocaleString('default', { month: 'short' })}
                            </span>
                          )}

                          <div className={`w-8 h-8 flex items-center justify-center rounded-full text-sm font-bold transition-all ${isToday
                            ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/30 scale-110'
                            : 'text-muted-foreground group-hover:text-foreground group-hover:bg-muted'
                            }`}>
                            {date.getDate()}
                          </div>
                        </div>

                        <div className="w-full">
                          {/* Mobile: Dots */}
                          <div className="md:hidden flex justify-center gap-1 mt-1 flex-wrap px-1">
                            {dayAppointments.slice(0, 5).map((apt, idx) => (
                              <div
                                key={idx}
                                className={`w-1.5 h-1.5 rounded-full ${apt.color === 'purple' ? 'bg-purple-500' :
                                  apt.color === 'blue' ? 'bg-blue-500' :
                                    apt.color === 'green' ? 'bg-green-500' :
                                      'bg-orange-500'
                                  }`}
                              />
                            ))}
                          </div>

                          {/* Desktop: Pills */}
                          <div className="hidden md:flex flex-col gap-1.5 overflow-hidden">
                            {dayAppointments.slice(0, 3).map(apt => (
                              <div
                                key={apt.id}
                                onClick={(e) => handleEventClick(e, apt)}
                                className={`px-2 py-1 rounded-md text-[10px] font-bold truncate border-l-[3px] hover:brightness-125 transition-all shadow-sm ${getColorClasses(apt.color)}`}
                              >
                                <span className="hidden lg:inline opacity-70 mr-1">{apt.start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                                {apt.client}
                              </div>
                            ))}
                            {dayAppointments.length > 3 && (
                              <div className="text-[10px] font-bold text-muted-foreground pl-1">
                                +{dayAppointments.length - 3} more
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full animate-fade-in md:px-8 md:py-6 relative">

      {/* --- Modals --- */}
      <BookingDetailsModal
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        appointment={selectedAppointment}
        onEdit={handleEdit}
        onDelete={handleDeleteClick}
      />

      <BookingFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSubmit={handleUpdate}
        initialData={selectedAppointment}
      />

      <BookingFormModal
        isOpen={createNewOpen}
        onClose={() => setCreateNewOpen(false)}
        onSubmit={handleCreateSubmit}
        initialData={null}
      />

      <DeleteBookingDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        clientName={selectedAppointment?.client || 'Client'}
      />


      {/* Date Picker Overlay */}
      {showDatePicker && (
        <div
          className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-start justify-center pt-24 md:pt-32 px-4 animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDatePicker(false);
          }}
        >
          <div className="bg-card border border-border shadow-2xl rounded-3xl w-full max-w-sm overflow-hidden animate-slide-up transition-colors duration-300">
            <div className="p-4 border-b border-border flex justify-between items-center bg-muted/10">
              <h3 className="font-bold text-foreground">Select Month</h3>
              <button onClick={() => setShowDatePicker(false)} className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground">
                <X size={20} />
              </button>
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between mb-8">
                <button onClick={handlePickerPrevYear} className="p-2 rounded-xl hover:bg-muted text-foreground transition-colors border border-transparent hover:border-border">
                  <ChevronLeft size={20} />
                </button>
                <span className="text-2xl font-bold text-foreground tracking-tight">{pickerDate.getFullYear()}</span>
                <button onClick={handlePickerNextYear} className="p-2 rounded-xl hover:bg-muted text-foreground transition-colors border border-transparent hover:border-border">
                  <ChevronRight size={20} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {Array.from({ length: 12 }, (_, i) => new Date(0, i).toLocaleString('default', { month: 'short' })).map((m, i) => (
                  <button
                    key={m}
                    onClick={() => handlePickerSelectMonth(i)}
                    className={`py-3 rounded-xl font-bold transition-all text-sm ${pickerDate.getFullYear() === currentDate.getFullYear() && i === currentDate.getMonth()
                      ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/20'
                      : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground hover:scale-105'
                      }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- Desktop Header --- */}
      <div className="hidden md:flex justify-between items-center mb-6">
        <div className="flex items-center gap-4">
          <h2 className="text-3xl font-bold text-foreground tracking-tight">{getMonthTitle()}</h2>
          <div className="flex items-center gap-1 bg-card border border-border rounded-xl p-1 shadow-sm transition-colors duration-300">
            <button onClick={handlePrevious} className="p-2 hover:bg-muted rounded-lg text-foreground transition-colors"><ChevronLeft size={18} /></button>
            <button onClick={handleToday} className="px-4 py-1.5 text-sm font-bold hover:bg-muted rounded-lg text-foreground transition-colors">Today</button>
            <button onClick={handleNext} className="p-2 hover:bg-muted rounded-lg text-foreground transition-colors"><ChevronRight size={18} /></button>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center -space-x-3">
            {staff.slice(1).map(s => (
              <div key={s.id} className="w-9 h-9 rounded-full border-2 border-background overflow-hidden relative shadow-lg" title={s.name}>
                <img src={s.image || ''} alt={s.name} className="w-full h-full object-cover" />
              </div>
            ))}
            <button className="w-9 h-9 rounded-full bg-muted border-2 border-background flex items-center justify-center text-xs font-bold text-foreground hover:bg-muted/80 transition-colors">
              +2
            </button>
          </div>
          <div className="h-8 w-px bg-border"></div>
          <div className="flex bg-card p-1 rounded-xl border border-border transition-colors duration-300">
            <button onClick={() => setView('day')} className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${view === 'day' ? 'bg-muted text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>Day</button>
            <button onClick={() => setView('week')} className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${view === 'week' ? 'bg-muted text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>Week</button>
            <button onClick={() => setView('month')} className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${view === 'month' ? 'bg-muted text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>Month</button>
          </div>
          <button onClick={handleCreateNew} className="bg-primary-600 hover:bg-primary-500 text-white px-5 py-3 rounded-xl font-bold text-sm shadow-lg shadow-primary-500/20 flex items-center gap-2 transition-all active:scale-95 hover:scale-105">
            <Plus size={18} />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* --- Mobile View Header --- */}
      <div className="md:hidden border-b border-border bg-card/80 backdrop-blur-xl sticky top-0 z-30 transition-colors duration-300">
        <div className="flex items-center justify-between px-4 py-4">
          <button onClick={() => setShowDatePicker(true)} className="flex items-center gap-2 text-xl font-bold text-foreground">
            {getMonthTitle()}
            <ChevronDown size={20} className="text-muted-foreground" />
          </button>
          <div className="flex gap-2">
            <button onClick={handleToday} className="w-10 h-10 flex items-center justify-center rounded-full bg-muted/50 border border-border text-foreground font-bold text-xs hover:bg-muted">TD</button>
            <button
              onClick={() => setView(view === 'day' ? 'month' : 'day')}
              className={`w-10 h-10 flex items-center justify-center rounded-full transition-colors ${view === 'month' ? 'bg-primary-600 text-white shadow-lg' : 'bg-muted/50 border border-border text-muted-foreground'}`}
            >
              <CalendarIcon size={18} />
            </button>
          </div>
        </div>

        {/* Mobile Date Strip: Full Scrollable Month (Only in Day View) */}
        {view === 'day' && (
          <div className="overflow-x-auto flex snap-x snap-mandatory scroll-smooth no-scrollbar px-4 pb-3 gap-2">
            {mobileDateStrip.map((date) => {
              const isSelected = isSameDate(date, currentDate);
              const isToday = isSameDate(date, new Date());
              return (
                <button
                  id={`mobile-date-${date.getDate()}-${date.getMonth()}`}
                  key={date.toISOString()}
                  onClick={() => setCurrentDate(date)}
                  className={`flex-shrink-0 snap-start flex flex-col items-center justify-center w-[14%] min-w-[56px] h-16 rounded-2xl transition-all border ${isSelected
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/20 border-primary-500'
                    : 'bg-muted/50 text-muted-foreground hover:bg-muted border-transparent'
                    }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">{date.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                  <span className={`text-xl font-bold ${isSelected ? 'text-white' : 'text-foreground'}`}>{date.getDate()}</span>
                  {isToday && !isSelected && <div className="w-1.5 h-1.5 bg-primary-500 rounded-full mt-1" />}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* --- Main Calendar View Area --- */}
      <div className="flex-1 overflow-hidden bg-card/50 md:rounded-3xl md:border md:border-border md:shadow-2xl relative backdrop-blur-sm transition-colors duration-300">
        {view === 'month' ? renderScrollableMonthView() : (
          <>
            {/* Mobile Day View Render */}
            <div className="md:hidden h-full">
              {renderMobileDayView()}
            </div>

            {/* Desktop Grid Render */}
            <div className="hidden md:block h-full">
              {renderTimeGridView()}
            </div>
          </>
        )}
      </div>

      {/* Mobile Floating Action Button */}
      <button className="md:hidden absolute bottom-24 right-6 w-14 h-14 bg-primary-600 rounded-full shadow-2xl shadow-primary-500/40 flex items-center justify-center text-white z-50 transition-transform active:scale-95 border-2 border-white/10">
        <Plus size={28} />
      </button>
    </div>
  );
};

export default Calendar;
