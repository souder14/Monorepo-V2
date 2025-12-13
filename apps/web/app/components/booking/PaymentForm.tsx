'use client';

import React, { useState } from 'react';
import { CreditCard, Lock, ShieldCheck } from 'lucide-react';

interface PaymentFormProps {
    totalAmount: number;
    onBack: () => void;
    onComplete: (input: { fullName: string; email: string; phone: string }) => Promise<void>;
    onApplyDiscount: (code: string) => Promise<boolean>;
}

export function PaymentForm({ totalAmount, onBack, onComplete, onApplyDiscount: _onApplyDiscount }: PaymentFormProps) {
    const [cardNumber, setCardNumber] = useState('');
    const [expiry, setExpiry] = useState('');
    const [cvc, setCvc] = useState('');
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);

    // Format card number with spaces
    const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        let value = e.target.value.replace(/\D/g, '');
        if (value.length > 16) value = value.slice(0, 16);
        const formatted = value.replace(/(\d{4})(?=\d)/g, '$1 ');
        setCardNumber(formatted);
    };

    // Format expiry date as MM/YY
    const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        let value = e.target.value.replace(/\D/g, '');
        if (value.length > 4) value = value.slice(0, 4);
        if (value.length >= 2) {
            value = value.slice(0, 2) + '/' + value.slice(2);
        }
        setExpiry(value);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsProcessing(true);

        try {
            await onComplete({ fullName, email, phone });
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="w-full h-full flex flex-col p-6 animate-in fade-in slide-in-from-right-4 duration-300">
            <h2 className="text-xl font-bold mb-1">Payment Details</h2>
            <p className="text-sm text-muted-foreground mb-6">Complete your booking securely.</p>

            <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">

                {/* Scrollable Inputs Area */}
                <div className="flex-1 overflow-y-auto pr-2 -mr-2 space-y-6">
                    {/* Card Input Group */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-xs font-medium text-foreground ml-1">Full Name</label>
                            <input
                                type="text"
                                placeholder="John Doe"
                                className="w-full h-11 px-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-medium text-foreground ml-1">Email</label>
                            <input
                                type="email"
                                placeholder="you@example.com"
                                className="w-full h-11 px-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-medium text-foreground ml-1">Phone</label>
                            <input
                                type="tel"
                                placeholder="(555) 555-5555"
                                className="w-full h-11 px-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-medium text-foreground ml-1">Card Number</label>
                            <div className="relative">
                                <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                <input
                                    type="text"
                                    placeholder="0000 0000 0000 0000"
                                    className="w-full h-11 pl-10 pr-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm font-mono"
                                    value={cardNumber}
                                    onChange={handleCardNumberChange}
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-medium text-foreground ml-1">Expiry Date</label>
                            <input
                                type="text"
                                placeholder="MM/YY"
                                className="w-full h-11 px-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm text-center"
                                value={expiry}
                                onChange={handleExpiryChange}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-medium text-foreground ml-1">CVC / CVV</label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                                <input
                                    type="text"
                                    placeholder="123"
                                    maxLength={4}
                                    className="w-full h-11 pl-9 pr-3 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm text-center"
                                    value={cvc}
                                    onChange={(e) => setCvc(e.target.value.replace(/\D/g, ''))}
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    {/* Secure Badge */}
                    <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/30 p-3 rounded-xl border border-border/50 max-w-fit">
                        <ShieldCheck className="w-3.5 h-3.5 text-green-500" />
                        <span>Transactions are secure and encrypted.</span>
                    </div>
                </div>

                {/* Actions - Fixed at Bottom */}
                <div className="flex gap-3 pt-6 mt-auto border-t border-border/40">
                    <button
                        type="button"
                        onClick={onBack}
                        className="flex-1 h-12 border border-border rounded-xl text-sm font-medium hover:bg-muted transition-colors"
                    >
                        Back
                    </button>
                    <button
                        type="submit"
                        disabled={isProcessing}
                        className="flex-[2] h-12 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                    >
                        {isProcessing ? (
                            <>
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                Processing...
                            </>
                        ) : (
                            `Pay $${totalAmount.toFixed(2)}`
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
}
