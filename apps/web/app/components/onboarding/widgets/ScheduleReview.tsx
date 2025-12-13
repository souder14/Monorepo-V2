import React, { useState } from 'react';
import { Check, Clock, CalendarDays } from 'lucide-react';
import { DaySchedule } from '@/lib/genai';

interface ScheduleReviewProps {
    initialSchedule: DaySchedule[];
    onConfirm: (schedule: DaySchedule[]) => void;
}

export const ScheduleReview: React.FC<ScheduleReviewProps> = ({ initialSchedule, onConfirm }) => {
    const [schedule, setSchedule] = useState<DaySchedule[]>(initialSchedule);

    const handleToggle = (index: number) => {
        const newSchedule = [...schedule];
        newSchedule[index].isOpen = !newSchedule[index].isOpen;
        setSchedule(newSchedule);
    };

    const handleChange = (index: number, field: 'openTime' | 'closeTime', value: string) => {
        const newSchedule = [...schedule];
        newSchedule[index] = { ...newSchedule[index], [field]: value };
        setSchedule(newSchedule);
    };

    return (
        <div className="w-full bg-card border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col animate-scale-in origin-bottom-left">
            <div className="p-4 border-b border-border bg-muted/20 flex items-center gap-3">
                <div className="p-2 bg-primary-100 dark:bg-primary-900/30 text-primary-600 rounded-xl">
                    <CalendarDays size={20} />
                </div>
                <div>
                    <h4 className="font-bold text-sm text-foreground">Review Schedule</h4>
                    <p className="text-xs text-muted-foreground">Tap to edit hours</p>
                </div>
            </div>

            <div className="p-2 space-y-1">
                {schedule.map((day, i) => (
                    <div key={day.day} className={`flex items-center justify-between p-2 rounded-lg transition-colors ${day.isOpen ? 'bg-background' : 'opacity-60 bg-muted/10'}`}>
                        <div className="flex items-center gap-3 min-w-[100px]">
                            <button
                                onClick={() => handleToggle(i)}
                                className={`w-10 h-6 rounded-full relative transition-colors ${day.isOpen ? 'bg-primary-600' : 'bg-muted-foreground/30'}`}
                            >
                                <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${day.isOpen ? 'translate-x-4' : 'translate-x-0'}`} />
                            </button>
                            <span className="text-sm font-medium">{day.day.slice(0, 3)}</span>
                        </div>

                        {day.isOpen ? (
                            <div className="flex items-center gap-2">
                                <input
                                    type="time"
                                    value={day.openTime}
                                    onChange={(e) => handleChange(i, 'openTime', e.target.value)}
                                    className="bg-muted/30 border border-border rounded-md px-2 py-1 text-xs font-mono focus:ring-1 focus:ring-primary-500 outline-none"
                                />
                                <span className="text-muted-foreground">-</span>
                                <input
                                    type="time"
                                    value={day.closeTime}
                                    onChange={(e) => handleChange(i, 'closeTime', e.target.value)}
                                    className="bg-muted/30 border border-border rounded-md px-2 py-1 text-xs font-mono focus:ring-1 focus:ring-primary-500 outline-none"
                                />
                            </div>
                        ) : (
                            <span className="text-xs text-muted-foreground italic px-4">Closed</span>
                        )}
                    </div>
                ))}
            </div>

            <div className="p-3 border-t border-border bg-muted/10">
                <button
                    onClick={() => onConfirm(schedule)}
                    className="w-full py-2.5 bg-primary-600 hover:bg-primary-500 text-white font-bold text-sm rounded-xl shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                    <Check size={16} />
                    Confirm Schedule
                </button>
            </div>
        </div>
    );
};
