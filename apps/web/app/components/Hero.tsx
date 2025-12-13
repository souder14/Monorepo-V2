'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const Hero: React.FC = () => {
    return (
        <section className="relative pt-32 pb-20 md:pt-48 md:pb-32 px-4 max-w-7xl mx-auto w-full flex flex-col items-center text-center overflow-hidden">

            {/* Grid Pattern */}
            <div className="absolute inset-0 bg-grid opacity-[0.04] dark:opacity-[0.08] [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)] pointer-events-none"></div>

            {/* Background Dots for Hero Area */}
            <div className="absolute top-0 inset-x-0 h-full bg-dots opacity-[0.15] dark:opacity-[0.2] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)] pointer-events-none"></div>

            {/* Badge */}
            <div className="animate-slide-up opacity-0 [animation-delay:100ms] inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-500/10 border border-primary-500/20 text-xs font-bold uppercase tracking-wide text-primary-600 dark:text-primary-300 mb-8 hover:bg-primary-500/20 transition-colors cursor-pointer backdrop-blur-sm z-10">
                <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary-500"></span>
                </span>
                New: Voice AI for Phone Calls
            </div>

            {/* Headline */}
            <h1 className="animate-slide-up opacity-0 [animation-delay:200ms] relative z-10 text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight text-foreground mb-6">
                Book clients while <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-600 via-primary-400 to-purple-600 dark:from-primary-400 dark:via-primary-200 dark:to-purple-400">
                    you sleep.
                </span>
            </h1>

            {/* Subheadline */}
            <p className="animate-slide-up opacity-0 [animation-delay:300ms] relative z-10 text-lg md:text-xl text-muted-foreground max-w-2xl mb-10 leading-relaxed">
                The AI receptionist that answers every call, text, and DM instantly. Stop playing phone tag and fill your calendar 24/7.
            </p>

            {/* CTA Buttons */}
            <div className="animate-slide-up opacity-0 [animation-delay:400ms] relative z-10 flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto mb-16">
                <Link
                    href="/signup"
                    className="group relative px-8 py-4 bg-primary-600 hover:bg-primary-500 text-white rounded-full font-bold transition-all hover:scale-105 active:scale-95 shadow-[0_0_40px_-10px_rgba(14,165,233,0.5)]"
                >
                    <span className="flex items-center gap-2">
                        Start Free Trial
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </span>
                </Link>
                <button className="px-8 py-4 bg-card/80 hover:bg-muted/80 backdrop-blur-md border border-border text-foreground rounded-full font-semibold transition-all hover:scale-105 active:scale-95 shadow-sm">
                    View Demo
                </button>
            </div>

            {/* Social Proof */}
            <div className="mt-16 pt-10 border-t border-border w-full relative">
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-border to-transparent"></div>
                <p className="text-sm text-muted-foreground mb-6 uppercase tracking-widest font-semibold">Trusted by 2,000+ Modern Salons & Spas</p>
                <div className="flex flex-wrap justify-center gap-x-12 gap-y-8 opacity-50 grayscale hover:grayscale-0 transition-all duration-500">
                    {['Luxe Salon', 'BarberKing', 'MedSpa One', 'Glow Studios', 'The Cut'].map((logo) => (
                        <span key={logo} className="text-xl font-bold font-sans text-foreground/80 hover:text-foreground cursor-default">{logo}</span>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default Hero;
