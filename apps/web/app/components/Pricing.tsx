'use client';

import React from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';

const PricingCard: React.FC<{
    tier: string;
    price: string;
    features: string[];
    recommended?: boolean;
}> = ({ tier, price, features, recommended = false }) => (
    <div className={`relative flex flex-col p-8 rounded-3xl border transition-all duration-300 group cursor-pointer ${recommended
            ? 'bg-card border-primary-500 shadow-2xl shadow-primary-500/10 z-10 md:scale-105 hover:scale-[1.07] hover:shadow-primary-500/25'
            : 'bg-card/50 border-border hover:border-primary-500/50 hover:bg-card hover:scale-105 hover:shadow-xl'
        }`}>
        {/* Card Noise */}
        <div className="absolute inset-0 bg-noise opacity-10 pointer-events-none rounded-3xl"></div>

        {recommended && (
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-primary-600 text-white text-xs font-bold uppercase tracking-wide rounded-full shadow-lg z-20 whitespace-nowrap">
                Most Popular
            </div>
        )}
        <div className="relative z-10 mb-8">
            <h3 className="text-lg font-medium text-muted-foreground mb-2">{tier}</h3>
            <div className="flex items-baseline gap-1">
                <span className="text-4xl font-bold text-foreground transition-colors group-hover:text-primary-600 dark:group-hover:text-primary-400">{price}</span>
                <span className="text-muted-foreground">/mo</span>
            </div>
        </div>
        <ul className="relative z-10 flex-1 space-y-4 mb-8">
            {features.map((feat, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-foreground/80">
                    <Check size={18} className="text-primary-500 shrink-0 mt-0.5" />
                    {feat}
                </li>
            ))}
        </ul>
        <Link
            href="/signup"
            className={`relative z-10 w-full py-3 rounded-xl font-bold transition-all text-center ${recommended
                    ? 'bg-primary-600 hover:bg-primary-500 text-white shadow-lg shadow-primary-500/25'
                    : 'bg-black/5 dark:bg-white/10 hover:bg-primary-600 hover:text-white text-foreground'
                }`}>
            Start Free Trial
        </Link>
    </div>
);

const Pricing: React.FC = () => {
    return (
        <section id="pricing" className="py-24 px-4 max-w-7xl mx-auto w-full relative">
            {/* Section Background Texture */}
            <div className="absolute inset-0 bg-dots opacity-[0.1] pointer-events-none [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]"></div>

            <div className="text-center mb-16 relative z-10">
                <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-4">
                    Simple, transparent pricing.
                </h2>
                <p className="text-muted-foreground max-w-xl mx-auto">
                    Start for free. Scale when you&apos;re ready. No hidden fees.
                </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 items-center max-w-6xl mx-auto relative z-10">
                <PricingCard
                    tier="Starter"
                    price="$39"
                    features={[
                        "1 Staff Calendar",
                        "1 SMS Number & IG Account",
                        "300 bookings/mo",
                        "Client Portal",
                        "Daily Briefing"
                    ]}
                />
                <PricingCard
                    tier="Growth"
                    price="$99"
                    features={[
                        "3 Staff Calendars",
                        "3 IG Accounts",
                        "Smart Waitlist",
                        "SMS Campaigns",
                        "Custom Domain",
                        "Smart Upsells"
                    ]}
                    recommended={true}
                />
                <PricingCard
                    tier="Scale"
                    price="$299"
                    features={[
                        "10 Staff Calendars",
                        "No-Show Protection",
                        "Loyalty System",
                        "Last-minute Deals",
                        "Dedicated Account Manager",
                        "Advanced Analytics"
                    ]}
                />
            </div>
        </section>
    );
};

export default Pricing;
