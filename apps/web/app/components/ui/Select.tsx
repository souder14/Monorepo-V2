'use client';

import React, { useState, useRef, useEffect } from 'react';

interface SelectOption {
    value: string | number;
    label: string;
}

interface SelectProps {
    value: string | number;
    onChange: (value: any) => void;
    options: SelectOption[];
    placeholder?: string;
    className?: string;
    triggerClassName?: string;
    disabled?: boolean;
}

export const Select: React.FC<SelectProps> = ({
    value,
    onChange,
    options,
    placeholder = "Select...",
    className = "",
    triggerClassName = "",
    disabled = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const selectedOption = options.find(o => o.value === value);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className={`relative w-full ${className}`} ref={containerRef}>
            <div
                onClick={() => !disabled && setIsOpen(!isOpen)}
                className={`w-full px-4 py-3 bg-background border rounded-xl text-sm font-medium transition-all cursor-pointer flex items-center justify-between select-none ${isOpen
                        ? 'border-primary-500 ring-2 ring-primary-500/10 z-20 relative'
                        : 'border-border hover:border-primary-500/50 shadow-sm'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${triggerClassName}`}
            >
                <span className={`truncate ${!selectedOption ? 'text-muted-foreground' : 'text-foreground'}`}>
                    {selectedOption ? selectedOption.label : placeholder}
                </span>
                <div className="flex flex-col gap-0.5 opacity-40 shrink-0 ml-2">
                    <div className="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-b-[4px] border-b-current"></div>
                    <div className="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-t-[4px] border-t-current"></div>
                </div>
            </div>

            {isOpen && (
                <div className="absolute top-full left-0 w-full mt-2 max-h-60 overflow-y-auto bg-card border border-border rounded-xl shadow-xl z-50 animate-fade-in no-scrollbar">
                    <ul className="p-1.5 space-y-0.5">
                        {options.map((option) => (
                            <li key={option.value}>
                                <button
                                    type="button"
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
