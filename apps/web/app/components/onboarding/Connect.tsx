'use client';

import React, { useState } from 'react';
import { Sparkles, Instagram, Loader2, CheckCircle2, CreditCard, Calendar, ArrowRight } from 'lucide-react';

interface ConnectProps {
    isActive: boolean;
    onNext: () => void;
}

type ConnectStep = 'instagram' | 'stripe' | 'calendar';

const Connect: React.FC<ConnectProps> = ({ isActive, onNext }) => {
    const [step, setStep] = useState<ConnectStep>('instagram');
    const [isConnecting, setIsConnecting] = useState(false);

    const steps: ConnectStep[] = ['instagram', 'stripe', 'calendar'];
    const activeIndex = steps.indexOf(step);

    const handleConnect = (nextStep: ConnectStep | 'finish') => {
        setIsConnecting(true);
        setTimeout(() => {
            setIsConnecting(false);
            if (nextStep === 'finish') {
                onNext();
            } else {
                setStep(nextStep);
            }
        }, 1500);
    };

    const handleSkip = (nextStep: ConnectStep | 'finish') => {
        if (nextStep === 'finish') {
            onNext();
        } else {
            setStep(nextStep);
        }
    };

    return (
        <div className="w-full h-full relative overflow-hidden flex flex-col">
            <div
                className="flex h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]"
                style={{ transform: `translateX(-${activeIndex * 100}%)` }}
            >
                {/* Step 1: Instagram */}
                <div className="w-full h-full flex-shrink-0">
                    <ConnectStepView
                        title="Let's connect your inbox."
                        desc="Ava needs permission to read messages to book clients for you automatically."
                        icon={<Instagram className="w-10 h-10 md:w-12 md:h-12 text-white" />}
                        iconBg="bg-gradient-to-br from-purple-500 via-pink-500 to-orange-500 shadow-pink-500/30"
                        buttonText="Connect Instagram Business"
                        buttonIcon={<Instagram className="w-6 h-6" />}
                        buttonBg="bg-[#0095F6] hover:bg-[#0085d6] shadow-blue-500/20"
                        privacyText="We only access what's strictly necessary to reply to booking inquiries."
                        onConnect={() => handleConnect('stripe')}
                        onSkip={() => handleSkip('stripe')}
                        isConnecting={isConnecting && step === 'instagram'}
                    />
                </div>

                {/* Step 2: Stripe */}
                <div className="w-full h-full flex-shrink-0">
                    <ConnectStepView
                        title="Setup payments."
                        desc="Connect Stripe to accept deposits, sell products, and protect against no-shows."
                        icon={<CreditCard className="w-10 h-10 md:w-12 md:h-12 text-white" />}
                        iconBg="bg-[#635BFF] shadow-indigo-500/30"
                        buttonText="Connect Stripe"
                        buttonIcon={<CreditCard className="w-6 h-6 text-white" />}
                        buttonBg="bg-[#635BFF] hover:bg-[#5851E1] shadow-indigo-500/20 text-white"
                        privacyText="Secure payments powered by Stripe Connect. We never store your card info."
                        onConnect={() => handleConnect('calendar')}
                        onSkip={() => handleSkip('calendar')}
                        isConnecting={isConnecting && step === 'stripe'}
                    />
                </div>

                {/* Step 3: Calendar */}
                <div className="w-full h-full flex-shrink-0">
                    <ConnectStepView
                        title="Sync your schedule."
                        desc="Connect Google Calendar so Ava knows when you're busy and avoids double bookings."
                        icon={<Calendar className="w-10 h-10 md:w-12 md:h-12 text-white" />}
                        iconBg="bg-gradient-to-br from-blue-500 to-cyan-500 shadow-blue-500/30"
                        buttonText="Connect Google Calendar"
                        buttonIcon={<Calendar className="w-6 h-6" />}
                        buttonBg="bg-blue-600 hover:bg-blue-500 shadow-blue-500/20"
                        privacyText="Ava only reads your free/busy status to book appointments."
                        onConnect={() => handleConnect('finish')}
                        onSkip={() => handleSkip('finish')}
                        isConnecting={isConnecting && step === 'calendar'}
                    />
                </div>
            </div>
        </div>
    );
};

interface ConnectStepViewProps {
    title: string;
    desc: string;
    icon: React.ReactNode;
    iconBg: string;
    buttonText: string;
    buttonIcon: React.ReactNode;
    buttonBg: string;
    privacyText: string;
    onConnect: () => void;
    onSkip: () => void;
    isConnecting: boolean;
}

const ConnectStepView: React.FC<ConnectStepViewProps> = ({
    title, desc, icon, iconBg, buttonText, buttonIcon, buttonBg, privacyText, onConnect, onSkip, isConnecting
}) => {
    return (
        <div className="flex flex-col items-center justify-center p-6 w-full max-w-lg mx-auto h-full overflow-y-auto no-scrollbar">
            <div className="w-full text-center space-y-12 my-auto">
                <div className="space-y-4">
                    <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight">
                        {title}
                    </h1>
                    <p className="text-muted-foreground text-lg leading-relaxed max-w-md mx-auto">
                        {desc}
                    </p>
                </div>

                {/* Visualization */}
                <div className="relative flex items-center justify-center h-32 md:h-40">
                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 md:w-40 h-0.5 border-t-2 border-dashed border-border/60"></div>

                    <div className="relative z-10 w-20 h-20 md:w-24 md:h-24 rounded-3xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-2xl shadow-primary-500/30 ring-4 ring-background">
                        <Sparkles className="w-10 h-10 md:w-12 md:h-12 text-white" />
                        <div className="absolute -bottom-2 -right-2 bg-green-500 text-white p-1.5 rounded-full border-4 border-background shadow-sm">
                            <CheckCircle2 size={14} strokeWidth={3} />
                        </div>
                    </div>

                    <div className="w-12 md:w-24"></div>

                    <div className={`relative z-10 w-20 h-20 md:w-24 md:h-24 rounded-3xl flex items-center justify-center shadow-2xl ring-4 ring-background transition-colors duration-500 ${iconBg}`}>
                        {icon}
                    </div>
                </div>

                <div className="pt-4 space-y-6">
                    <button
                        onClick={onConnect}
                        disabled={isConnecting}
                        className={`w-full py-4 rounded-xl text-white font-bold text-lg shadow-xl transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-3 disabled:opacity-70 disabled:scale-100 ${buttonBg}`}
                    >
                        {isConnecting ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                Connecting...
                            </>
                        ) : (
                            <>
                                {buttonIcon}
                                {buttonText}
                            </>
                        )}
                    </button>

                    <div className="bg-muted/30 rounded-xl p-4 border border-border/50">
                        <p className="text-xs text-muted-foreground leading-relaxed">
                            <span className="font-bold text-foreground">Privacy First:</span> {privacyText}
                        </p>
                    </div>

                    <button
                        onClick={onSkip}
                        disabled={isConnecting}
                        className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 mx-auto disabled:opacity-50"
                    >
                        Skip for now <ArrowRight size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Connect;
