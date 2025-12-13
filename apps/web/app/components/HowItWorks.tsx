import React from 'react';
import { Link2, Wand2, TrendingUp, ArrowRight } from 'lucide-react';

const steps = [
    {
        num: "01",
        icon: <Link2 className="w-6 h-6 text-blue-500" />,
        title: "Sync Your World",
        desc: "Connect your Instagram and Google Calendar in one click. Ava analyzes your past appointments to understand your business instantly.",
        color: "bg-blue-500/10 border-blue-500/20"
    },
    {
        num: "02",
        icon: <Wand2 className="w-6 h-6 text-purple-500" />,
        title: "Teach Ava Your Business",
        desc: "Set your services, pricing, and policies. Ava understands your business operations and professionally handles inquiries and bookings on your behalf.",
        color: "bg-purple-500/10 border-purple-500/20"
    },
    {
        num: "03",
        icon: <TrendingUp className="w-6 h-6 text-green-500" />,
        title: "Profit on Autopilot",
        desc: "Turn on the switch. Ava handles the DMs, calls, and deposits 24/7, filling your calendar while you focus on your craft.",
        color: "bg-green-500/10 border-green-500/20"
    }
];

const HowItWorks: React.FC = () => {
    return (
        <section id="how-it-works" className="py-32 relative overflow-hidden">
            {/* Background Gradients */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[500px] bg-primary-900/5 blur-[120px] rounded-[100%] pointer-events-none"></div>

            <div className="max-w-7xl mx-auto px-4 relative z-10">

                {/* Header */}
                <div className="text-center max-w-3xl mx-auto mb-20">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 text-xs font-bold uppercase tracking-wider mb-6">
                        <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse"></span>
                        Easy Setup
                    </div>
                    <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-6 leading-tight">
                        From signup to booked solid <br className="hidden md:block" />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-500 to-purple-500">
                            in minutes.
                        </span>
                    </h2>
                    <p className="text-lg text-muted-foreground">
                        No complex coding. No lengthy onboarding. Just connect your accounts and let Ava get to work.
                    </p>
                </div>

                {/* Steps Grid */}
                <div className="relative grid md:grid-cols-3 gap-8">

                    {/* Connector Line (Desktop) */}
                    <div className="hidden md:block absolute top-12 left-[16%] right-[16%] h-0.5 border-t-2 border-dashed border-border/60 z-0"></div>

                    {steps.map((step, idx) => (
                        <div key={idx} className="relative group">

                            {/* Card */}
                            <div className="h-full bg-card/50 backdrop-blur-sm border border-border p-8 rounded-3xl hover:border-primary-500/30 hover:bg-card transition-all duration-300 hover:-translate-y-1 hover:shadow-xl relative z-10 overflow-hidden">

                                {/* Large Background Number */}
                                <div className="absolute -right-4 -top-6 text-[120px] font-bold text-foreground/5 font-sans select-none pointer-events-none group-hover:text-primary-500/5 transition-colors">
                                    {step.num}
                                </div>

                                {/* Icon */}
                                <div className={`w-14 h-14 rounded-2xl ${step.color} border flex items-center justify-center mb-6 shadow-sm group-hover:scale-110 transition-transform duration-300 bg-background`}>
                                    {step.icon}
                                </div>

                                {/* Content */}
                                <h3 className="text-xl font-bold text-foreground mb-3">{step.title}</h3>
                                <p className="text-muted-foreground leading-relaxed text-sm">
                                    {step.desc}
                                </p>

                                {/* Mobile Connector (Arrow) */}
                                {idx !== steps.length - 1 && (
                                    <div className="md:hidden flex justify-center mt-8 text-muted-foreground/30">
                                        <ArrowRight className="rotate-90" />
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

            </div>
        </section>
    );
};

export default HowItWorks;
