'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const CTA: React.FC = () => {
    return (
        <section className="py-32 px-4 w-full">
            <div className="max-w-5xl mx-auto relative rounded-[3rem] overflow-hidden bg-gradient-to-b from-primary-900 to-black dark:to-card border border-primary-500/20 text-center px-6 py-20 shadow-2xl">

                {/* Noise Texture */}
                <div className="absolute inset-0 bg-noise opacity-20 pointer-events-none"></div>

                {/* Glow Effects */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[500px] h-[300px] bg-primary-500/20 blur-[100px] pointer-events-none"></div>

                <div className="relative z-10">
                    <h2 className="text-4xl md:text-6xl font-bold text-white mb-6">
                        Stop losing revenue today.
                    </h2>
                    <p className="text-lg text-primary-200 mb-10 max-w-2xl mx-auto">
                        Join 15,000+ owners reclaiming their time. Set up in 5 minutes.
                    </p>

                    <div className="flex flex-col sm:flex-row justify-center gap-4">
                        <Link
                            href="/signup"
                            className="px-8 py-4 bg-white text-primary-900 rounded-full font-bold text-lg hover:bg-gray-100 transition-transform hover:scale-105 active:scale-95 shadow-xl"
                        >
                            Start Free Trial
                        </Link>
                        <button className="group px-8 py-4 bg-transparent border border-white/20 text-white rounded-full font-semibold text-lg hover:bg-white/10 transition-all flex items-center justify-center gap-2">
                            Talk to Sales
                            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                        </button>
                    </div>

                    <p className="mt-8 text-sm text-gray-400">
                        No credit card required · Cancel anytime
                    </p>
                </div>
            </div>
        </section>
    );
};

export default CTA;
