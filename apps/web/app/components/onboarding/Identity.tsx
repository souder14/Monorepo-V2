'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { slugifyTenant } from '@/lib/tenant';

interface IdentityProps {
    isActive: boolean;
    onNext: (data: { businessName: string; slug: string }) => void;
    initialData?: { businessName: string };
}

const Identity: React.FC<IdentityProps> = ({ isActive, onNext, initialData }) => {
    const router = useRouter();
    const [businessName, setBusinessName] = useState(initialData?.businessName || '');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isActive) {
            const timer = setTimeout(() => {
                inputRef.current?.focus();
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [isActive]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!businessName || !email || !password) {
            setError('Please fill in all fields');
            return;
        }

        if (password.length < 8) {
            setError('Password must be at least 8 characters');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const slug = slugifyTenant(businessName);
            if (!slug) {
                throw new Error('Unable to generate a valid business slug. Please adjust your business name.');
            }

            // Create tenant and user via API
            const response = await fetch('/api/auth/signup', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    businessName,
                    slug,
                    email,
                    password,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to create account');
            }

            // Auto-login after successful signup (Requirement 1.5)
            // The API will have created the user, now we sign them in
            const { signIn } = await import('next-auth/react');
            const signInResult = await signIn('credentials', {
                email,
                password,
                redirect: false,
            });

            if (signInResult?.error) {
                throw new Error('Account created but login failed. Please try logging in manually.');
            }

            // Proceed to onboarding
            onNext({
                businessName,
                slug
            });

        } catch (err: any) {
            console.error('Signup error:', err);
            setError(err.message || 'An unexpected error occurred');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex-1 flex flex-col items-center justify-center w-full h-full px-6 overflow-y-auto no-scrollbar">
            <div className="w-full max-w-lg mx-auto space-y-8 my-auto">
                <div className="text-center space-y-3">
                    <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight">
                        Create your identity.
                    </h1>
                    <p className="text-muted-foreground text-base md:text-lg max-w-sm mx-auto">
                        Start your 7-day free trial. No credit card required.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    {error && (
                        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3">
                            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
                            <p className="text-sm text-red-500">{error}</p>
                        </div>
                    )}

                    <div className="space-y-1.5 group">
                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide ml-1 group-focus-within:text-primary-600 transition-colors">
                            Business Name
                        </label>
                        <input
                            ref={inputRef}
                            type="text"
                            value={businessName}
                            onChange={(e) => setBusinessName(e.target.value)}
                            placeholder="e.g. Fade Masters"
                            disabled={loading}
                            className="w-full px-4 py-3.5 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 outline-none transition-all text-lg font-medium placeholder:text-muted-foreground/40 disabled:opacity-50"
                        />
                    </div>

                    <div className="space-y-1.5 group">
                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide ml-1 group-focus-within:text-primary-600 transition-colors">
                            Email
                        </label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@company.com"
                            disabled={loading}
                            className="w-full px-4 py-3.5 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 outline-none transition-all text-lg font-medium placeholder:text-muted-foreground/40 disabled:opacity-50"
                        />
                    </div>

                    <div className="space-y-1.5 group">
                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide ml-1 group-focus-within:text-primary-600 transition-colors">
                            Password
                        </label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            disabled={loading}
                            className="w-full px-4 py-3.5 rounded-xl bg-muted/30 border border-border focus:bg-background focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 outline-none transition-all text-lg font-medium placeholder:text-muted-foreground/40 disabled:opacity-50"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-4 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-bold text-lg shadow-xl shadow-primary-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] mt-6 flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={24} className="animate-spin" />
                                <span>Creating Account...</span>
                            </>
                        ) : (
                            <>
                                <span className="truncate">
                                    Create {businessName ? businessName : 'Account'}
                                </span>
                                <ArrowRight size={20} className="shrink-0" />
                            </>
                        )}
                    </button>
                </form>

                <div className="text-center pt-2 pb-6">
                    <p className="text-sm text-muted-foreground">
                        Already have an account?{' '}
                        <button
                            type="button" // preventing submit
                            onClick={() => router.push('/login')}
                            className="text-foreground font-bold hover:text-primary-600 transition-colors"
                        >
                            Log in
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Identity;