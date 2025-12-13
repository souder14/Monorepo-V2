'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Identity from '@/components/onboarding/Identity';
import { ArrowLeft, Sparkles, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/components/providers/ThemeProvider';

export default function SignupPage() {
    const router = useRouter();
    const { isDark, toggleTheme } = useTheme();

    const handleSignupSuccess = (data: { businessName: string; slug: string }) => {
        // Redirect to onboarding immediately after signup
        router.push(`/${data.slug}/onboarding`);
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

            {/* Main Content Area */}
            <div className="flex-1 relative z-10 min-h-0 overflow-hidden flex flex-col justify-center">
                <div className="w-full h-full flex items-center justify-center p-4">
                    <Identity
                        isActive={true}
                        onNext={handleSignupSuccess}
                        initialData={{ businessName: '' }}
                    />
                </div>
            </div>
        </div>
    );
}