'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Sparkles, AlertCircle, CheckCircle2, Lock } from 'lucide-react';

export default function ResetPasswordPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams?.get('token') ?? null;

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [validatingToken, setValidatingToken] = useState(true);
    const [tokenValid, setTokenValid] = useState(false);

    useEffect(() => {
        // Validate token on mount (Requirement 4.3)
        const validateToken = () => {
            if (!token) {
                setError('Invalid or missing reset token');
            } else {
                // Token validation happens on submit, but we check it exists
                setTokenValid(true);
            }
            setValidatingToken(false);
        };

        validateToken();
    }, [token]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (password.length < 8) {
            setError('Password must be at least 8 characters');
            return;
        }

        if (!token) {
            setError('Invalid reset token');
            return;
        }

        setLoading(true);
        setError(null);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        try {
            // Call real API endpoint (Requirements 4.4, 4.5)
            const response = await fetch('/api/auth/reset-password', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ token, password }),
                signal: controller.signal,
            });

            clearTimeout(timeoutId);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to reset password');
            }

            setSuccess(true);
        } catch (err: unknown) {
            clearTimeout(timeoutId);
            if (err instanceof Error && err.name === 'AbortError') {
                setError('Request timed out. Please try again.');
            } else if (err instanceof Error) {
                console.error(err);
                setError(err.message || 'Failed to update password. Please try again.');
            } else {
                console.error(err);
                setError('Failed to update password. Please try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    if (validatingToken) {
        return (
            <div className="h-screen w-full bg-background flex items-center justify-center">
                <div className="animate-pulse flex flex-col items-center">
                    <div className="w-12 h-12 bg-primary-200 dark:bg-primary-900/50 rounded-full mb-4"></div>
                    <div className="h-4 w-48 bg-muted rounded"></div>
                </div>
            </div>
        );
    }

    if (!tokenValid) {
        return (
            <div className="h-screen w-full bg-background flex items-center justify-center">
                <div className="text-center">
                    <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl inline-flex items-center gap-3">
                        <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
                        <p className="text-sm text-red-500">{error || 'Invalid reset link'}</p>
                    </div>
                    <Link
                        href="/auth/forgot-password"
                        className="block w-full py-3.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-semibold transition-colors text-center max-w-md mx-auto"
                    >
                        Request New Link
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-background flex flex-col relative overflow-hidden">
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-primary-500/5 rounded-full blur-[100px]"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-500/5 rounded-full blur-[100px]"></div>
            </div>

            <div className="relative z-10 w-full flex-none">
                <div className="flex items-center justify-between px-6 py-4 md:px-8 md:py-6 relative z-50">
                    <Link
                        href="/login"
                        className="p-2 -ml-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors bg-background/50 backdrop-blur-sm"
                        aria-label="Back to login"
                    >
                        <ArrowLeft size={20} />
                    </Link>

                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none select-none">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/20">
                            <Sparkles className="w-4 h-4 text-white" />
                        </div>
                        <span className="font-bold text-lg tracking-tight text-foreground">Ava</span>
                    </div>

                    <div className="w-9"></div>
                </div>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center w-full px-4 relative z-10 overflow-y-auto">
                <div className="w-full max-w-md bg-card/50 backdrop-blur-xl border border-border/50 p-8 rounded-3xl shadow-2xl relative overflow-hidden animate-slide-up">
                    <div className="absolute inset-0 bg-noise opacity-10 pointer-events-none"></div>

                    <div className="relative z-10">
                        <div className="flex justify-center mb-6">
                            <div className="w-12 h-12 rounded-xl bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-600 dark:text-primary-400">
                                <Lock className="w-6 h-6" />
                            </div>
                        </div>

                        <h2 className="text-2xl font-bold text-center text-foreground mb-2">Set New Password</h2>
                        <p className="text-center text-muted-foreground mb-8">
                            Your new password must be different from previously used passwords.
                        </p>

                        {error && (
                            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3">
                                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
                                <p className="text-sm text-red-500">{error}</p>
                            </div>
                        )}

                        {success ? (
                            <div className="text-center">
                                <div className="mb-6 p-4 bg-green-500/10 border border-green-500/20 rounded-xl flex items-center gap-3">
                                    <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                                    <p className="text-sm text-green-500 text-left">
                                        Your password has been successfully reset.
                                    </p>
                                </div>
                                <Link
                                    href="/login"
                                    className="block w-full py-3.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-semibold shadow-lg shadow-primary-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] text-center"
                                >
                                    Log In with New Password
                                </Link>
                            </div>
                        ) : (
                            <form className="space-y-4" onSubmit={handleSubmit}>
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1.5 ml-1">New Password</label>
                                    <input
                                        type="password"
                                        placeholder="••••••••"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        disabled={loading}
                                        className="w-full px-4 py-3 rounded-xl bg-background/50 border border-border focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none transition-all placeholder:text-muted-foreground/50 disabled:opacity-50 disabled:cursor-not-allowed"
                                        autoFocus
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1.5 ml-1">Confirm Password</label>
                                    <input
                                        type="password"
                                        placeholder="••••••••"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        disabled={loading}
                                        className="w-full px-4 py-3 rounded-xl bg-background/50 border border-border focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none transition-all placeholder:text-muted-foreground/50 disabled:opacity-50 disabled:cursor-not-allowed"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full py-3.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-semibold shadow-lg shadow-primary-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading ? 'Updating...' : 'Reset Password'}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
