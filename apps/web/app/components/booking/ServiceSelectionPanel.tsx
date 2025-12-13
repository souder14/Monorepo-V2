import React from 'react';
import { Check, MapPin, Phone, Clock, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Service {
    id: string;
    name: string;
    description: string;
    duration: string;
    price: number | string;
    category: string;
}

export interface UpsellItem {
    id: string;
    name: string;
    price: number;
    description?: string;
}

interface ServiceSelectionPanelProps {
    businessName: string;
    selectedService: Service | null;
    selectedDate: Date | null;
    selectedTime: string | null;
    upsells?: UpsellItem[];
    selectedUpsellIds?: string[];
    taxRate?: number; // e.g., 0.08 for 8%
    discountAmount?: number;
    className?: string;
}

export function ServiceSelectionPanel({
    businessName,
    selectedService,
    selectedDate,
    selectedTime,
    upsells = [],
    selectedUpsellIds = [],
    taxRate = 0,
    discountAmount = 0,
    className
}: ServiceSelectionPanelProps) {
    // Calculate totals
    const servicePrice = selectedService ? (typeof selectedService.price === 'number' ? selectedService.price : 0) : 0;

    // Find selected upsell objects
    const selectedUpsellItems = upsells.filter(u => selectedUpsellIds.includes(u.id));
    const upsellsTotal = selectedUpsellItems.reduce((sum, item) => sum + item.price, 0);

    const subtotal = servicePrice + upsellsTotal;
    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const taxAmount = taxableAmount * taxRate;
    const totalPrice = Math.max(0, subtotal - discountAmount + taxAmount);

    return (
        <div className={cn("flex flex-col lg:h-full h-auto bg-card border-b lg:border-b-0 lg:border-r border-border w-full lg:w-[280px] lg:min-w-[280px]", className)}>
            {/* 1. Sticky Header / Business Info */}
            <div className="flex-none p-5 border-b border-dashed border-border/60 bg-card">
                <div className="flex items-center gap-4 mb-4">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg ring-4 ring-primary/5">
                        {businessName.charAt(0)}
                    </div>
                    <div>
                        <h2 className="font-bold text-foreground tracking-tight text-lg">{businessName}</h2>
                        <span className="text-xs text-muted-foreground font-medium">@demo_business</span>
                    </div>
                </div>

                <div className="space-y-2 text-xs text-muted-foreground/80">
                    <div className="flex items-start gap-3">
                        <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary/60" />
                        <span className="leading-snug">123 Market Street, San Francisco, CA 94103</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <Phone className="w-3.5 h-3.5 shrink-0 text-primary/60" />
                        <span>(415) 555-0123</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-primary/60" />
                        <span>Mon - Fri, 9:00 AM - 6:00 PM</span>
                    </div>
                </div>
            </div>

            {/* 2. Receipt Style Summary */}
            <div className="flex-1 p-5 lg:overflow-y-auto overflow-visible min-h-0 no-scrollbar flex flex-col font-medium text-xs">

                {/* Date & Time Display (Simplified) */}
                <div className="flex items-center gap-2 text-muted-foreground mb-4 bg-muted/30 p-2 rounded-lg border border-border/50">
                    <Calendar className="w-4 h-4 text-primary" />
                    {(selectedDate && selectedTime) ? (
                        <span className="text-foreground">
                            {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at {selectedTime}
                        </span>
                    ) : (
                        <span className="italic text-muted-foreground/50 text-xs">Select date & time...</span>
                    )}
                </div>

                <h3 className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-3 opacity-70">
                    Receipt
                </h3>

                <div className="space-y-2 flex-1">
                    {/* Service Row */}
                    <div className="flex justify-between items-start">
                        <span className={cn("text-foreground", !selectedService && "text-muted-foreground/50 italic")}>
                            {selectedService ? selectedService.name : "Select a service..."}
                        </span>
                        <span className="text-foreground">
                            {selectedService ? (typeof selectedService.price === 'number' ? `$${selectedService.price.toFixed(2)}` : selectedService.price) : "--"}
                        </span>
                    </div>

                    {/* Upsells List */}
                    {selectedUpsellItems.length > 0 && selectedUpsellItems.map(item => (
                        <div key={item.id} className="flex justify-between items-start animate-in fade-in slide-in-from-top-1">
                            <span className="text-muted-foreground">{item.name}</span>
                            <span className="text-foreground">${item.price.toFixed(2)}</span>
                        </div>
                    ))}
                </div>

                {/* Summary & Total Section */}
                <div className="mt-auto pt-3 border-t border-dashed border-border/60 space-y-3">
                    {/* Summary Lines */}
                    <div className="space-y-1.5 text-muted-foreground">
                        <div className="flex justify-between items-center">
                            <span>Subtotal</span>
                            <span>${subtotal.toFixed(2)}</span>
                        </div>
                        {discountAmount > 0 && (
                            <div className="flex justify-between items-center text-green-500 animate-in fade-in slide-in-from-right-2">
                                <span>Discount</span>
                                <span>-${discountAmount.toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between items-center">
                            <span>Taxes</span>
                            <span>${taxAmount.toFixed(2)}</span>
                        </div>
                    </div>

                    {/* Total */}
                    <div className="flex justify-between items-center text-sm font-bold pt-2 border-t border-border/40">
                        <span className="text-foreground">Total price</span>
                        <span className="text-primary">${totalPrice.toFixed(2)}</span>
                    </div>
                </div>
            </div>

            {/* Trust Badges / Footer Info */}

        </div>
    );
}
