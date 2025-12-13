'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';

interface TimeSelectProps {
    value: string;
    onChange: (value: string) => void;
    className?: string;
    disabled?: boolean;
}

export const TimeSelect: React.FC<TimeSelectProps> = ({
    value,
    onChange,
    className = "",
    disabled = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Generate 15-minute intervals
    const options = useMemo(() => {
        const times = [];
        for (let h = 0; h < 24; h++) {
            for (let m = 0; m < 60; m += 15) {
                const hour24 = h.toString().padStart(2, '0');
                const minute = m.toString().padStart(2, '0');
                const timeValue = `${hour24}:${minute}`;

                const period = h >= 12 ? 'pm' : 'am';
                const hour12 = h % 12 || 12;
                const label = `${hour12}:${minute}${period}`;

                times.push({ value: timeValue, label });
            }
        }
        return times;
    }, []);

    const selectedOption = options.find(o => o.value === value) || { value, label: value || '--:--' };

    // Handle click outside to close dropdown
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Scroll selected option into view when opened (using scrollTop to prevent page scroll)
    useEffect(() => {
        if (isOpen && dropdownRef.current) {
            const selectedEl = dropdownRef.current.querySelector('[data-selected="true"]') as HTMLElement;
            if (selectedEl) {
                // Calculate scroll position relative to container
                const container = dropdownRef.current;
                const offsetTop = selectedEl.offsetTop;
                const offsetHeight = selectedEl.offsetHeight;
                const containerHeight = container.clientHeight;

                // Center the selected item
                container.scrollTop = offsetTop - (containerHeight / 2) + (offsetHeight / 2);
            }
        }
    }, [isOpen]);

    return (
        <div className={`relative ${className}`} ref={containerRef}>
            <div
                onClick={() => !disabled && setIsOpen(!isOpen)}
                className={`w-36 px-4 py-2.5 bg-background border rounded-xl text-sm font-medium transition-all cursor-pointer flex items-center justify-between select-none ${isOpen
                        ? 'border-primary-500 ring-2 ring-primary-500/10 z-20 relative'
                        : 'border-border hover:border-primary-500/50 shadow-sm'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
                <span className={!value ? 'text-muted-foreground' : 'text-foreground'}>
                    {selectedOption.label}
                </span>
                {/* Custom Caret/Indicator */}
                <div className="flex flex-col gap-0.5 opacity-40">
                    <div className="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-b-[4px] border-b-current"></div>
                    <div className="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-t-[4px] border-t-current"></div>
                </div>
            </div>

            {isOpen && (
                <div
                    ref={dropdownRef}
                    className="absolute top-full left-0 w-full mt-2 max-h-64 overflow-y-auto bg-card border border-border rounded-xl shadow-xl z-50 animate-fade-in no-scrollbar"
                >
                    <ul className="p-1.5 space-y-0.5">
                        {options.map((option) => (
                            <li key={option.value}>
                                <button
                                    type="button"
                                    data-selected={option.value === value}
                                    onClick={() => {
                                        onChange(option.value);
                                        setIsOpen(false);
                                    }}
                                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${option.value === value
                                            ? 'bg-muted text-foreground font-bold'
                                            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                                        }`}
                                >
                                    {option.label}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};
