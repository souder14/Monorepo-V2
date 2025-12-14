'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Sparkles, AlertCircle, CheckCircle2, Mail } from 'lucide-react';

const FORGOT_PASSWORD_TIMEOUT_MS = 15_000;

function safeJsonParse(text: string): unknown | null {
    try {
        return JSON.parse(text) as unknown;
    } catch {
        return null;
    }
}

async function safeReadJson(response: Response): Promise<unknown | null> {
    const text = await response.text().catch(() => '');
    const trimmed = text.trim();

    if (!trimmed) return null;

    const contentType = response.headers.get('content-type') ?? '';
    const looksLikeJson = trimmed.startsWith('{') || trimmed.startsWith('[');

    if (!contentType.includes('application/json') && !looksLikeJson) return null;

    return safeJsonParse(trimmed);
}

function getErrorMessage(data: unknown): string | null {
    if (!data || typeof data !== 'object') return null;

    const record = data as Record<string, unknown>;
    const raw = record.error ?? record.message;

    return typeof raw === 'string' && raw.trim() ? raw : null;
}

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) {
            setError('Please enter your email address');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            // Call real API endpoint (Requirement 4.1)
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), FORGOT_PASSWORD_TIMEOUT_MS);

            const response = await fetch('/api/auth/forgot-password', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ email }),
                signal: controller.signal,
            }).finally(() => clearTimeout(timeoutId));

            const data = await safeReadJson(response);

            if (!response.ok) {
                throw new Error(getErrorMessage(data) || `Failed to send reset email (${response.status})`);
            }

            // Always show success to prevent enumeration (Requirement 4.2)
            setSuccess(true);
        } catch (err: unknown) {
            console.error(err);

            const errorName =
                typeof err === 'object' && err !== null && 'name' in err ? (err as { name?: unknown }).name : null;

            if (errorName === 'AbortError') {
                setError('Request timed out. Please try again.');
            } else {
                setError('Failed to send reset email. Please try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="h-screen w-full bg-background flex flex-col relative overflow-hidden">
            {/* Background decoration */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-primary-500/5 rounded-full blur-[100px]"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-500/5 rounded-full blur-[100px]"></div>
            </div>

            <div className="relative z-10 w-full flex-none">
                {/* Header */}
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

                    <div className="w-9"></div> {/* Spacer for balance */}
                </div>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center w-full px-4 relative z-10 overflow-y-auto">
                <div className="w-full max-w-md bg-card/50 backdrop-blur-xl border border-border/50 p-8 rounded-3xl shadow-2xl relative overflow-hidden animate-slide-up">
                    <div className="absolute inset-0 bg-noise opacity-10 pointer-events-none"></div>

                    <div className="relative z-10">
                        <div className="flex justify-center mb-6">
                            <div className="w-12 h-12 rounded-xl bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-600 dark:text-primary-400">
                                <Mail className="w-6 h-6" />
                            </div>
                        </div>

                        <h2 className="text-2xl font-bold text-center text-foreground mb-2">Reset Password</h2>
                        <p className="text-center text-muted-foreground mb-8">
                            Enter your email and we'll send you a link to reset your password.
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
                                        Check your email for the reset link. It may take a few minutes to arrive.
                                    </p>
                                </div>
                                <Link
                                    href="/login"
                                    className="block w-full py-3.5 rounded-xl bg-muted hover:bg-muted/80 text-foreground font-semibold transition-colors text-center"
                                >
                                    Back to Login
                                </Link>
                                <button
                                    onClick={() => setSuccess(false)}
                                    className="mt-4 text-sm text-primary-600 hover:text-primary-500"
                                >
                                    Try another email
                                </button>
                            </div>
                        ) : (
                            <form className="space-y-4" onSubmit={handleSubmit}>
                                <div>
                                    <label htmlFor="forgot-password-email" className="block text-sm font-medium text-foreground mb-1.5 ml-1">Email</label>
                                    <input
                                        id="forgot-password-email"
                                        type="email"
                                        placeholder="you@company.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        disabled={loading}
                                        className="w-full px-4 py-3 rounded-xl bg-background/50 border border-border focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none transition-all placeholder:text-muted-foreground/50 disabled:opacity-50 disabled:cursor-not-allowed"
                                        autoFocus
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full py-3.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-semibold shadow-lg shadow-primary-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading ? 'Sending Link...' : 'Send Reset Link'}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
