'use client';

import React from 'react';
import {
    ArrowUpRight,
    Calendar as CalendarIcon,
    DollarSign,
    MoreHorizontal,
    AlertCircle,
    TrendingUp,
    MessageSquare,
    Sparkles
} from 'lucide-react';

interface OverviewProps {
    setActiveTab: (tab: string) => void;
}

const Overview: React.FC<OverviewProps> = ({ setActiveTab }) => {
    return (
        <div className="space-y-8 animate-fade-in pb-12">

            {/* Welcome Section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h2 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight">
                        Good morning, Sarah <span className="inline-block animate-wave origin-[70%_70%]">👋</span>
                    </h2>
                    <p className="text-muted-foreground mt-2 text-lg">Here&apos;s what&apos;s happening at <span className="text-foreground font-semibold">Luxe Salon</span> today.</p>
                </div>
                <div className="flex gap-3">
                    <button className="flex-1 md:flex-none px-5 py-3 bg-card border border-border hover:bg-muted text-foreground rounded-xl text-sm font-bold transition-all shadow-sm backdrop-blur-sm">
                        Block Time
                    </button>
                    <button className="flex-1 md:flex-none px-5 py-3 bg-primary-600 hover:bg-primary-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-primary-500/20 transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2">
                        <Sparkles size={16} /> New Appointment
                    </button>
                </div>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 rounded-3xl bg-card border border-border shadow-sm transition-colors duration-300 hover:border-primary-500/30 group relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-green-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    <div className="relative z-10">
                        <div className="flex justify-between items-start mb-6">
                            <div className="p-3 bg-green-500/10 rounded-2xl group-hover:scale-110 transition-transform duration-300 border border-green-500/20">
                                <DollarSign className="w-6 h-6 text-green-600 dark:text-green-400" />
                            </div>
                            <span className="flex items-center text-xs font-bold text-green-600 dark:text-green-400 bg-green-500/10 px-3 py-1.5 rounded-full border border-green-500/20 shadow-sm">
                                <TrendingUp className="w-3 h-3 mr-1" />
                                +12%
                            </span>
                        </div>
                        <div className="text-4xl font-bold text-foreground mb-1 tracking-tight">$1,240</div>
                        <p className="text-sm text-muted-foreground font-medium">Revenue generated today</p>
                    </div>
                </div>

                <div className="p-6 rounded-3xl bg-card border border-border shadow-sm transition-colors duration-300 hover:border-blue-500/30 group relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    <div className="relative z-10">
                        <div className="flex justify-between items-start mb-6">
                            <div className="p-3 bg-blue-500/10 rounded-2xl group-hover:scale-110 transition-transform duration-300 border border-blue-500/20">
                                <CalendarIcon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                            </div>
                            <span className="text-xs font-bold text-muted-foreground bg-muted px-3 py-1.5 rounded-full border border-border transition-colors duration-300">
                                4 spots left
                            </span>
                        </div>
                        <div className="text-4xl font-bold text-foreground mb-1 tracking-tight">8</div>
                        <p className="text-sm text-muted-foreground font-medium">Appointments today</p>
                    </div>
                </div>

                <div className="p-6 rounded-3xl bg-card border border-border shadow-sm transition-colors duration-300 hover:border-purple-500/30 group relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    <div className="relative z-10">
                        <div className="flex justify-between items-start mb-6">
                            <div className="p-3 bg-purple-500/10 rounded-2xl group-hover:scale-110 transition-transform duration-300 border border-purple-500/20">
                                <MessageSquare className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                            </div>
                            <span className="flex items-center text-xs font-bold text-orange-600 dark:text-orange-400 bg-orange-500/10 px-3 py-1.5 rounded-full border border-orange-500/20 shadow-sm">
                                3 unread
                            </span>
                        </div>
                        <div className="text-4xl font-bold text-foreground mb-1 tracking-tight">12</div>
                        <p className="text-sm text-muted-foreground font-medium">Active conversations</p>
                    </div>
                </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-8">

                {/* Main Feed: Today's Schedule */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xl font-bold text-foreground">Today&apos;s Schedule</h3>
                        <button
                            onClick={() => setActiveTab('calendar')}
                            className="text-sm text-primary-600 dark:text-primary-400 hover:text-primary-500 font-bold transition-colors"
                        >
                            View Calendar
                        </button>
                    </div>

                    <div className="bg-card border border-border rounded-3xl overflow-hidden shadow-sm backdrop-blur-sm transition-colors duration-300">
                        {/* Timeline Item 1 - Done */}
                        <div className="p-5 flex items-center gap-5 border-b border-border bg-muted/30 transition-colors duration-300">
                            <div className="flex flex-col items-center min-w-[3.5rem]">
                                <span className="text-xs font-medium text-muted-foreground">9:00 AM</span>
                                <div className="h-full w-px bg-border my-2"></div>
                            </div>
                            <div className="flex-1 opacity-50 grayscale">
                                <div className="flex justify-between mb-1.5">
                                    <span className="font-bold text-foreground line-through">Emily R.</span>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-500/10 text-green-600 dark:text-green-500 border border-green-500/20">Completed</span>
                                </div>
                                <p className="text-sm text-muted-foreground font-medium">Full Highlights & Cut</p>
                            </div>
                            <div className="text-right text-base font-bold text-muted-foreground">$240</div>
                        </div>

                        {/* Timeline Item 2 - Active/Next */}
                        <div className="p-5 flex items-center gap-5 border-b border-border relative overflow-hidden group transition-colors duration-300">
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-primary-400 to-primary-600 shadow-[0_0_15px_rgba(14,165,233,0.6)]"></div>
                            <div className="absolute inset-0 bg-primary-500/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>

                            <div className="flex flex-col items-center min-w-[3.5rem]">
                                <span className="text-sm font-bold text-foreground">11:00 AM</span>
                                <span className="text-[10px] text-primary-600 dark:text-primary-400 font-bold mt-1 bg-primary-500/10 px-2 py-0.5 rounded-full">Now</span>
                            </div>
                            <div className="flex-1 relative z-10">
                                <div className="flex justify-between mb-1.5">
                                    <span className="font-bold text-lg text-foreground">Jessica M.</span>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-[0_0_10px_rgba(59,130,246,0.2)]">In Chair</span>
                                </div>
                                <p className="text-sm text-muted-foreground font-medium">Root Touch Up</p>
                            </div>
                            <div className="text-right text-lg font-bold text-foreground">$120</div>
                            <button className="opacity-0 group-hover:opacity-100 p-2 hover:bg-muted rounded-xl transition-all absolute right-4">
                                <MoreHorizontal size={20} className="text-muted-foreground" />
                            </button>
                        </div>

                        {/* Timeline Item 3 - Future */}
                        <div className="p-5 flex items-center gap-5 border-b border-border hover:bg-muted/30 transition-colors duration-300">
                            <div className="flex flex-col items-center min-w-[3.5rem]">
                                <span className="text-xs font-medium text-muted-foreground">1:30 PM</span>
                            </div>
                            <div className="flex-1">
                                <div className="flex justify-between mb-1.5">
                                    <span className="font-bold text-foreground">Amanda K.</span>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">Confirmed</span>
                                </div>
                                <p className="text-sm text-muted-foreground font-medium">Women&apos;s Cut</p>
                            </div>
                            <div className="text-right text-base font-bold text-foreground">$85</div>
                        </div>

                        {/* Timeline Item 4 - Future */}
                        <div className="p-5 flex items-center gap-5 hover:bg-muted/30 transition-colors duration-300">
                            <div className="flex flex-col items-center min-w-[3.5rem]">
                                <span className="text-xs font-medium text-muted-foreground">3:00 PM</span>
                            </div>
                            <div className="flex-1">
                                <div className="flex justify-between mb-1.5">
                                    <span className="font-bold text-foreground">Rachel G.</span>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">Deposit Paid</span>
                                </div>
                                <p className="text-sm text-muted-foreground font-medium">Balayage</p>
                            </div>
                            <div className="text-right text-base font-bold text-foreground">$310</div>
                        </div>

                    </div>
                </div>

                {/* Sidebar: Action Items & Messages */}
                <div className="space-y-6">

                    {/* Action Required Card - Adapted for Light/Dark Mode */}
                    <div className="bg-card dark:bg-gradient-to-br dark:from-zinc-900 dark:to-black border border-border rounded-3xl p-6 shadow-xl relative overflow-hidden transition-colors duration-300">
                        {/* Dark Mode Decor */}
                        <div className="absolute top-0 right-0 w-32 h-32 bg-primary-500/10 dark:bg-primary-500/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>

                        <h3 className="text-sm font-bold text-foreground dark:text-primary-100 mb-4 flex items-center gap-2 relative z-10">
                            <AlertCircle size={16} className="text-primary-600 dark:text-primary-400" />
                            Action Required
                        </h3>
                        <div className="space-y-3 relative z-10">
                            <div className="flex gap-3 items-start bg-muted/50 dark:bg-white/5 border border-border dark:border-white/5 p-3 rounded-2xl hover:bg-muted dark:hover:bg-white/10 transition-colors cursor-pointer group">
                                <div className="w-2 h-2 mt-2 rounded-full bg-orange-500 shrink-0 shadow-[0_0_8px_rgba(249,115,22,0.8)] animate-pulse"></div>
                                <div>
                                    <p className="text-sm font-bold text-foreground dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-300 transition-colors">Confirm Waitlist Slot</p>
                                    <p className="text-xs text-muted-foreground dark:text-zinc-400 mt-0.5">Spot opened for Fri 2pm.</p>
                                    <button className="mt-2 text-xs font-bold text-primary-600 dark:text-primary-400 hover:text-primary-500 flex items-center gap-1">Send Offer <ArrowUpRight size={10} /></button>
                                </div>
                            </div>
                            <div className="flex gap-3 items-start bg-muted/50 dark:bg-white/5 border border-border dark:border-white/5 p-3 rounded-2xl hover:bg-muted dark:hover:bg-white/10 transition-colors cursor-pointer group">
                                <div className="w-2 h-2 mt-2 rounded-full bg-red-500 shrink-0 shadow-[0_0_8px_rgba(239,68,68,0.8)] animate-pulse"></div>
                                <div>
                                    <p className="text-sm font-bold text-foreground dark:text-white group-hover:text-red-600 dark:group-hover:text-red-300 transition-colors">Missing Deposit</p>
                                    <p className="text-xs text-muted-foreground dark:text-zinc-400 mt-0.5">Ashley T. (Tomorrow 10am)</p>
                                    <button className="mt-2 text-xs font-bold text-primary-600 dark:text-primary-400 hover:text-primary-500 flex items-center gap-1">Resend Link <ArrowUpRight size={10} /></button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-xl font-bold text-foreground">Messages</h3>
                            <button
                                onClick={() => setActiveTab('inbox')}
                                className="text-sm text-muted-foreground hover:text-foreground transition-colors font-medium"
                            >
                                View All
                            </button>
                        </div>

                        <div className="bg-card border border-border rounded-3xl p-3 shadow-sm backdrop-blur-sm transition-colors duration-300">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="flex items-center gap-4 p-3 hover:bg-muted/50 rounded-2xl cursor-pointer transition-colors group">
                                    <div className="relative">
                                        <img src={`https://picsum.photos/100/100?random=${i + 10}`} className="w-12 h-12 rounded-full object-cover ring-2 ring-border group-hover:ring-primary-500/50 transition-all shadow-sm" alt="User" />
                                        {i === 1 && <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-card rounded-full shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-baseline mb-1">
                                            <span className="text-sm font-bold text-foreground truncate group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">Chloe Davis</span>
                                            <span className="text-[10px] text-muted-foreground font-medium">2m</span>
                                        </div>
                                        <p className="text-xs text-muted-foreground truncate group-hover:text-foreground/80 transition-colors">
                                            {i === 1 ? "Hey! Can I add a deep conditioning..." : "Thanks so much, see you then!"}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default Overview;
