'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import ProgressBar from '@/components/onboarding/ProgressBar';
import Connect from '@/components/onboarding/Connect';
import Trainer from '@/components/onboarding/Trainer';
import { useTenant } from '@/hooks/useTenant';
import { ArrowLeft, Sparkles, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/components/providers/ThemeProvider';
import Link from 'next/link';

type OnboardingStep = 'identity' | 'connect' | 'trainer';

export default function OnboardingPage() {
    const router = useRouter();
    const params = useParams();
    const { tenant } = useTenant();
    const { isDark, toggleTheme } = useTheme();
    const [currentStep, setCurrentStep] = useState<OnboardingStep>('connect');

    const tenantSlug = params && typeof params.tenant === 'string' ? params.tenant : '';
    const businessName = tenant?.business_name || tenantSlug || 'Business';

    const handleStepClick = (step: OnboardingStep) => {
        // Prevent going back to identity
        if (step === 'identity') return;
        setCurrentStep(step);
    };

    const handleConnectNext = () => {
        setCurrentStep('trainer');
    };

    const handleTrainerComplete = () => {
        router.push(`/${tenantSlug}/dashboard`);
    };

    return (
        <div className="h-screen w-full bg-background flex flex-col relative overflow-hidden transition-colors duration-300">
            
            {/* Background decoration (consistent with Signup) */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-primary-500/5 rounded-full blur-[100px]"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-500/5 rounded-full blur-[100px]"></div>
            </div>

            <div className="relative z-10 w-full flex-none">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 md:px-8 md:py-6 relative z-50">
                    {/* Back Button (only active if not on first step of this page) */}
                    <div className={currentStep === 'connect' ? 'opacity-0 pointer-events-none' : ''}>
                         <button
                            onClick={() => setCurrentStep('connect')}
                            className="p-2 -ml-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors bg-background/50 backdrop-blur-sm"
                            aria-label="Go back"
                        >
                            <ArrowLeft size={20} />
                        </button>
                    </div>

                    {/* Centered Logo */}
                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none select-none">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/20">
                            <Sparkles className="w-4 h-4 text-white" />
                        </div>
                        <span className="font-bold text-lg tracking-tight text-foreground">Ava</span>
                    </div>

                    {/* Theme Toggle */}
                    <button
                        onClick={toggleTheme}
                        className="p-2 -mr-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors bg-background/50 backdrop-blur-sm"
                        aria-label="Toggle theme"
                    >
                        {isDark ? <Sun size={20} /> : <Moon size={20} />}
                    </button>
                </div>
            </div>

            {/* Progress Bar */}
            <div className="relative z-10 w-full px-4">
                <ProgressBar currentStep={currentStep} onStepClick={handleStepClick} />
            </div>

            {/* Main Content Area */}
            <div className="flex-1 relative z-10 min-h-0 overflow-hidden flex flex-col">
                {currentStep === 'connect' && (
                    <Connect 
                        isActive={true} 
                        onNext={handleConnectNext} 
                    />
                )}
                
                {currentStep === 'trainer' && (
                    <Trainer 
                        isActive={true} 
                        onComplete={handleTrainerComplete} 
                        businessName={businessName}
                    />
                )}
            </div>
        </div>
    );
}
