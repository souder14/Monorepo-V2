'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Search,
    Filter,
    Edit2,
    Trash2,
    Eye,
    CheckCircle2,
    Clock,
    XCircle,
    Calendar as CalendarIcon,
    User,
    Scissors,
    Heart,
    MapPin,
    X
} from 'lucide-react';
import { Appointment, AppointmentStatus } from './bookings/types';
import { BookingDetailsModal } from './bookings/BookingDetailsModal';
import { BookingFormModal } from './bookings/BookingFormModal';
import { DeleteBookingDialog } from './bookings/DeleteBookingDialog';
import { Select } from '@/components/ui/Select';

// Mock data generator
const generateMockAppointments = (): Appointment[] => {
    return [
        { id: 1, client: "Sam Smith", service: "Haircut & Beard", start: new Date(new Date().setHours(10, 0)), duration: 60, color: "blue", status: "confirmed", price: "60", staff: "Keira throughway", salonName: "Woodlands Hills Salon", distance: "5.0 Kms" },
        { id: 2, client: "John Doe", service: "Haircut", start: new Date(new Date().setHours(13, 0)), duration: 45, color: "purple", status: "confirmed", price: "45", staff: "Arya", salonName: "Luxe Barber", distance: "2.1 Kms" },
        { id: 3, client: "Eil King", service: "Beard Trim", start: new Date(new Date().setHours(14, 0)), duration: 30, color: "green", status: "completed", price: "30", staff: "Mike", salonName: "Gentlemen's Cut", distance: "3.5 Kms" },
        { id: 4, client: "Sarah Jones", service: "Balayage", start: new Date(new Date().setDate(new Date().getDate() + 1)), duration: 120, color: "orange", status: "pending", price: "150", staff: "Jessica", salonName: "Style Studio", distance: "1.2 Kms" },
        { id: 5, client: "Mike Ross", service: "Styling", start: new Date(new Date().setDate(new Date().getDate() + 1)), duration: 45, color: "blue", status: "cancelled", price: "50", staff: "Sarah", salonName: "Modern Looks", distance: "8.0 Kms" },
        { id: 6, client: "Jessica Pearson", service: "Color & Cut", start: new Date(new Date().setDate(new Date().getDate() + 2)), duration: 90, color: "purple", status: "confirmed", price: "120", staff: "Arya", salonName: "Luxe Barber", distance: "2.1 Kms" },
    ];
};

const BookingsList: React.FC = () => {
    const [appointments, setAppointments] = useState<Appointment[]>(generateMockAppointments());
    const [searchTerm, setSearchTerm] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'all'>('upcoming');

    // Filter States
    const [filterService, setFilterService] = useState<string>('all');
    const [filterStaff, setFilterStaff] = useState<string>('all');


    // UI States for Modals
    const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);

    // --- Actions ---

    // View Details
    const handleView = (apt: Appointment) => {
        setSelectedAppointment(apt);
        setIsDetailsOpen(true);
    };

    // Edit (Open Form)
    const handleEdit = (apt: Appointment) => {
        setSelectedAppointment(apt);
        setIsDetailsOpen(false); // Close details if open
        setIsEditOpen(true);
    };

    // Delete (Open Dialog)
    const handleDeleteClick = (apt: Appointment) => {
        setSelectedAppointment(apt);
        setIsDetailsOpen(false); // Close details if open
        setIsDeleteOpen(true);
    };

    // Confirm Delete
    const handleConfirmDelete = () => {
        if (selectedAppointment) {
            setAppointments(prev => prev.filter(a => a.id !== selectedAppointment.id));
            setIsDeleteOpen(false);
            setSelectedAppointment(null);
        }
    };

    // Submit Edit
    const handleUpdate = (updatedData: Partial<Appointment>) => {
        if (selectedAppointment) {
            setAppointments(prev => prev.map(a =>
                a.id === selectedAppointment.id ? { ...a, ...updatedData } as Appointment : a
            ));
            setIsEditOpen(false);
            setSelectedAppointment(null);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'confirmed': return 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20';
            case 'pending': return 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20';
            case 'completed': return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
            case 'in-progress': return 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20';
            case 'cancelled': return 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20';
            default: return 'bg-muted text-muted-foreground border-border';
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'confirmed': return <CheckCircle2 size={14} />;
            case 'pending': return <Clock size={14} />;
            case 'completed': return <CheckCircle2 size={14} />;
            case 'cancelled': return <XCircle size={14} />;
            default: return <Clock size={14} />;
        }
    };

    const formatDuration = (mins: number) => {
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return `${h > 0 ? `${h}h ` : ''}${m > 0 ? `${m}m` : ''}`;
    };

    // Derived Data for Filters
    const uniqueServices = Array.from(new Set(appointments.map(a => a.service)));
    const uniqueStaff = Array.from(new Set(appointments.map(a => a.staff)));

    const serviceOptions = [{ value: 'all', label: 'All Services' }, ...uniqueServices.map(s => ({ value: s, label: s }))];
    const staffOptions = [{ value: 'all', label: 'All Staff' }, ...uniqueStaff.map(s => ({ value: s, label: s }))];

    const filteredAppointments = appointments.filter(apt => {
        // Search Term
        const matchesSearch =
            apt.client.toLowerCase().includes(searchTerm.toLowerCase()) ||
            apt.service.toLowerCase().includes(searchTerm.toLowerCase()) ||
            apt.staff.toLowerCase().includes(searchTerm.toLowerCase());

        // Mobile Tabs (Time-based)
        const now = new Date();
        let matchesTab = true;
        if (activeTab === 'upcoming') matchesTab = apt.start >= now;
        if (activeTab === 'past') matchesTab = apt.start < now;

        // Advanced Filters
        const matchesService = filterService === 'all' || apt.service === filterService;
        const matchesStaff = filterStaff === 'all' || apt.staff === filterStaff;

        return matchesSearch && matchesTab && matchesService && matchesStaff;
    });

    const clearFilters = () => {
        setSearchTerm('');
        setFilterService('all');
        setFilterStaff('all');
        setActiveTab('all');
    };

    return (
        <div className="flex flex-col h-full bg-transparent animate-fade-in space-y-4">

            {/* Tabs (Mobile) */}
            <div className="flex items-center justify-around border-b border-border/40 pb-0 md:hidden">
                {['upcoming', 'past', 'all'].map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab as any)}
                        className={`pb-3 text-sm font-medium capitalize relative ${activeTab === tab ? 'text-primary-600' : 'text-muted-foreground'
                            }`}
                    >
                        {tab}
                        {activeTab === tab && (
                            <motion.div
                                layoutId="activeTab"
                                className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-600 rounded-full"
                            />
                        )}
                    </button>
                ))}
            </div>

            {/* Toolbar */}
            <div className="flex flex-col gap-4 bg-card/50 backdrop-blur-sm p-4 rounded-2xl border border-border relative z-10">
                <div className="flex w-full gap-2">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                        <input
                            type="text"
                            placeholder="Search..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all text-sm"
                        />
                    </div>

                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className={`flex items-center justify-center gap-2 px-4 py-2 border border-border rounded-xl text-sm font-medium transition-colors ${showFilters ? 'bg-primary-50 border-primary-200 text-primary-700' : 'bg-background hover:bg-muted'}`}
                    >
                        <Filter size={16} />
                        <span className="hidden sm:inline">Filters</span>
                        {(filterService !== 'all' || filterStaff !== 'all') && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-600 text-[10px] text-white">
                                {Number(filterService !== 'all') + Number(filterStaff !== 'all')}
                            </span>
                        )}
                    </button>
                    {(filterService !== 'all' || filterStaff !== 'all' || searchTerm) && (
                        <button
                            onClick={clearFilters}
                            className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                            title="Clear Filters"
                        >
                            <X size={18} />
                        </button>
                    )}
                </div>

                {/* Filter UI */}
                <AnimatePresence>
                    {showFilters && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                        >
                            <div className="pt-2 pb-1 border-t border-border mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block ml-1">Time View</label>
                                    <Select
                                        value={activeTab}
                                        onChange={(val) => setActiveTab(val as any)}
                                        options={[
                                            { value: 'upcoming', label: 'Upcoming' },
                                            { value: 'past', label: 'Past' },
                                            { value: 'all', label: 'All Time' }
                                        ]}
                                        triggerClassName="bg-background border-border py-2 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block ml-1">Service</label>
                                    <Select
                                        value={filterService}
                                        onChange={setFilterService}
                                        options={serviceOptions}
                                        triggerClassName="bg-background border-border py-2 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5 block ml-1">Staff</label>
                                    <Select
                                        value={filterStaff}
                                        onChange={setFilterStaff}
                                        options={staffOptions}
                                        triggerClassName="bg-background border-border py-2 text-xs"
                                    />
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Desktop Table View */}
            <div className="hidden lg:block bg-card border border-border rounded-3xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-muted/30 border-b border-border">
                            <tr>
                                <th className="px-6 py-4 font-bold text-muted-foreground uppercase tracking-wider text-xs">Client</th>
                                <th className="px-6 py-4 font-bold text-muted-foreground uppercase tracking-wider text-xs">Service</th>
                                <th className="px-6 py-4 font-bold text-muted-foreground uppercase tracking-wider text-xs">Date & Time</th>
                                <th className="px-6 py-4 font-bold text-muted-foreground uppercase tracking-wider text-xs">Staff</th>
                                <th className="px-6 py-4 font-bold text-muted-foreground uppercase tracking-wider text-xs">Price</th>
                                <th className="px-6 py-4 font-bold text-muted-foreground uppercase tracking-wider text-xs">Status</th>
                                <th className="px-6 py-4 text-right font-bold text-muted-foreground uppercase tracking-wider text-xs">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                            {filteredAppointments.map((apt) => (
                                <tr key={apt.id} className="hover:bg-muted/20 transition-colors group cursor-pointer" onClick={() => handleView(apt)}>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${apt.color === 'blue' ? 'bg-blue-100 text-blue-600' :
                                                apt.color === 'purple' ? 'bg-purple-100 text-purple-600' :
                                                    apt.color === 'green' ? 'bg-green-100 text-green-600' : 'bg-orange-100 text-orange-600'
                                                }`}>
                                                {apt.client.charAt(0)}
                                            </div>
                                            <div className="font-semibold text-foreground">{apt.client}</div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2 text-foreground/80">
                                            <Scissors size={14} className="text-muted-foreground" />
                                            {apt.service}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-col">
                                            <span className="font-medium text-foreground">
                                                {apt.start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </span>
                                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                                                {apt.start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                                                <span className="w-1 h-1 rounded-full bg-border"></span>
                                                {formatDuration(apt.duration)}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                                                <User size={12} className="text-muted-foreground" />
                                            </div>
                                            <span className="text-foreground/80">{apt.staff}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 font-mono font-medium text-foreground">
                                        ${apt.price}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${getStatusColor(apt.status)}`}>
                                            {getStatusIcon(apt.status)}
                                            {apt.status.charAt(0).toUpperCase() + apt.status.slice(1)}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-1 opacity-100 lg:opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                                            <button onClick={() => handleView(apt)} className="p-2 text-muted-foreground hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-500/10 rounded-lg transition-colors" title="View Details">
                                                <Eye size={16} />
                                            </button>
                                            <button onClick={() => handleEdit(apt)} className="p-2 text-muted-foreground hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-500/10 rounded-lg transition-colors" title="Edit">
                                                <Edit2 size={16} />
                                            </button>
                                            <button onClick={() => handleDeleteClick(apt)} className="p-2 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors" title="Delete">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {/* Pagination (Visual Only) */}
                <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-muted/20">
                    <span className="text-xs text-muted-foreground">Showing <span className="font-bold text-foreground">1-{filteredAppointments.length}</span> of <span className="font-bold text-foreground">24</span> bookings</span>
                    <div className="flex items-center gap-2">
                        <button className="px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-50 transition-colors">Previous</button>
                        <button className="px-3 py-1.5 text-xs font-medium bg-primary-600 text-white rounded-lg shadow-sm">1</button>
                        <button className="px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors">2</button>
                        <button className="px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors">3</button>
                        <button className="px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors">Next</button>
                    </div>
                </div>
            </div>

            {/* Mobile Card View */}
            <div className="lg:hidden space-y-6 pb-20 px-2 mt-4">
                {filteredAppointments.map((apt) => (
                    <div key={apt.id} className="relative">
                        {/* Swipe Actions Background */}
                        <div className="absolute inset-0 rounded-3xl flex items-center justify-between px-6">
                            <div className="flex items-center gap-2 text-primary-600 font-bold opacity-50">
                                <Clock size={20} />
                                <span>Reschedule</span>
                            </div>
                            <div className="flex items-center gap-2 text-red-500 font-bold opacity-50">
                                <span>Cancel</span>
                                <Trash2 size={20} />
                            </div>
                        </div>

                        {/* Main Card */}
                        <motion.div
                            drag="x"
                            dragConstraints={{ left: 0, right: 0 }}
                            dragElastic={0.2}
                            style={{ x: 0 }}
                            className="relative bg-card border border-border rounded-3xl p-5 shadow-sm z-10"
                            onClick={() => handleView(apt)}
                        >
                            {/* Card Header */}
                            <div className="flex justify-between items-start mb-3">
                                <div className="flex gap-3">
                                    {/* Profile Icon */}
                                    <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg shrink-0 ${apt.color === 'blue' ? 'bg-blue-100 text-blue-600' :
                                        apt.color === 'purple' ? 'bg-purple-100 text-purple-600' :
                                            apt.color === 'green' ? 'bg-green-100 text-green-600' : 'bg-orange-100 text-orange-600'
                                        }`}>
                                        {apt.client.charAt(0)}
                                    </div>

                                    <div>
                                        <h3 className="text-lg font-bold text-foreground leading-tight">{apt.salonName || "Woodlands Hills Salon"}</h3>
                                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                                            <span>{apt.staff}</span>
                                            <span className="w-1 h-1 rounded-full bg-border"></span>
                                            <span>{apt.distance || "5.0 Kms"}</span>
                                        </div>
                                    </div>
                                </div>
                                <button className="text-primary-500 hover:text-primary-600 transition-colors pt-1" onClick={(e) => e.stopPropagation()}>
                                    <Heart className="fill-current" size={20} />
                                </button>
                            </div>

                            {/* Service Details */}
                            <div className="mb-4">
                                <p className="text-muted-foreground text-sm space-y-1">
                                    {apt.service} x 1
                                </p>
                                <div className="mt-2 text-sm font-medium text-foreground">
                                    {apt.start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} • ${apt.price}
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex items-center justify-between gap-4 mt-4 pt-4 border-t border-dashed border-border">
                                <button onClick={(e) => { e.stopPropagation(); handleDeleteClick(apt); }} className="text-red-500 font-bold text-sm hover:underline">
                                    Cancel Booking
                                </button>
                                <button onClick={(e) => { e.stopPropagation(); handleEdit(apt); }} className="px-4 py-2 rounded-xl border border-primary-200 text-primary-600 font-bold text-sm hover:bg-primary-50 transition-colors">
                                    Reschedule Booking
                                </button>
                            </div>
                        </motion.div>
                    </div>
                ))}
            </div>

            {/* Modals */}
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

            <DeleteBookingDialog
                isOpen={isDeleteOpen}
                onClose={() => setIsDeleteOpen(false)}
                onConfirm={handleConfirmDelete}
                clientName={selectedAppointment?.client || 'Client'}
            />
        </div>
    );
};

export default BookingsList;
