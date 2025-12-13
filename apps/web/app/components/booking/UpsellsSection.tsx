'use client';

import React from 'react';
import { Check, ChevronLeft } from 'lucide-react';

interface UpsellItem {
    id: string;
    name: string;
    price: number;
    description?: string;
}

interface UpsellsSectionProps {
    onBack: () => void;
    onConfirm: () => void;
    items: UpsellItem[];
    selectedIds: string[];
    onToggle: (id: string) => void;
}

export function UpsellsSection({
    onBack,
    onConfirm,
    items,
    selectedIds,
    onToggle
}: UpsellsSectionProps) {

    return (
        <div className="p-6 md:p-8 flex-1 lg:border-l border-border flex flex-col shrink-0 animate-fade-in bg-card">
            {/* Step Header */}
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
                    Add-ons
                </div>
            </div>

            <h3 className="font-semibold text-lg mb-2 text-foreground">Enhance your visit</h3>
            <p className="text-sm text-muted-foreground mb-6">Choose add-ons for your appointment.</p>

            <div className="flex-1 lg:overflow-y-auto overflow-visible min-h-0 no-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {items.map((item) => {
                        const isSelected = selectedIds.includes(item.id);
                        return (
                            <button
                                key={item.id}
                                onClick={() => onToggle(item.id)}
                                className={`
                                    flex flex-col text-left p-4 rounded-xl border transition-all duration-200 group relative h-full
                                    ${isSelected
                                        ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                                        : 'border-border bg-muted/50 hover:border-muted-foreground/30 hover:bg-muted'}
                                `}
                            >
                                <div className="flex justify-between items-start mb-2 w-full">
                                    <h3 className={`font-semibold text-sm pr-6 ${isSelected ? 'text-primary' : 'text-foreground group-hover:text-foreground'}`}>
                                        {item.name}
                                    </h3>
                                    {isSelected && (
                                        <div className="absolute right-3 top-3 h-5 w-5 bg-primary text-primary-foreground rounded-full flex items-center justify-center animate-in zoom-in-50 duration-200">
                                            <Check className="w-3 h-3" />
                                        </div>
                                    )}
                                </div>

                                {item.description && (
                                    <p className="text-xs text-muted-foreground mb-3 leading-relaxed flex-1">
                                        {item.description}
                                    </p>
                                )}

                                <div className="flex items-center justify-end mt-auto w-full pt-3 border-t border-border/50">
                                    <span className={`font-semibold text-sm ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                                        +${item.price}
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="mt-6 pt-4 border-t border-border">
                <button
                    onClick={onConfirm}
                    className="w-full py-2.5 px-4 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors shadow-sm"
                >
                    Continue
                </button>
            </div>
        </div>
    );
}
