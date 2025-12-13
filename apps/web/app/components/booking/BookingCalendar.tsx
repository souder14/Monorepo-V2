'use client';

import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface BookingCalendarProps {
    selectedDate: Date | null;
    onSelectDate: (date: Date) => void;
    onBack?: () => void;
    minNoticeHours?: number;
    isDateDisabled?: (date: Date) => boolean;
    className?: string;
    currentStep?: number;
    totalSteps?: number;
}

export function BookingCalendar({
    selectedDate,
    onSelectDate,
    onBack,
    minNoticeHours = 0,
    isDateDisabled,
    className = '',
    currentStep = 2,
    totalSteps = 3
}: BookingCalendarProps) {
    const [currentMonth, setCurrentMonth] = useState(new Date());

    // Sync calendar view if selectedDate changes (e.g. initial load)
    React.useEffect(() => {
        if (selectedDate) {
            setCurrentMonth(new Date(selectedDate));
        }
    }, [selectedDate]);

    const daysInMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1).getDay();

    const calendarDays = useMemo(() => {
        const days = [];
        const totalDays = daysInMonth(currentMonth);
        const startDay = startOfMonth(currentMonth);
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();

        // Previous month padding
        const prevMonthDays = new Date(year, month, 0).getDate();
        for (let i = startDay - 1; i >= 0; i--) {
            days.push({
                date: new Date(year, month - 1, prevMonthDays - i),
                isCurrentMonth: false,
            });
        }

        // Current month days
        for (let i = 1; i <= totalDays; i++) {
            days.push({
                date: new Date(year, month, i),
                isCurrentMonth: true,
            });
        }

        // Next month padding to fill 42 cells (6 rows)
        const remainingCells = 42 - days.length;
        for (let i = 1; i <= remainingCells; i++) {
            days.push({
                date: new Date(year, month + 1, i),
                isCurrentMonth: false,
            });
        }

        return days;
    }, [currentMonth]);

    // Memoize minBookableDate to avoid recalculating in the loop
    const minBookableDate = useMemo(() => {
        const date = new Date(Date.now() + minNoticeHours * 60 * 60 * 1000);
        date.setHours(0, 0, 0, 0);
        return date;
    }, [minNoticeHours]);

    const prevMonth = () => {
        setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
    };

    const nextMonth = () => {
        setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
    };

    const isSameDay = (d1: Date, d2: Date | null) => {
        if (!d2) return false;
        return d1.getDate() === d2.getDate() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getFullYear() === d2.getFullYear();
    };

    const isToday = (d: Date) => isSameDay(d, new Date());

    const monthName = currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' });

    return (
        <div className={`p-6 md:p-8 flex-col ${className} lg:w-[500px] lg:min-w-[500px]`}>
            {/* Steps & Back Header */}
            <div className="flex items-center justify-between mb-8">
                <button
                    onClick={onBack}
                    className="group flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                    <div className="p-1 rounded-md bg-muted/50 group-hover:bg-muted transition-colors">
                        <ChevronLeft className="w-4 h-4" />
                    </div>
                    <span>Back</span>
                </button>
                <div className="px-2.5 py-0.5 bg-muted text-muted-foreground text-[10px] font-medium rounded-full">
                    Step {currentStep} / {totalSteps}
                </div>
            </div>

            <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-medium text-foreground">{monthName}</h2>
                <div className="flex space-x-2">
                    <button
                        onClick={prevMonth}
                        className="p-2 hover:bg-muted rounded-full transition-colors text-foreground"
                    >
                        <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                        onClick={nextMonth}
                        className="p-2 hover:bg-muted rounded-full transition-colors text-foreground"
                    >
                        <ChevronRight className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-7 mb-2">
                {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(day => (
                    <div key={day} className="text-center text-xs font-semibold text-muted-foreground py-2">
                        {day}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 flex-1 auto-rows-fr gap-1">
                {calendarDays.map((item, index) => {
                    // Check if date is in the past (strictly before today)
                    // Note: We should ideally calculate 'today' once outside the loop, 
                    // providing it here for clarity in this snippet, but React handles this fine.
                    // For strict optimization: move `const today` to component body.

                    const isPast = item.date < minBookableDate;
                    const customDisabled = isDateDisabled ? isDateDisabled(item.date) : false;
                    const isDisabled = !item.isCurrentMonth || isPast || customDisabled;

                    return (
                        <button
                            key={index}
                            onClick={() => !isDisabled && onSelectDate(item.date)}
                            disabled={isDisabled}
                            className={`
                        relative flex items-center justify-center rounded-lg aspect-square text-sm font-medium transition-all
                        ${!item.isCurrentMonth ? 'invisible' : ''}
                        ${isDisabled && item.isCurrentMonth ? 'text-muted-foreground opacity-30 cursor-not-allowed' : ''}
                        ${!isDisabled && item.isCurrentMonth && !isSameDay(item.date, selectedDate) ? 'text-foreground bg-muted hover:bg-zinc-200 dark:hover:bg-zinc-700 cursor-pointer' : ''}
                        ${isSameDay(item.date, selectedDate) && !isDisabled ? 'bg-primary text-primary-foreground hover:bg-primary' : ''}
                        ${!isSameDay(item.date, selectedDate) && isToday(item.date) && !isDisabled ? 'after:content-[""] after:absolute after:bottom-2 after:bg-primary after:h-1 after:w-1 after:rounded-full' : ''}
                    `}

                        >
                            {item.date.getDate()}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
