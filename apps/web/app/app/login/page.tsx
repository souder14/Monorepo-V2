'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles, ArrowLeft, Sun, Moon, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useTheme } from '@/components/providers/ThemeProvider';

export default function LoginPage() {
    const router = useRouter();
    const { isDark, toggleTheme } = useTheme();

    // Form state
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            // Mock sign in delay
            await new Promise(resolve => setTimeout(resolve, 800));
            // Always redirect to dashboard for demo
            router.push(`/demo-salon/dashboard`);
        } catch (err: any) {
            console.error('Login error:', err);
            setError(err.message || 'An unexpected error occurred. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="h-screen w-full bg-background flex flex-col relative overflow-hidden transition-colors duration-300">

            {/* Background decoration */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-primary-500/5 rounded-full blur-[100px]"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-500/5 rounded-full blur-[100px]"></div>
            </div>

            <div className="relative z-10 w-full flex-none">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 md:px-8 md:py-6 relative z-50">
                    {/* Back Button */}
                    <Link
                        href="/"
                        className="p-2 -ml-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors bg-background/50 backdrop-blur-sm"
                        aria-label="Go back"
                    >
                        <ArrowLeft size={20} />
                    </Link>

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

            <div className="flex-1 flex flex-col items-center justify-center w-full px-4 relative z-10 overflow-y-auto">
                <div className="w-full max-w-md bg-card/50 backdrop-blur-xl border border-border/50 p-8 rounded-3xl shadow-2xl relative overflow-hidden animate-slide-up">
                    {/* Decorative noise */}
                    <div className="absolute inset-0 bg-noise opacity-10 pointer-events-none"></div>

                    <div className="relative z-10">
                        <div className="flex justify-center mb-8">
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/20">
                                <Sparkles className="w-6 h-6 text-white" />
                            </div>
                        </div>

                        <h2 className="text-2xl font-bold text-center text-foreground mb-2">Welcome back</h2>
                        <p className="text-center text-muted-foreground mb-8">Sign in to manage your bookings</p>

                        {/* Error Display */}
                        {error && (
                            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex flex-col gap-2">
                                <div className="flex items-center gap-3">
                                    <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
                                    <p className="text-sm text-red-500">{error}</p>
                                </div>
                            </div>
                        )}

                        <form className="space-y-4" onSubmit={handleSubmit}>
                            <div>
                                <label className="block text-sm font-medium text-foreground mb-1.5 ml-1">Email</label>
                                <input
                                    type="email"
                                    placeholder="you@company.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    disabled={loading}
                                    className="w-full px-4 py-3 rounded-xl bg-background/50 border border-border focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none transition-all placeholder:text-muted-foreground/50 disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                            </div>

                            <div>
                                <div className="flex justify-between items-center mb-1.5 ml-1">
                                    <label className="block text-sm font-medium text-foreground">Password</label>
                                    <Link href="/auth/forgot-password" className="text-xs text-primary-600 hover:text-primary-500 font-medium">Forgot?</Link>
                                </div>
                                <input
                                    type="password"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    disabled={loading}
                                    className="w-full px-4 py-3 rounded-xl bg-background/50 border border-border focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none transition-all placeholder:text-muted-foreground/50 disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-semibold shadow-lg shadow-primary-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] mt-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                            >
                                {loading ? 'Signing in...' : 'Sign In'}
                            </button>
                        </form>

                        {/* Demo credentials info */}
                        <div className="mt-6 p-4 bg-muted/30 rounded-xl border border-border/30">
                            <p className="text-xs text-muted-foreground font-semibold mb-2">Demo Credentials:</p>
                            <p className="text-xs text-muted-foreground/70">Email: admin@demo-salon.com</p>
                            <p className="text-xs text-muted-foreground/70">Password: admin123</p>
                        </div>

                        <div className="mt-8 pt-6 border-t border-border/50 text-center">
                            <p className="text-sm text-muted-foreground">
                                Don&apos;t have an account?{' '}
                                <Link
                                    href="/signup"
                                    className="text-primary-600 hover:text-primary-500 font-semibold transition-colors"
                                >
                                    Start Free Trial
                                </Link>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}