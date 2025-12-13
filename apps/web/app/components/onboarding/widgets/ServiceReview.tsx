import React, { useState } from 'react';
import { Check, Scissors, Plus, Trash2, DollarSign, Clock } from 'lucide-react';
import { ServiceItem } from '@/lib/genai';

interface ServiceReviewProps {
    initialServices: ServiceItem[];
    onConfirm: (services: ServiceItem[]) => void;
}

export const ServiceReview: React.FC<ServiceReviewProps> = ({ initialServices, onConfirm }) => {
    const [services, setServices] = useState<ServiceItem[]>(initialServices);

    const updateService = (index: number, field: keyof ServiceItem, value: any) => {
        const newServices = [...services];
        newServices[index] = { ...newServices[index], [field]: value };
        setServices(newServices);
    };

    const removeService = (index: number) => {
        setServices(services.filter((_, i) => i !== index));
    };

    const addService = () => {
        setServices([...services, { name: '', price: 0, duration: 60 }]);
    };

    return (
        <div className="w-full bg-card border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col animate-scale-in origin-bottom-left">
            <div className="p-4 border-b border-border bg-muted/20 flex items-center gap-3">
                <div className="p-2 bg-pink-100 dark:bg-pink-900/30 text-pink-600 rounded-xl">
                    <Scissors size={20} />
                </div>
                <div>
                    <h4 className="font-bold text-sm text-foreground">Review Menu</h4>
                    <p className="text-xs text-muted-foreground">{services.length} services found</p>
                </div>
            </div>

            <div className="p-3 space-y-3 max-h-[300px] overflow-y-auto custom-scrollbar">
                {services.map((service, i) => (
                    <div key={i} className="bg-background border border-border rounded-xl p-3 space-y-3 relative group">
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                value={service.name}
                                placeholder="Service Name"
                                onChange={(e) => updateService(i, 'name', e.target.value)}
                                className="flex-1 font-medium text-sm bg-transparent border-none p-0 focus:ring-0 placeholder:text-muted-foreground/50"
                            />
                            <button
                                onClick={() => removeService(i)}
                                className="text-muted-foreground hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                                <Trash2 size={14} />
                            </button>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="flex-1 flex items-center gap-1.5 bg-muted/30 rounded-lg px-2 py-1.5 ring-1 ring-border/50 focus-within:ring-primary-500/50 transition-all">
                                <DollarSign size={12} className="text-muted-foreground" />
                                <input
                                    type="number"
                                    value={service.price}
                                    onChange={(e) => updateService(i, 'price', parseFloat(e.target.value))}
                                    className="w-full bg-transparent border-none p-0 text-sm font-bold focus:ring-0"
                                />
                            </div>
                            <div className="flex-1 flex items-center gap-1.5 bg-muted/30 rounded-lg px-2 py-1.5 ring-1 ring-border/50 focus-within:ring-primary-500/50 transition-all">
                                <Clock size={12} className="text-muted-foreground" />
                                <input
                                    type="number"
                                    value={service.duration}
                                    onChange={(e) => updateService(i, 'duration', parseInt(e.target.value))}
                                    className="w-full bg-transparent border-none p-0 text-sm focus:ring-0"
                                />
                                <span className="text-xs text-muted-foreground">min</span>
                            </div>
                        </div>
                    </div>
                ))}

                <button
                    onClick={addService}
                    className="w-full py-3 border border-dashed border-border rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors flex items-center justify-center gap-2"
                >
                    <Plus size={14} />
                    Add Service
                </button>
            </div>

            <div className="p-3 border-t border-border bg-muted/10">
                <button
                    onClick={() => onConfirm(services)}
                    className="w-full py-2.5 bg-primary-600 hover:bg-primary-500 text-white font-bold text-sm rounded-xl shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                    <Check size={16} />
                    Confirm Menu
                </button>
            </div>
        </div>
    );
};
