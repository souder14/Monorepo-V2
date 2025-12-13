'use client';

import React from 'react';
import { User, Link, MessageSquare } from 'lucide-react';

interface ProgressBarProps {
    currentStep: 'identity' | 'connect' | 'trainer';
    onStepClick: (step: 'identity' | 'connect' | 'trainer') => void;
}

const ProgressBar: React.FC<ProgressBarProps> = ({ currentStep, onStepClick }) => {
    const steps = [
        { id: 'identity', label: 'Identity', icon: User },
        { id: 'connect', label: 'Connect', icon: Link },
        { id: 'trainer', label: 'Setup', icon: MessageSquare },
    ] as const;

    const getStepStatus = (id: string) => {
        const stepOrder = ['identity', 'connect', 'trainer'];
        const currentIndex = stepOrder.indexOf(currentStep);
        const stepIndex = stepOrder.indexOf(id);

        if (stepIndex < currentIndex) return 'completed';
        if (stepIndex === currentIndex) return 'active';
        return 'pending';
    };

    return (
        <div className="w-full max-w-md mx-auto mb-8 px-6 pt-6">
            <div className="relative flex justify-between items-center">
                {/* Background Line */}
                <div className="absolute top-1/2 left-0 w-full h-0.5 bg-muted -z-10"></div>

                {/* Active Line Progress */}
                <div
                    className="absolute top-1/2 left-0 h-0.5 bg-primary-600 -z-10 transition-all duration-500 ease-in-out"
                    style={{
                        width: currentStep === 'identity' ? '0%' : currentStep === 'connect' ? '50%' : '100%'
                    }}
                ></div>

                {steps.map((step) => {
                    const status = getStepStatus(step.id);
                    const isClickable = status === 'completed' || status === 'active';

                    return (
                        <button
                            key={step.id}
                            onClick={() => isClickable && onStepClick(step.id)}
                            disabled={!isClickable}
                            className={`relative flex flex-col items-center group focus:outline-none ${!isClickable ? 'cursor-default' : 'cursor-pointer'}`}
                        >
                            <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 bg-background ${status === 'active'
                                        ? 'border-primary-600 text-primary-600 scale-110 shadow-lg shadow-primary-500/20'
                                        : status === 'completed'
                                            ? 'border-primary-600 bg-primary-600 text-white'
                                            : 'border-muted text-muted-foreground'
                                    }`}
                            >
                                <step.icon size={16} />
                            </div>
                            <span
                                className={`absolute top-12 text-xs font-bold transition-colors duration-300 ${status === 'active' ? 'text-foreground' : 'text-muted-foreground'
                                    }`}
                            >
                                {step.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default ProgressBar;
