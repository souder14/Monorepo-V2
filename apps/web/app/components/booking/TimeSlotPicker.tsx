import React from 'react';
import { ArrowRight } from 'lucide-react';

export interface BookingTimeSlot {
    label: string;
    startAt: string;
    endAt: string;
}

interface TimeSlotPickerProps {
    date: Date | null;
    slots: BookingTimeSlot[];
    selectedStartAt: string | null;
    isLoading?: boolean;
    error?: string | null;
    onSelectSlot: (slot: BookingTimeSlot) => void;
    onContinue?: () => void;
}

export function TimeSlotPicker({
    date,
    slots,
    selectedStartAt,
    isLoading = false,
    error = null,
    onSelectSlot,
    onContinue
}: TimeSlotPickerProps) {
    if (!date) return null;

    const formattedDate = date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
    });

    const selectedLabel = slots.find(s => s.startAt === selectedStartAt)?.label ?? null;

    const headerText = selectedLabel
        ? `${formattedDate} at ${selectedLabel}`
        : formattedDate;

    return (
        <div className="p-6 md:p-8 lg:w-[265px] lg:min-w-[265px] lg:border-l border-border flex flex-col shrink-0 lg:h-full h-auto lg:overflow-hidden overflow-visible animate-fade-in">
            <div className="flex items-center justify-between mb-6">
                <h3 className="font-medium text-foreground">{headerText}</h3>
                {/* 12h/24h toggle could go here */}
            </div>

            <div className="overflow-y-auto max-h-[220px] lg:max-h-none lg:flex-1 space-y-2 no-scrollbar px-4 -mx-4">
                {isLoading ? (
                    <div className="text-xs text-muted-foreground py-6 text-center">Loading times…</div>
                ) : error ? (
                    <div className="text-xs text-red-500 py-6 text-center">{error}</div>
                ) : slots.length === 0 ? (
                    <div className="text-xs text-muted-foreground py-6 text-center">No times available.</div>
                ) : slots.map((slot) => (
                    <button
                        key={slot.startAt}
                        onClick={() => onSelectSlot(slot)}
                        className={`
                            w-full flex items-center justify-center py-2 px-3 rounded-lg border transition-all relative
                            ${selectedStartAt === slot.startAt
                                ? 'bg-zinc-800 border-zinc-700 text-white'
                                : 'bg-transparent border-border text-foreground hover:border-primary hover:text-primary'}
                        `}
                    >
                        <span className="text-xs font-medium">{slot.label}</span>
                        {selectedStartAt === slot.startAt && (
                            <div className="h-1.5 w-1.5 rounded-full bg-green-500 absolute right-3" />
                        )}
                    </button>
                ))}
            </div>

            {/* Animated Continue Button */}
            <div
                className={`
                    mt-4 pt-4 border-t border-border transition-all duration-300 ease-out
                    ${selectedStartAt
                        ? 'opacity-100 translate-y-0'
                        : 'opacity-0 translate-y-4 pointer-events-none h-0 mt-0 pt-0 border-t-0 overflow-hidden'}
                `}
            >
                <button
                    onClick={onContinue}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-primary text-primary-foreground rounded-lg font-medium text-sm hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20"
                >
                    Continue
                    <ArrowRight className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
}
