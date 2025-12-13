'use client';

import React, { useState, useMemo } from 'react';
import { Search, Check, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Service } from './ServiceSelectionPanel'; // Importing the type

interface ServiceSelectionGridProps {
    services: Service[];
    selectedServiceId: string | null;
    onSelectService: (service: Service) => void;
    onContinue: () => void;
}

export function ServiceSelectionGrid({
    services,
    selectedServiceId,
    onSelectService,
    onContinue
}: ServiceSelectionGridProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('All');

    // Derive categories
    const categories = useMemo(() => {
        const cats = new Set(services.map(s => s.category));
        return ['All', ...Array.from(cats)];
    }, [services]);

    // Filter services
    const filteredServices = useMemo(() => {
        return services.filter(service => {
            const matchesSearch = service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                service.description.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesCategory = selectedCategory === 'All' || service.category === selectedCategory;
            return matchesSearch && matchesCategory;
        });
    }, [services, searchQuery, selectedCategory]);

    return (
        <div className="flex flex-col lg:h-full h-auto w-full">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <h1 className="text-xl font-bold text-foreground">Select Service</h1>
                <div className="px-2.5 py-0.5 bg-muted text-muted-foreground text-[10px] font-medium rounded-full">
                    Step 1 / 2
                </div>
            </div>

            {/* Controls */}
            <div className="space-y-3 mb-4">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <input
                        type="text"
                        placeholder="Search services..."
                        className="w-full pl-9 pr-3 py-2 bg-muted border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 transition-all"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {categories.map(category => (
                        <button
                            key={category}
                            onClick={() => setSelectedCategory(category)}
                            className={cn(
                                "flex-none px-3 py-1.5 rounded-full text-[10px] font-medium transition-colors border-none",
                                selectedCategory === category
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                            )}
                        >
                            {category}
                        </button>
                    ))}
                </div>
            </div>

            {/* Grid */}
            <div className="flex-1 lg:overflow-y-auto overflow-visible min-h-0 no-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredServices.map((service) => {
                        const isSelected = selectedServiceId === service.id;
                        return (
                            <button
                                key={service.id}
                                onClick={() => {
                                    onSelectService(service);
                                    onContinue();
                                }}
                                className={cn(
                                    "flex flex-col text-left p-4 rounded-xl border transition-all duration-200 group relative h-full",
                                    isSelected
                                        ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                                        : "border-border bg-muted/50 hover:border-muted-foreground/30 hover:bg-muted"
                                )}
                            >
                                <div className="flex justify-between items-start mb-2 w-full">
                                    <h3 className={cn(
                                        "font-semibold text-sm pr-6",
                                        isSelected ? "text-primary" : "text-foreground group-hover:text-foreground"
                                    )}>
                                        {service.name}
                                    </h3>
                                    {isSelected && (
                                        <div className="absolute right-3 top-3 h-5 w-5 bg-primary text-primary-foreground rounded-full flex items-center justify-center animate-in zoom-in-50 duration-200">
                                            <Check className="w-3 h-3" />
                                        </div>
                                    )}
                                </div>

                                <p className="text-xs text-muted-foreground mb-3 leading-relaxed flex-1">
                                    {service.description}
                                </p>

                                <div className="flex items-center justify-between mt-auto w-full pt-3 border-t border-border/50">
                                    <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground">
                                        <Clock className="w-3 h-3" />
                                        <span>{service.duration}</span>
                                    </div>
                                    <span className={cn(
                                        "font-semibold text-sm",
                                        isSelected ? "text-primary" : "text-foreground"
                                    )}>
                                        {typeof service.price === 'number' ? `$${service.price}` : service.price}
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
