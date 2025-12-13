'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Send, Lock, CreditCard, ChevronRight, Loader2 } from 'lucide-react';
import { parseHours, parseServices, DaySchedule, ServiceItem } from '@/lib/genai';
import { ScheduleReview } from './widgets/ScheduleReview';
import { ServiceReview } from './widgets/ServiceReview';

interface TrainerProps {
    isActive: boolean;
    onComplete: () => void;
    businessName: string;
}

type MessageType = 'text' | 'system' | 'verify_modal' | 'schedule_review' | 'service_review' | 'deposit_choice' | 'card';

type Message = {
    id: string;
    sender: 'ai' | 'user';
    text?: string;
    type: MessageType;
    payload?: any;
};

type Step = 'init' | 'phone_wait' | 'phone_verify' | 'hours_wait' | 'hours_confirm' | 'service_wait' | 'service_confirm' | 'deposit_wait' | 'bank_wait' | 'done';

const Trainer: React.FC<TrainerProps> = ({ isActive, onComplete, businessName }) => {
    // Mock auth state
    const user = { id: 'mock-auth-user-id' };
    const tenant = { id: 'mock-tenant-id' };
    const tenantUser = { tenant_id: 'mock-tenant-id' };
    const tenantId = tenant?.id ?? tenantUser?.tenant_id ?? null;

    const [messages, setMessages] = useState<Message[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [step, setStep] = useState<Step>('init');
    const [isTyping, setIsTyping] = useState(false);

    // Auth & Verify State
    const [showVerifyModal, setShowVerifyModal] = useState(false);
    const [verifyCode, setVerifyCode] = useState(['', '', '', '']);
    const [phoneNumber, setPhoneNumber] = useState('');

    // Data State
    const [schedule, setSchedule] = useState<DaySchedule[]>([]);
    const [services, setServices] = useState<ServiceItem[]>([]);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const hasInitialized = useRef(false);

    // --- Auto Scroll ---
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isTyping, showVerifyModal, step]);

    // --- Focus Input ---
    useEffect(() => {
        if (isActive && !['phone_verify', 'hours_confirm', 'service_confirm', 'deposit_wait', 'bank_wait', 'done'].includes(step)) {
            setTimeout(() => inputRef.current?.focus(), 500);
        }
    }, [step, isActive]);

    // --- Helpers ---
    const addAiMessage = (text: string, type: MessageType = 'text', payload?: any, delay = 1000) => {
        setIsTyping(true);
        setTimeout(() => {
            setIsTyping(false);
            setMessages(prev => [...prev, { id: Date.now().toString(), sender: 'ai', text, type, payload }]);
        }, delay);
    };

    const addUserMessage = (text: string) => {
        setMessages(prev => [...prev, { id: Date.now().toString(), sender: 'user', text, type: 'text' }]);
    };

    const upsertOnboarding = async (patch: Record<string, any>) => {
        if (!tenantId) {
            throw new Error('Missing tenant context (tenantId)');
        }
        // Mock upsert
        await new Promise(r => setTimeout(r, 500));
        console.log('Mock: Upserting onboarding', patch);
    };

    const updateUserPhone = async (phone: string) => {
        // Mock update
        await new Promise(r => setTimeout(r, 500));
        console.log('Mock: Updating user phone', phone);
    };

    const syncTenantAvailability = async (confirmedSchedule: DaySchedule[]) => {
        if (!tenantId) return;
        // Mock sync
        await new Promise(r => setTimeout(r, 500));
        console.log('Mock: Syncing availability', confirmedSchedule);
    };

    const syncTenantServices = async (confirmedServices: ServiceItem[]) => {
        if (!tenantId) return;
        // Mock sync
        await new Promise(r => setTimeout(r, 500));
        console.log('Mock: Syncing services', confirmedServices);
    };

    const applyDepositPreferenceToServices = async (enable: boolean) => {
        if (!tenantId) return;
        // Mock update
        await new Promise(r => setTimeout(r, 500));
        console.log('Mock: Updating deposit preference', enable);
    };

    const markStripeConnected = async () => {
        if (!tenantId) return;
        // Mock update
        await new Promise(r => setTimeout(r, 500));
        console.log('Mock: Marking Stripe connected');
    };

    // --- Flow Logic ---

    // 1. Init
    useEffect(() => {
        if (isActive && !hasInitialized.current) {
            hasInitialized.current = true;
            addAiMessage(`Hi! I'm Ava, your AI business assistant. 🤖\n\nI'm here to help you grow ${businessName} by handling your bookings automatically.\n\nTo do that, I need to learn a few things about your business first.\n\nWhat is your mobile number? I'll use it to text you urgent updates.`);
            setStep('phone_wait');
        }
    }, [isActive, businessName]);

    // 2. Handle User Input
    const handleSend = async () => {
        if (!inputValue.trim()) return;
        const text = inputValue.trim();
        setInputValue('');
        addUserMessage(text);

        // State Machine
        if (step === 'phone_wait') {
            setPhoneNumber(text);
            setIsTyping(true);
            // Simulate Backend: Start Auth
            setTimeout(() => {
                setIsTyping(false);
                setShowVerifyModal(true);
                setStep('phone_verify');
            }, 1000);
        }

        else if (step === 'hours_wait') {
            setIsTyping(true);
            try {
                // Generative AI Parse
                const parsedSchedule = await parseHours(text);

                if (parsedSchedule) {
                    setSchedule(parsedSchedule);
                    setIsTyping(false);
                    addAiMessage("Here is the schedule I understood. Please review it:", 'schedule_review', parsedSchedule, 500);
                    setStep('hours_confirm');
                } else {
                    setIsTyping(false);
                    addAiMessage("I had a little trouble understanding that. Could you try saying it like '9am to 5pm on weekdays, closed weekends'?");
                }
            } catch (e) {
                console.error(e);
                setIsTyping(false);
                addAiMessage("Oops, my brain froze. Try again?");
            }
        }

        else if (step === 'service_wait') {
            setIsTyping(true);
            try {
                const parsedServices = await parseServices(text);
                if (parsedServices) {
                    setServices(parsedServices);
                    setIsTyping(false);
                    addAiMessage("I've drafted your menu. How does this look?", 'service_review', parsedServices, 500);
                    setStep('service_confirm');
                } else {
                    setIsTyping(false);
                    addAiMessage("I couldn't quite catch the prices. Try listing them like 'Project X $500, Consultation $100'.");
                }
            } catch (e) {
                setIsTyping(false);
                addAiMessage("Something went wrong. Could you list your services again?");
            }
        }
    };

    // 3. Widget Handlers
    const handleVerifySubmit = async () => {
        // Simulate Backend: Confirm OTP
        // POST /auth/phone/confirm
        setShowVerifyModal(false);

        try {
            await updateUserPhone(phoneNumber);
        } catch (e) {
            console.error('Failed to persist phone number:', e);
            addAiMessage("I couldn't save your phone number yet — you can update it later in Settings.", 'system', undefined, 500);
        }

        addAiMessage("Number verified. ✅", 'system');
        setTimeout(() => {
            addAiMessage("What are your standard working hours? (e.g. '10am to 6pm everyday')");
            setStep('hours_wait');
        }, 800);
    };

    const handleScheduleConfirm = async (confirmedSchedule: DaySchedule[]) => {
        setSchedule(confirmedSchedule);

        try {
            await upsertOnboarding({ schedule: confirmedSchedule });
        } catch (e) {
            console.error('Failed to persist schedule:', e);
            addAiMessage("I couldn't save those hours yet. Please tap Confirm Schedule again.", 'system', undefined, 500);
            return;
        }

        try {
            await syncTenantAvailability(confirmedSchedule);
        } catch (e) {
            console.error('Failed to sync availability:', e);
        }

        // Advance
        addAiMessage("Schedule saved. 🗓️", 'system');
        setTimeout(() => {
            addAiMessage("Now, list your services and prices. (e.g. 'Style Cut $50, Color $120')");
            setStep('service_wait');
        }, 1000);
    };

    const handleServiceConfirm = async (confirmedServices: ServiceItem[]) => {
        setServices(confirmedServices);

        try {
            await upsertOnboarding({ services: confirmedServices });
        } catch (e) {
            console.error('Failed to persist services:', e);
            addAiMessage("I couldn't save your services yet. Please tap Confirm Menu again.", 'system', undefined, 500);
            return;
        }

        try {
            await syncTenantServices(confirmedServices);
        } catch (e) {
            console.error('Failed to sync services:', e);
        }

        // Advance
        addAiMessage("Services saved. ✨", 'system');
        setTimeout(() => {
            addAiMessage("Do you want to enable deposits to prevent no-shows?", 'text'); // Prompt question first
            setTimeout(() => {
                setMessages(prev => [...prev, { id: 'deposit_buttons', sender: 'ai', type: 'deposit_choice' }]);
                setStep('deposit_wait');
            }, 600);
        }, 1000);
    };

    const handleDepositResponse = async (enable: boolean) => {
        addUserMessage(enable ? "Yes, enable deposits." : "No, skip for now.");

        try {
            await upsertOnboarding({ deposits_enabled: enable });
        } catch (e) {
            console.error('Failed to persist deposit preference:', e);
        }

        try {
            await applyDepositPreferenceToServices(enable);
        } catch (e) {
            console.error('Failed to sync deposit preference:', e);
        }

        if (enable) {
            setTimeout(() => {
                addAiMessage("Smart choice. Tap below to link your bank account so you can get paid.", 'text');
                setTimeout(() => {
                    addAiMessage("Link Bank Account", 'card'); // Reusing 'card' for stripe
                    setStep('bank_wait');
                }, 500);
            }, 800);
        } else {
            finishSetup();
        }
    };

    const handleStripeConnect = () => {
        // Simulate Stripe Flow
        addAiMessage("Bank connected successfully. 💰", 'system');
        void markStripeConnected().catch((e) => console.error('Failed to mark Stripe connected:', e));
        finishSetup();
    };

    const finishSetup = () => {
        setTimeout(() => {
            addAiMessage("All set! I am now live and replying to your DMs.");
            setTimeout(async () => {
                addAiMessage("Taking you to your dashboard...", 'system');

                try {
                    await upsertOnboarding({ completed_at: new Date().toISOString() });
                } catch (e) {
                    console.error('Failed to mark onboarding complete:', e);
                }

                setTimeout(onComplete, 2500);
            }, 2000);
        }, 1000);
    };

    // --- Render ---
    return (
        <div className="flex-1 w-full h-full flex flex-col relative overflow-hidden bg-background">

            {/* Chat Stream */}
            <div className="flex-1 overflow-y-auto scroll-smooth overscroll-contain px-4 no-scrollbar">
                <div className="w-full max-w-2xl mx-auto py-6 space-y-6">

                    {/* Header */}
                    <div className="flex flex-col items-center justify-center py-8 text-center space-y-4 animate-fade-in">
                        <div className="relative">
                            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-2xl shadow-primary-500/30 ring-4 ring-background">
                                <Sparkles className="w-10 h-10 text-white" />
                            </div>
                            <div className="absolute -bottom-2 -right-2 bg-green-500 text-white px-2 py-0.5 rounded-full border-4 border-background text-[10px] font-bold shadow-sm">
                                ONLINE
                            </div>
                        </div>
                        <div>
                            <h3 className="font-bold text-foreground text-2xl">Ava Trainer</h3>
                            <p className="text-muted-foreground max-w-xs mx-auto">I&apos;m your AI assistant. I&apos;ll ask you a few questions to set up your business.</p>
                        </div>
                    </div>

                    {/* Messages */}
                    {messages.map((msg) => (
                        <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'} animate-slide-up`}>
                            {/* Text Bubble */}
                            {msg.type === 'text' && (
                                <div className={`max-w-[85%] sm:max-w-lg px-5 py-4 rounded-2xl text-sm leading-relaxed shadow-sm whitespace-pre-wrap ${msg.sender === 'user'
                                    ? 'bg-primary-600 text-white rounded-tr-sm'
                                    : 'bg-card border border-border text-foreground rounded-tl-sm'
                                    }`}>
                                    {msg.text}
                                </div>
                            )}

                            {/* System Message */}
                            {msg.type === 'system' && (
                                <div className="w-full flex justify-center my-2">
                                    <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5 px-3 py-1 rounded-lg border border-border bg-muted/20">
                                        {msg.text}
                                    </span>
                                </div>
                            )}

                            {/* Widgets */}
                            {msg.type === 'schedule_review' && (
                                <div className="w-full max-w-md">
                                    <ScheduleReview
                                        initialSchedule={msg.payload}
                                        onConfirm={handleScheduleConfirm}
                                    />
                                </div>
                            )}

                            {msg.type === 'service_review' && (
                                <div className="w-full max-w-md">
                                    <ServiceReview
                                        initialServices={msg.payload}
                                        onConfirm={handleServiceConfirm}
                                    />
                                </div>
                            )}

                            {msg.type === 'deposit_choice' && (
                                <div className="w-full max-w-sm flex gap-3">
                                    <button
                                        onClick={() => handleDepositResponse(true)}
                                        className="flex-1 bg-primary-600 hover:bg-primary-500 text-white py-3 rounded-xl text-sm font-bold shadow-lg shadow-primary-500/20 transition-all active:scale-95"
                                    >
                                        Yes
                                    </button>
                                    <button
                                        onClick={() => handleDepositResponse(false)}
                                        className="px-6 bg-card border border-border hover:bg-muted text-foreground py-3 rounded-xl text-sm font-medium transition-all active:scale-95"
                                    >
                                        Skip
                                    </button>
                                </div>
                            )}

                            {msg.type === 'card' && (
                                <button
                                    onClick={handleStripeConnect}
                                    className="w-full max-w-[280px] bg-background border border-border p-4 rounded-2xl shadow-sm hover:border-primary-500/50 hover:shadow-md transition-all text-left group"
                                >
                                    <div className="flex items-center gap-3 mb-3">
                                        <div className="p-2.5 bg-[#635BFF]/10 text-[#635BFF] rounded-xl">
                                            <CreditCard size={20} />
                                        </div>
                                        <div className="font-bold text-foreground">Stripe Connect</div>
                                    </div>
                                    <p className="text-xs text-muted-foreground mb-4 leading-relaxed">Securely link your bank account.</p>
                                    <div className="flex items-center justify-between text-xs font-bold text-primary-600 group-hover:underline bg-primary-50 dark:bg-primary-900/10 p-2 rounded-lg">
                                        Connect Now <ChevronRight size={14} />
                                    </div>
                                </button>
                            )}

                        </div>
                    ))}

                    {/* Typing Indicator */}
                    {isTyping && (
                        <div className="flex justify-start animate-fade-in">
                            <div className="bg-card border border-border px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-1.5">
                                <div className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                <div className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                <div className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce"></div>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} className="h-4" />
                </div>
            </div>

            {/* Input Bar */}
            <div className="shrink-0 pb-[env(safe-area-inset-bottom,20px)] pt-2 bg-gradient-to-t from-background via-background to-transparent z-20">
                <div className="w-full max-w-2xl mx-auto px-4">
                    <div className="relative flex items-end gap-2 bg-card border border-border rounded-3xl p-1.5 shadow-lg shadow-black/5">
                        <input
                            ref={inputRef}
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                            disabled={['phone_verify', 'hours_confirm', 'service_confirm', 'deposit_wait', 'bank_wait', 'done'].includes(step)}
                            placeholder={step === 'phone_wait' ? "Enter mobile number..." : "Type your answer..."}
                            className="flex-1 bg-transparent border-none rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-0 transition-all disabled:opacity-50 placeholder:text-muted-foreground/50"
                        />
                        <button
                            onClick={handleSend}
                            disabled={!inputValue.trim()}
                            className="p-3 bg-primary-600 hover:bg-primary-500 disabled:bg-muted disabled:text-muted-foreground text-white rounded-2xl shadow-md transition-all active:scale-95 shrink-0"
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Verify Modal (Overlay) */}
            {showVerifyModal && (
                <div className="absolute inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-card border border-border p-8 rounded-3xl shadow-2xl w-full max-w-sm animate-slide-up">
                        <div className="w-14 h-14 bg-primary-500/10 rounded-full flex items-center justify-center mx-auto mb-6 text-primary-600">
                            <Lock size={28} />
                        </div>
                        <h3 className="text-2xl font-bold text-center text-foreground mb-2">Verify Number</h3>
                        <p className="text-center text-muted-foreground text-sm mb-8">Enter the 4-digit code sent to {phoneNumber} to secure your account.</p>

                        <div className="flex justify-center gap-4 mb-8">
                            {verifyCode.map((digit, i) => (
                                <input
                                    key={i}
                                    type="text"
                                    maxLength={1}
                                    inputMode="numeric"
                                    value={digit}
                                    onChange={(e) => {
                                        const newCode = [...verifyCode];
                                        newCode[i] = e.target.value;
                                        setVerifyCode(newCode);
                                        if (e.target.value && i < 3) {
                                            const nextInput = document.getElementById(`code-${i + 1}`);
                                            nextInput?.focus();
                                        }
                                    }}
                                    id={`code-${i}`}
                                    autoFocus={i === 0}
                                    className="w-14 h-16 text-center text-2xl font-bold bg-muted/30 border border-border rounded-2xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all shadow-inner"
                                />
                            ))}
                        </div>

                        <button
                            onClick={handleVerifySubmit}
                            className="w-full py-4 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-2xl shadow-lg shadow-primary-500/20 transition-all active:scale-[0.98] mb-3"
                        >
                            Verify Account
                        </button>
                        <button
                            onClick={() => setShowVerifyModal(false)}
                            className="w-full py-3 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Trainer;
