'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Clock, User, CheckCircle2, Calendar as CalendarIcon, MapPin, Edit2, Trash2, DollarSign, Tag, AlignLeft } from 'lucide-react';
import { Appointment } from './types';

interface BookingDetailsModalProps {
    isOpen: boolean;
    onClose: () => void;
    appointment: Appointment | null;
    onEdit: (apt: Appointment) => void;
    onDelete: (apt: Appointment) => void;
}

export const BookingDetailsModal: React.FC<BookingDetailsModalProps> = ({
    isOpen,
    onClose,
    appointment,
    onEdit,
    onDelete
}) => {
    if (!appointment) return null;

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'confirmed': return 'bg-green-500/10 text-green-600 border-green-500/20';
            case 'pending': return 'bg-orange-500/10 text-orange-600 border-orange-500/20';
            case 'completed': return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
            case 'cancelled': return 'bg-red-500/10 text-red-600 border-red-500/20';
            default: return 'bg-muted text-muted-foreground border-border';
        }
    };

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
                        className="relative w-full max-w-md bg-card border border-border rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between p-6 pb-4 border-b border-border bg-muted/10">
                            <div>
                                <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border mb-3 ${getStatusColor(appointment.status)}`}>
                                    <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                                    {appointment.status}
                                </div>
                                <h2 className="text-2xl font-bold text-foreground leading-tight">
                                    {appointment.client}
                                </h2>
                                {appointment.salonName && (
                                    <div className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                                        <MapPin size={12} />
                                        {appointment.salonName}
                                    </div>
                                )}
                            </div>
                            <button
                                onClick={onClose}
                                className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors -mr-2 -mt-2"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-6 space-y-6 overflow-y-auto">

                            {/* Key Info Grid */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 rounded-2xl bg-muted/30 border border-border/50">
                                    <div className="text-muted-foreground text-xs font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                        <CalendarIcon size={12} /> Date
                                    </div>
                                    <div className="font-semibold text-foreground">
                                        {appointment.start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                    </div>
                                </div>
                                <div className="p-4 rounded-2xl bg-muted/30 border border-border/50">
                                    <div className="text-muted-foreground text-xs font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                        <Clock size={12} /> Time
                                    </div>
                                    <div className="font-semibold text-foreground">
                                        {appointment.start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                                    </div>
                                </div>
                            </div>

                            {/* Details List */}
                            <div className="space-y-4">
                                <div className="flex items-center justify-between py-3 border-b border-border/50">
                                    <div className="flex items-center gap-3 text-muted-foreground">
                                        <div className="w-8 h-8 rounded-lg bg-orange-100 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                                            <Tag size={16} />
                                        </div>
                                        <span className="text-sm font-medium">Service</span>
                                    </div>
                                    <span className="font-bold text-foreground">{appointment.service}</span>
                                </div>

                                <div className="flex items-center justify-between py-3 border-b border-border/50">
                                    <div className="flex items-center gap-3 text-muted-foreground">
                                        <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                                            <User size={16} />
                                        </div>
                                        <span className="text-sm font-medium">Staff Member</span>
                                    </div>
                                    <span className="font-bold text-foreground">{appointment.staff}</span>
                                </div>

                                <div className="flex items-center justify-between py-3 border-b border-border/50">
                                    <div className="flex items-center gap-3 text-muted-foreground">
                                        <div className="w-8 h-8 rounded-lg bg-green-100 dark:bg-green-500/10 text-green-600 dark:text-green-400 flex items-center justify-center">
                                            <DollarSign size={16} />
                                        </div>
                                        <span className="text-sm font-medium">Price</span>
                                    </div>
                                    <span className="font-bold text-foreground font-mono">${appointment.price}</span>
                                </div>

                                <div className="flex items-center justify-between py-3 border-b border-border/50">
                                    <div className="flex items-center gap-3 text-muted-foreground">
                                        <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                                            <Clock size={16} />
                                        </div>
                                        <span className="text-sm font-medium">Duration</span>
                                    </div>
                                    <span className="font-bold text-foreground">{appointment.duration} mins</span>
                                </div>
                            </div>

                            {/* Notes */}
                            {appointment.notes && (
                                <div className="bg-muted/30 p-4 rounded-2xl border border-border/50">
                                    <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                                        <AlignLeft size={12} /> Notes
                                    </div>
                                    <p className="text-sm text-foreground/80 leading-relaxed">
                                        {appointment.notes}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Footer (Actions) */}
                        <div className="p-6 border-t border-border bg-muted/30 grid grid-cols-2 gap-3">
                            <button
                                onClick={() => onEdit(appointment)}
                                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm bg-background border border-border text-foreground hover:bg-muted transition-colors shadow-sm"
                            >
                                <Edit2 size={16} />
                                Edit
                            </button>
                            <button
                                onClick={() => onDelete(appointment)}
                                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 border border-red-200 dark:border-red-500/20 hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
                            >
                                <Trash2 size={16} />
                                Delete
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};
