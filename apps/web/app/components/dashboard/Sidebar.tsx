'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    LayoutDashboard,
    Calendar,
    MessageSquare,
    Users,
    Megaphone,
    Settings,
    LogOut,
    Sparkles,
    X,
    Zap,
    PanelLeftClose,
    PanelLeft,
    ExternalLink
} from 'lucide-react';

interface SidebarProps {
    activeTab: string;
    setActiveTab: (tab: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
    const router = useRouter();
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [showUpgradeCTA, setShowUpgradeCTA] = useState(true);

    const handleLogout = async () => {
        // Mock logout
        router.push('/login');
    };

    const navItems = [
        { id: 'overview', label: 'Home', icon: LayoutDashboard },
        { id: 'bookings', label: 'Bookings', icon: Calendar },
        { id: 'inbox', label: 'Inbox', icon: MessageSquare, badge: 3 },
        { id: 'clients', label: 'Clients', icon: Users },
        { id: 'marketing', label: 'Marketing', icon: Megaphone },
    ];

    return (
        <aside
            className={`hidden lg:flex flex-col h-screen bg-card/80 backdrop-blur-xl border-r border-border sticky top-0 transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] ${isCollapsed ? 'w-[80px]' : 'w-[260px]'
                }`}
        >
            {/* Header: Logo & Toggle */}
            <div className={`h-24 flex items-center px-6 shrink-0 transition-all duration-300 ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
                <Link
                    href="/demo-salon/dashboard"
                    className="flex items-center cursor-pointer gap-3 group"
                >
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/20 shrink-0 group-hover:scale-105 transition-transform">
                        <Sparkles className="w-5 h-5 text-white" />
                    </div>

                    <span
                        className={`text-xl font-bold tracking-tight text-foreground transition-all duration-300 overflow-hidden whitespace-nowrap ${isCollapsed ? 'w-0 opacity-0 hidden' : 'w-auto opacity-100'
                            }`}
                    >
                        Ava
                    </span>
                </Link>

                {!isCollapsed && (
                    <button
                        onClick={() => setIsCollapsed(true)}
                        className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                        title="Collapse sidebar"
                    >
                        <PanelLeftClose size={18} />
                    </button>
                )}
            </div>

            {/* Main Navigation */}
            <div className="flex-1 overflow-y-auto px-4 space-y-8 no-scrollbar">
                <div className="space-y-1">
                    {!isCollapsed && (
                        <div className="px-4 mb-3 text-[11px] font-bold text-muted-foreground/60 uppercase tracking-widest transition-opacity duration-300">
                            Main Menu
                        </div>
                    )}
                    {navItems.map((item) => {
                        const isActive = activeTab === item.id;
                        return (
                            <button
                                key={item.id}
                                onClick={() => setActiveTab(item.id)}
                                className={`flex items-center rounded-xl text-sm font-medium transition-all duration-200 group relative w-full ${isActive
                                    ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                    } ${isCollapsed ? 'justify-center p-3' : 'px-4 py-3.5'}`}
                                title={isCollapsed ? item.label : undefined}
                            >
                                {isActive && (
                                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary-500 rounded-r-full shadow-[0_0_10px_rgba(14,165,233,0.5)]"></div>
                                )}

                                <item.icon
                                    size={20}
                                    className={`shrink-0 transition-colors ${isActive ? 'text-primary-600 dark:text-primary-400' : 'text-muted-foreground group-hover:text-foreground'}`}
                                    strokeWidth={isActive ? 2.5 : 2}
                                />

                                <span className={`ml-3 whitespace-nowrap transition-all duration-300 ${isCollapsed ? 'w-0 opacity-0 hidden' : 'w-auto opacity-100'}`}>
                                    {item.label}
                                </span>

                                {!isCollapsed && item.badge && (
                                    <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-primary-600 text-[10px] font-bold text-white shadow-lg shadow-primary-500/30">
                                        {item.badge}
                                    </span>
                                )}

                                {isCollapsed && item.badge && (
                                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary-600 border-2 border-card"></span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Expand Button (Collapsed Mode) */}
            {isCollapsed && (
                <div className="px-4 pb-6 flex justify-center">
                    <button
                        onClick={() => setIsCollapsed(false)}
                        className="p-2 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                        title="Expand sidebar"
                    >
                        <PanelLeft size={20} />
                    </button>
                </div>
            )}

            {/* Bottom Section */}
            <div className="p-4 space-y-4">

                {/* Upgrade CTA */}
                {showUpgradeCTA && !isCollapsed && (
                    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary-500/10 via-primary-500/5 to-transparent border border-border p-5 group shadow-lg shadow-primary-500/5 animate-fade-in transition-colors duration-300">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowUpgradeCTA(false);
                            }}
                            className="absolute top-2 right-2 p-1.5 text-muted-foreground/40 hover:text-foreground transition-colors rounded-md hover:bg-background/20"
                            aria-label="Close"
                        >
                            <X size={14} />
                        </button>

                        <div className="flex items-center gap-3 mb-3">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/20">
                                <Zap className="w-4 h-4 text-white fill-white" />
                            </div>
                            <h4 className="font-bold text-foreground text-sm">Pro Plan</h4>
                        </div>

                        <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
                            Unlock unlimited AI bookings & automated campaigns.
                        </p>

                        <button
                            onClick={() => setActiveTab('settings')}
                            className="w-full py-2.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-bold text-xs shadow-lg shadow-primary-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                        >
                            Upgrade Plan
                        </button>
                    </div>
                )}

                {/* Settings & Logout */}
                <div className={`space-y-1 ${!isCollapsed ? 'border-t border-border pt-2' : ''}`}>
                    {!isCollapsed && (
                        <div className="px-4 mb-1 text-[11px] font-bold text-muted-foreground/60 uppercase tracking-widest transition-opacity duration-300">
                            Settings
                        </div>
                    )}

                    <Link
                        href="/booking/demo-salon"
                        target="_blank"
                        className={`flex items-center rounded-xl text-xs font-medium transition-all duration-200 group w-full text-muted-foreground hover:bg-muted hover:text-foreground ${isCollapsed ? 'justify-center p-2' : 'px-4 py-1.5'}`}
                        title="View Booking Page"
                    >
                        <ExternalLink size={16} className="text-muted-foreground group-hover:text-foreground transition-colors" />
                        <span className={`ml-3 whitespace-nowrap transition-all duration-300 ${isCollapsed ? 'w-0 opacity-0 hidden' : 'w-auto opacity-100'}`}>
                            Booking Page
                        </span>
                    </Link>

                    <button
                        onClick={() => setActiveTab('settings')}
                        className={`flex items-center rounded-xl text-xs font-medium transition-all duration-200 group w-full ${activeTab === 'settings'
                            ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                            } ${isCollapsed ? 'justify-center p-2' : 'px-4 py-1.5'}`}
                        title="Settings"
                    >
                        <Settings size={16} className={activeTab === 'settings' ? 'text-primary-600 dark:text-primary-400' : 'text-muted-foreground group-hover:text-foreground transition-colors'} />
                        <span className={`ml-3 whitespace-nowrap transition-all duration-300 ${isCollapsed ? 'w-0 opacity-0 hidden' : 'w-auto opacity-100'}`}>
                            Settings
                        </span>
                    </button>

                    <button
                        onClick={handleLogout}
                        className={`flex items-center rounded-xl text-xs font-medium text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-all duration-200 group w-full ${isCollapsed ? 'justify-center p-2' : 'px-4 py-1.5'}`}
                        title="Logout"
                    >
                        <LogOut size={16} className="group-hover:text-red-500 transition-colors" />
                        <span className={`ml-3 whitespace-nowrap transition-all duration-300 ${isCollapsed ? 'w-0 opacity-0 hidden' : 'w-auto opacity-100'}`}>
                            Logout
                        </span>
                    </button>
                </div>
            </div>
        </aside>
    );
};

export default Sidebar;