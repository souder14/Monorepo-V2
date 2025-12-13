'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Calendar as CalendarIcon, Clock, User, DollarSign, Tag, AlignLeft } from 'lucide-react';
import { Appointment, AppointmentStatus, AppointmentColor } from './types';
import { Select } from '@/components/ui/Select';

interface BookingFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: Partial<Appointment>) => void;
    initialData?: Appointment | null;
}

const services = ["Haircut", "Balayage", "Color", "Trim", "Styling", "Beard Trim"];
const staffMembers = ["Sarah", "Mike", "Jessica", "Arya", "Keira"];
const statuses: { value: AppointmentStatus; label: string }[] = [
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'pending', label: 'Pending' },
    { value: 'completed', label: 'Completed' },
    { value: 'in-progress', label: 'In Progress' },
    { value: 'cancelled', label: 'Cancelled' },
];

export const BookingFormModal: React.FC<BookingFormModalProps> = ({
    isOpen,
    onClose,
    onSubmit,
    initialData
}) => {
    const isEditMode = !!initialData;

    // Form State
    const [formData, setFormData] = useState<Partial<Appointment>>({
        client: '',
        service: '',
        start: new Date(),
        duration: 60,
        price: '',
        staff: '',
        status: 'confirmed',
        notes: '',
        color: 'blue'
    });

    useEffect(() => {
        if (isOpen) {
            if (initialData) {
                setFormData({ ...initialData });
            } else {
                // Reset for new booking
                setFormData({
                    client: '',
                    service: '',
                    start: new Date(),
                    duration: 60,
                    price: '',
                    staff: '',
                    status: 'confirmed',
                    notes: '',
                    color: 'blue'
                });
            }
        }
    }, [isOpen, initialData]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSubmit(formData);
        onClose();
    };

    // Helper for Select options
    const serviceOptions = services.map(s => ({ value: s, label: s }));
    const staffOptions = staffMembers.map(s => ({ value: s, label: s }));
    const statusOptions = statuses.map(s => ({ value: s.value, label: s.label }));

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                    />

                    {/* Modal Content */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ type: "spring", duration: 0.5 }}
                        className="relative w-full max-w-lg bg-card border border-border rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
                            <div>
                                <h2 className="text-xl font-bold text-foreground">
                                    {isEditMode ? 'Edit Booking' : 'New Booking'}
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    {isEditMode ? 'Update appointment details' : 'Schedule a new appointment'}
                                </p>
                            </div>
                            <button
                                onClick={onClose}
                                className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Scrollable Form Body */}
                        <div className="flex-1 overflow-y-auto p-6 scrollbar-hide">
                            <form id="booking-form" onSubmit={handleSubmit} className="space-y-5">

                                {/* Client Name */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                        <User size={14} /> Client Name
                                    </label>
                                    <input
                                        required
                                        type="text"
                                        value={formData.client}
                                        onChange={(e) => setFormData({ ...formData, client: e.target.value })}
                                        placeholder="Enter client name"
                                        className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all placeholder:text-muted-foreground/50"
                                    />
                                </div>

                                {/* Service & Staff Row */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                            <Tag size={14} /> Service
                                        </label>
                                        <Select
                                            value={formData.service || ''}
                                            onChange={(val) => setFormData({ ...formData, service: val })}
                                            options={serviceOptions}
                                            placeholder="Select Service"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                            <User size={14} /> Staff
                                        </label>
                                        <Select
                                            value={formData.staff || ''}
                                            onChange={(val) => setFormData({ ...formData, staff: val })}
                                            options={staffOptions}
                                            placeholder="Select Staff"
                                        />
                                    </div>
                                </div>

                                {/* Date & Time Row */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                            <CalendarIcon size={14} /> Date
                                        </label>
                                        <input
                                            type="date"
                                            required
                                            value={formData.start ? new Date(formData.start).toISOString().split('T')[0] : ''}
                                            onChange={(e) => {
                                                const date = new Date(e.target.value);
                                                const current = new Date(formData.start || new Date());
                                                date.setHours(current.getHours(), current.getMinutes());
                                                setFormData({ ...formData, start: date });
                                            }}
                                            className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                            <Clock size={14} /> Time
                                        </label>
                                        <input
                                            type="time"
                                            required
                                            value={formData.start ? formData.start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) : ''}
                                            onChange={(e) => {
                                                const [hours, minutes] = e.target.value.split(':').map(Number);
                                                const date = new Date(formData.start || new Date());
                                                date.setHours(hours, minutes);
                                                setFormData({ ...formData, start: date });
                                            }}
                                            className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all"
                                        />
                                    </div>
                                </div>

                                {/* Duration & Price Row */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                            <Clock size={14} /> Duration (min)
                                        </label>
                                        <input
                                            type="number"
                                            min="15"
                                            step="15"
                                            value={formData.duration}
                                            onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) })}
                                            className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                            <DollarSign size={14} /> Price
                                        </label>
                                        <div className="relative">
                                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                                            <input
                                                type="number"
                                                value={formData.price}
                                                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                                className="w-full pl-8 pr-4 py-3 rounded-xl bg-background border border-border focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all"
                                                placeholder="0.00"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Status */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                        Status
                                    </label>
                                    <div className="flex flex-wrap gap-2">
                                        {statuses.map((status) => (
                                            <button
                                                key={status.value}
                                                type="button"
                                                onClick={() => setFormData({ ...formData, status: status.value })}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${formData.status === status.value
                                                        ? 'bg-primary-600 border-primary-600 text-white shadow-md'
                                                        : 'bg-background border-border text-muted-foreground hover:border-primary-500/50 hover:text-foreground'
                                                    }`}
                                            >
                                                {status.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Notes */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                        <AlignLeft size={14} /> Notes
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={formData.notes || ''}
                                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl bg-background border border-border focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 outline-none transition-all placeholder:text-muted-foreground/50 resize-none"
                                        placeholder="Add any internal notes..."
                                    />
                                </div>
                            </form>
                        </div>

                        {/* Footer */}
                        <div className="p-6 border-t border-border bg-muted/30 flex justify-end gap-3">
                            <button
                                onClick={onClose}
                                className="px-5 py-2.5 rounded-xl font-bold text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                form="booking-form"
                                type="submit"
                                className="px-5 py-2.5 rounded-xl font-bold text-sm bg-primary-600 text-white hover:bg-primary-500 shadow-lg shadow-primary-500/20 transition-all hover:scale-[1.02] active:scale-95"
                            >
                                {isEditMode ? 'Save Changes' : 'Create Booking'}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};
