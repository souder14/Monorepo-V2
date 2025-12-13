'use client';

import React, { useState } from 'react';
import { List, Calendar as CalendarIcon, Plus } from 'lucide-react';
import dynamic from 'next/dynamic';
import BookingsList from './BookingsList';
import { BookingFormModal } from './bookings/BookingFormModal';
import { Appointment } from './bookings/types';

// Dynamically import Calendar to avoid SSR issues and circular dependencies if any
const Calendar = dynamic(() => import('./Calendar'), { ssr: false });

const Bookings: React.FC = () => {
    const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
    const [isCreateOpen, setIsCreateOpen] = useState(false);

    const handleCreateSubmit = (data: Partial<Appointment>) => {
        console.log("Creating Booking", data);
        setIsCreateOpen(false);
        // In a real app, this would refresh the list/calendar data
    };

    return (
        <div className="flex flex-col h-full overflow-hidden">
            {/* Header Section */}
            <div className="shrink-0 p-4 md:p-8 pb-0 md:pb-6 flex flex-col md:flex-row gap-4 md:items-center justify-between">
                <div className="hidden md:block">
                    <h1 className="text-2xl md:text-3xl font-bold text-foreground tracking-tight">Bookings</h1>
                    <p className="text-muted-foreground mt-1">Manage your appointments and schedule.</p>
                </div>

                <div className="flex items-center gap-3">
                    {/* View Switcher */}
                    <div className="bg-muted p-1 rounded-xl flex items-center">
                        <button
                            onClick={() => setViewMode('list')}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${viewMode === 'list'
                                ? 'bg-background text-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                                }`}
                        >
                            <List size={16} />
                            <span className="hidden sm:inline">List</span>
                        </button>
                        <button
                            onClick={() => setViewMode('calendar')}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${viewMode === 'calendar'
                                ? 'bg-background text-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                                }`}
                        >
                            <CalendarIcon size={16} />
                            <span className="hidden sm:inline">Calendar</span>
                        </button>
                    </div>

                    {/* New Booking Button */}
                    <button
                        onClick={() => setIsCreateOpen(true)}
                        className="hidden md:flex items-center gap-2 bg-primary-600 hover:bg-primary-500 text-white px-4 py-2.5 rounded-xl font-bold shadow-lg shadow-primary-500/20 transition-all hover:scale-105 active:scale-95"
                    >
                        <Plus size={18} />
                        <span className="hidden sm:inline">New Booking</span>
                    </button>
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden relative">
                {viewMode === 'list' ? (
                    <div className="h-full overflow-y-auto p-4 md:p-8 pt-2 md:pt-0">
                        <BookingsList />
                    </div>
                ) : (
                    <div className="h-full">
                        <Calendar />
                    </div>
                )}

                {/* Floating Action Button (Mobile Only) */}
                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="md:hidden absolute bottom-6 right-6 w-14 h-14 bg-primary-600 hover:bg-primary-500 text-white rounded-full shadow-xl shadow-primary-600/30 flex items-center justify-center transition-transform hover:scale-105 active:scale-95 z-50"
                >
                    <Plus size={28} />
                </button>
            </div>

            <BookingFormModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onSubmit={handleCreateSubmit}
                initialData={null}
            />
        </div>
    );
};

export default Bookings;
