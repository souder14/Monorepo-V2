import React from 'react';
import { Bot, ShoppingBag, CheckCircle2, Zap, Sparkles, Clock, AlertCircle, BarChart3 } from 'lucide-react';

// --- Visual Widgets ---

const AIReceptionistWidget = () => (
    <div className="relative w-full aspect-[4/3] rounded-2xl bg-gradient-to-br from-card to-muted/50 border border-border overflow-hidden shadow-2xl flex flex-col group">
        <div className="absolute inset-0 bg-dots opacity-[0.15] dark:opacity-[0.3]"></div>
        <div className="absolute inset-0 bg-noise opacity-10"></div>

        <div className="relative z-10 flex items-center justify-between px-6 py-4 border-b border-border bg-background/50 backdrop-blur-sm">
            <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500"></div>
                <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
            </div>
            <div className="text-xs font-medium text-muted-foreground uppercase tracking-widest">Smart Context Memory</div>
        </div>

        <div className="relative z-10 flex-1 p-6 space-y-6 overflow-hidden flex flex-col justify-center">
            <div className="flex justify-end">
                <div className="bg-primary-600 text-white px-5 py-3 rounded-2xl rounded-tr-sm shadow-lg max-w-[80%] text-sm">
                    <p>I need a touch-up ASAP. 💇‍♀️</p>
                </div>
            </div>

            <div className="flex justify-start w-full">
                <div className="bg-card border border-border px-5 py-3 rounded-2xl rounded-tl-sm shadow-sm max-w-[85%] backdrop-blur-md">
                    <div className="flex items-center gap-2 mb-2">
                        <Bot size={14} className="text-primary-500" />
                        <span className="text-xs font-bold text-primary-500">Ava AI</span>
                    </div>
                    <p className="text-sm text-foreground mb-3">Welcome back, Sarah! 👋 David has an opening this Friday at 10 AM. Want to lock it in?</p>
                    <div className="flex gap-2">
                        <button className="text-xs bg-primary-500 text-white px-3 py-1.5 rounded-lg hover:bg-primary-600 transition-colors">Book 10 AM</button>
                        <button className="text-xs border border-border bg-background px-3 py-1.5 rounded-lg hover:bg-muted transition-colors">Check 2 PM</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
);

const RevenueEngineWidget = () => (
    <div className="relative w-full aspect-[4/3] rounded-2xl bg-card border border-border overflow-hidden shadow-2xl flex flex-col p-6">
        <div className="absolute inset-0 bg-grid opacity-30"></div>
        <div className="absolute inset-0 bg-noise opacity-10"></div>

        <div className="relative z-10 mb-6 flex justify-between items-end">
            <div>
                <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Automated Revenue</h3>
                <div className="text-3xl font-bold text-foreground mt-1">+$2,450<span className="text-sm font-normal text-muted-foreground ml-1">/mo</span></div>
            </div>
            <div className="bg-green-500/10 text-green-600 text-xs px-2 py-1 rounded-full border border-green-500/20">+24% vs last month</div>
        </div>

        <div className="relative z-10 flex-1 space-y-3">
            {/* Rebooking Campaign */}
            <div className="bg-background/80 backdrop-blur-sm border border-border p-3 rounded-xl flex items-center gap-3 shadow-sm hover:border-primary-500/50 transition-colors cursor-pointer group">
                <div className="h-12 w-16 bg-blue-500/20 rounded-lg flex items-center justify-center">
                    <Zap size={18} className="text-blue-600" />
                </div>
                <div className="flex-1">
                    <div className="text-xs text-blue-500 font-bold mb-0.5">Smart Rebooking</div>
                    <div className="text-sm font-medium text-foreground">Win-back SMS Campaign</div>
                </div>
                <div className="font-mono text-sm font-bold text-foreground">+$850</div>
            </div>

            {/* Product Upsell */}
            <div className="bg-background/80 backdrop-blur-sm border border-border p-3 rounded-xl flex items-center gap-3 shadow-sm hover:border-primary-500/50 transition-colors cursor-pointer group">
                <div className="h-12 w-16 bg-orange-500/20 rounded-lg flex items-center justify-center">
                    <ShoppingBag size={18} className="text-orange-600" />
                </div>
                <div className="flex-1">
                    <div className="text-xs text-orange-500 font-bold mb-0.5">Checkout Add-on</div>
                    <div className="text-sm font-medium text-foreground">Product Recommendations</div>
                </div>
                <div className="font-mono text-sm font-bold text-foreground">+$320</div>
            </div>

            {/* Deposit */}
            <div className="bg-background/80 backdrop-blur-sm border border-border p-3 rounded-xl flex items-center gap-3 shadow-sm hover:border-primary-500/50 transition-colors cursor-pointer group">
                <div className="h-12 w-16 bg-purple-500/20 rounded-lg flex items-center justify-center">
                    <Sparkles size={18} className="text-purple-600" />
                </div>
                <div className="flex-1">
                    <div className="text-xs text-purple-500 font-bold mb-0.5">No-Show Protection</div>
                    <div className="text-sm font-medium text-foreground">Automated Deposits</div>
                </div>
                <div className="font-mono text-sm font-bold text-foreground">+$1,280</div>
            </div>
        </div>
    </div>
);

const Features: React.FC = () => {
    return (
        <section id="features" className="py-24 px-4 w-full max-w-7xl mx-auto space-y-32">

            {/* Feature 1: AI Receptionist */}
            <div className="grid md:grid-cols-2 gap-16 items-center">
                <div className="order-2 md:order-1">
                    <AIReceptionistWidget />
                </div>
                <div className="order-1 md:order-2 space-y-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-bold uppercase tracking-wider">
                        <Bot size={14} />
                        24/7 AI Receptionist
                    </div>
                    <h2 className="text-3xl md:text-5xl font-bold text-foreground leading-tight">
                        Capture every <br />
                        <span className="text-primary-500">single lead.</span>
                    </h2>
                    <p className="text-lg text-muted-foreground leading-relaxed">
                        Ava replies in seconds on Instagram, SMS, and Voice. She knows your services, checks your real-time availability, and secures the deposit—so you don't have to.
                    </p>
                    <ul className="space-y-4">
                        {[
                            'Instant 24/7 Replies',
                            'Handles calls, texts, and DMs',
                            'Syncs with Google Calendar',
                            'Seamless human takeover'
                        ].map((item, i) => (
                            <li key={i} className="flex items-start gap-3 text-foreground/80">
                                <CheckCircle2 size={18} className="text-primary-500 shrink-0 mt-1" />
                                <span className="font-medium">{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            {/* Feature 2: Revenue Engine */}
            <div className="grid md:grid-cols-2 gap-16 items-center">
                <div className="space-y-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 text-xs font-bold uppercase tracking-wider">
                        <Sparkles size={14} />
                        Automated Growth
                    </div>
                    <h2 className="text-3xl md:text-5xl font-bold text-foreground leading-tight">
                        Make money <br />
                        <span className="text-purple-500">while you sleep.</span>
                    </h2>
                    <p className="text-lg text-muted-foreground leading-relaxed">
                        Ava isn't just a receptionist; she's your sales team. She automatically fills cancellations from your waitlist and upsells add-ons before the appointment.
                    </p>
                    <ul className="space-y-4">
                        {[
                            'Smart upsell suggestions',
                            'Auto-fill cancellations',
                            'Collect deposits automatically',
                            'No-login client portal'
                        ].map((item, i) => (
                            <li key={i} className="flex items-start gap-3 text-foreground/80">
                                <CheckCircle2 size={18} className="text-purple-500 shrink-0 mt-1" />
                                <span className="font-medium">{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
                <div>
                    <RevenueEngineWidget />
                </div>
            </div>

            {/* Feature 3: Growth & Ops */}
            <div className="grid md:grid-cols-3 gap-8">
                <div className="col-span-1 bg-card border border-border p-8 rounded-2xl hover:border-primary-500/30 transition-colors">
                    <div className="w-12 h-12 rounded-lg bg-blue-500/10 flex items-center justify-center mb-6">
                        <Clock size={24} className="text-blue-500" />
                    </div>
                    <h3 className="text-xl font-bold text-foreground mb-3">Instant Backfill</h3>
                    <p className="text-muted-foreground">Cancellation? Ava texts your waitlist instantly to fill the spot in minutes.</p>
                </div>
                <div className="col-span-1 bg-card border border-border p-8 rounded-2xl hover:border-primary-500/30 transition-colors">
                    <div className="w-12 h-12 rounded-lg bg-orange-500/10 flex items-center justify-center mb-6">
                        <AlertCircle size={24} className="text-orange-500" />
                    </div>
                    <h3 className="text-xl font-bold text-foreground mb-3">Zero No-Shows</h3>
                    <p className="text-muted-foreground">Dynamic deposits for new or flaky clients protect your revenue.</p>
                </div>
                <div className="col-span-1 bg-card border border-border p-8 rounded-2xl hover:border-primary-500/30 transition-colors">
                    <div className="w-12 h-12 rounded-lg bg-green-500/10 flex items-center justify-center mb-6">
                        <BarChart3 size={24} className="text-green-500" />
                    </div>
                    <h3 className="text-xl font-bold text-foreground mb-3">Daily Briefing</h3>
                    <p className="text-muted-foreground">Get a morning text with your schedule, revenue forecast, and VIPs for the day.</p>
                </div>
            </div>
        </section>
    );
};

export default Features;
