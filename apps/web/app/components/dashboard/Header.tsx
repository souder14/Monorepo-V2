'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
    Bell,
    Search,
    Sun,
    Moon,
    ChevronDown,
    Calendar,
    MessageSquare,
    AlertCircle,
    Sparkles,
    X,
    User,
    CreditCard,
    Settings,
    Users,
    HelpCircle,
    LogOut,
    ArrowLeft
} from 'lucide-react';
import { useTheme } from '@/components/providers/ThemeProvider';

interface HeaderProps {
    activeTab: string;
    navigateToSettings?: (tab: string) => void;
    settingsMobileSubPage?: { isViewingSubPage: boolean; label: string };
    onSettingsBack?: () => void;
    inboxConversation?: { isViewingConversation: boolean; contactName: string };
    onInboxBack?: () => void;
}

const NOTIFICATIONS = [
    {
        id: 1,
        type: 'booking',
        title: 'New Appointment',
        desc: 'Emma Watson booked "Balayage & Cut" for tomorrow at 2:00 PM.',
        time: '2m ago',
        unread: true,
        icon: Calendar,
        color: 'text-blue-500 dark:text-blue-400',
        bg: 'bg-blue-100 dark:bg-blue-500/10'
    },
    {
        id: 2,
        type: 'message',
        title: 'New Message',
        desc: 'Chloe: "Hey! Can I add a deep conditioning treatment to my appt?"',
        time: '15m ago',
        unread: true,
        icon: MessageSquare,
        color: 'text-purple-500 dark:text-purple-400',
        bg: 'bg-purple-100 dark:bg-purple-500/10'
    },
    {
        id: 3,
        type: 'alert',
        title: 'Payment Action Needed',
        desc: 'The deposit for Jessica M. failed. Automated follow-up sent.',
        time: '1h ago',
        unread: true,
        icon: AlertCircle,
        color: 'text-orange-500 dark:text-orange-400',
        bg: 'bg-orange-100 dark:bg-orange-500/10'
    },
    {
        id: 4,
        type: 'waitlist',
        title: 'Waitlist Match',
        desc: 'A spot opened on Friday. 3 clients from waitlist notified.',
        time: '3h ago',
        unread: false,
        icon: Sparkles,
        color: 'text-emerald-500 dark:text-emerald-400',
        bg: 'bg-emerald-100 dark:bg-emerald-500/10'
    }
];

const Header: React.FC<HeaderProps> = ({ activeTab, navigateToSettings, settingsMobileSubPage, onSettingsBack, inboxConversation, onInboxBack }) => {
    const { isDark, toggleTheme } = useTheme();
    const [showNotifications, setShowNotifications] = useState(false);
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [notifications, setNotifications] = useState(NOTIFICATIONS);

    const notificationRef = useRef<HTMLDivElement>(null);
    const profileMenuRef = useRef<HTMLDivElement>(null);

    // Calculate unread count
    const unreadCount = notifications.filter(n => n.unread).length;

    // Format tab name for display - use settings sub-page label or inbox contact name if applicable
    const title = settingsMobileSubPage?.isViewingSubPage
        ? settingsMobileSubPage.label
        : inboxConversation?.isViewingConversation
            ? inboxConversation.contactName
            : activeTab.charAt(0).toUpperCase() + activeTab.slice(1);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
                setShowNotifications(false);
            }
            if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
                setShowProfileMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const markAllRead = () => {
        setNotifications(prev => prev.map(n => ({ ...n, unread: false })));
    };

    const markRead = (id: number) => {
        setNotifications(prev => prev.map(n => n.id === id ? ({ ...n, unread: false }) : n));
    };

    const handleSettingsClick = (tab: string) => {
        if (navigateToSettings) {
            navigateToSettings(tab);
        }
        setShowProfileMenu(false);
    };

    return (
        <header className="sticky top-0 z-40 w-full bg-background/80 backdrop-blur-xl border-b border-border h-20 transition-colors duration-300">
            <div className="flex items-center justify-between h-full px-4 md:px-8">

                {/* Left: Mobile Title or Desktop Search */}
                <div className="flex-1 flex items-center gap-4 md:gap-8">
                    <div className="md:hidden flex items-center gap-3">
                        {/* Show back button when viewing settings sub-page on mobile */}
                        {settingsMobileSubPage?.isViewingSubPage && (
                            <button
                                onClick={onSettingsBack}
                                className="p-2 -ml-2 hover:bg-muted rounded-full transition-colors"
                            >
                                <ArrowLeft size={20} />
                            </button>
                        )}
                        {/* Show back button when viewing inbox conversation on mobile */}
                        {inboxConversation?.isViewingConversation && (
                            <button
                                onClick={onInboxBack}
                                className="p-2 -ml-2 hover:bg-muted rounded-full transition-colors"
                            >
                                <ArrowLeft size={20} />
                            </button>
                        )}
                        <h1 className="text-xl font-bold text-foreground tracking-tight">{title}</h1>
                    </div>

                    {/* Search (Desktop - Main Feature) */}
                    <div className="hidden md:block w-full max-w-xl relative group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground/60 group-focus-within:text-primary-500 transition-colors" />
                        <input
                            type="text"
                            placeholder="Search clients, bookings, or settings..."
                            className="w-full pl-12 pr-4 py-3 rounded-2xl bg-muted/50 hover:bg-muted focus:bg-background border border-transparent focus:border-primary-500/50 focus:ring-4 focus:ring-primary-500/10 outline-none transition-all text-sm placeholder:text-muted-foreground/50 text-foreground"
                        />
                    </div>
                </div>

                {/* Right: Actions & Profile */}
                <div className="flex items-center gap-3 md:gap-6 pl-4">

                    {/* Notifications Dropdown */}
                    <div className="relative" ref={notificationRef}>
                        <button
                            onClick={() => setShowNotifications(!showNotifications)}
                            className={`relative p-3 rounded-xl transition-colors ${showNotifications
                                ? 'bg-muted text-foreground'
                                : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                                }`}
                        >
                            <Bell size={20} />
                            {unreadCount > 0 && (
                                <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-primary-500 rounded-full border-2 border-background animate-pulse"></span>
                            )}
                        </button>

                        {showNotifications && (
                            <div className="fixed inset-x-4 top-24 md:absolute md:inset-auto md:-right-20 md:top-full md:mt-4 w-auto md:w-[420px] bg-card/95 backdrop-blur-2xl border border-border rounded-3xl shadow-2xl overflow-hidden z-50 animate-fade-in origin-top-right">
                                {/* Panel Header */}
                                <div className="p-4 border-b border-border flex justify-between items-center bg-muted/30">
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-bold text-foreground">Notifications</h3>
                                        {unreadCount > 0 && (
                                            <span className="bg-primary-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-lg shadow-primary-500/20">
                                                {unreadCount}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex gap-1">
                                        {unreadCount > 0 && (
                                            <button
                                                onClick={markAllRead}
                                                className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:text-primary-500 transition-colors px-2 py-1 rounded-lg hover:bg-primary-500/10"
                                            >
                                                Mark all read
                                            </button>
                                        )}
                                        <button
                                            onClick={() => setShowNotifications(false)}
                                            className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted transition-colors md:hidden"
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                </div>

                                {/* Filter Tabs */}
                                <div className="flex px-4 pt-2 gap-6 border-b border-border text-sm bg-card">
                                    <button className="pb-2 border-b-2 border-primary-500 font-bold text-foreground">All</button>
                                    <button className="pb-2 border-b-2 border-transparent text-muted-foreground hover:text-foreground transition-colors font-medium">Mentions</button>
                                    <button className="pb-2 border-b-2 border-transparent text-muted-foreground hover:text-foreground transition-colors font-medium">Alerts</button>
                                </div>

                                {/* Notification List */}
                                <div className="max-h-[60vh] overflow-y-auto overscroll-contain bg-card">
                                    {notifications.map((item) => (
                                        <div
                                            key={item.id}
                                            onClick={() => markRead(item.id)}
                                            className={`p-4 flex gap-4 border-b border-border transition-colors cursor-pointer group relative ${item.unread ? 'bg-primary-50/50 dark:bg-primary-500/5 hover:bg-primary-100/50 dark:hover:bg-primary-500/10' : 'hover:bg-muted/50'
                                                }`}
                                        >
                                            {/* Unread Indicator */}
                                            {item.unread && (
                                                <div className="absolute left-1 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary-500 rounded-r-full shadow-[0_0_10px_rgba(14,165,233,0.5)]"></div>
                                            )}

                                            {/* Icon */}
                                            <div className={`w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center ${item.bg} ${item.color} mt-0.5 shadow-inner`}>
                                                <item.icon size={20} />
                                            </div>

                                            {/* Content */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex justify-between items-start mb-0.5">
                                                    <h4 className={`text-sm font-bold truncate pr-2 ${item.unread ? 'text-foreground' : 'text-muted-foreground'}`}>
                                                        {item.title}
                                                    </h4>
                                                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">{item.time}</span>
                                                </div>
                                                <p className={`text-sm leading-relaxed ${item.unread ? 'text-foreground/90' : 'text-muted-foreground'} line-clamp-2`}>
                                                    {item.desc}
                                                </p>
                                            </div>
                                        </div>
                                    ))}

                                    {notifications.length === 0 && (
                                        <div className="p-8 text-center text-muted-foreground">
                                            <Bell size={32} className="mx-auto mb-3 opacity-20" />
                                            <p className="text-sm">No new notifications</p>
                                        </div>
                                    )}
                                </div>

                                {/* Footer */}
                                <div className="p-3 border-t border-border bg-muted/30 text-center hover:bg-muted transition-colors cursor-pointer">
                                    <span className="text-xs font-bold text-muted-foreground group-hover:text-foreground transition-colors">
                                        View All Activity
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    <button
                        onClick={toggleTheme}
                        className="p-3 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    >
                        {isDark ? <Sun size={20} /> : <Moon size={20} />}
                    </button>

                    <div className="h-8 w-px bg-border hidden md:block"></div>

                    {/* Profile Section with Dropdown */}
                    <div className="relative" ref={profileMenuRef}>
                        <button
                            onClick={() => setShowProfileMenu(!showProfileMenu)}
                            className="flex items-center gap-3 pl-2 cursor-pointer group outline-none"
                        >
                            <div className="w-10 h-10 rounded-full bg-muted border border-border overflow-hidden shrink-0 relative shadow-lg ring-2 ring-transparent group-hover:ring-primary-500/20 transition-all">
                                <img
                                    src="https://picsum.photos/100/100?random=50"
                                    alt="Profile"
                                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                                />
                            </div>
                            <div className="hidden md:block text-left">
                                <div className="text-sm font-bold text-foreground leading-tight group-hover:text-primary-500 transition-colors">Jason Ranti</div>
                                <div className="text-xs text-muted-foreground">Admin</div>
                            </div>
                            <ChevronDown size={16} className={`text-muted-foreground hidden md:block transition-transform duration-300 ${showProfileMenu ? 'rotate-180 text-foreground' : 'group-hover:text-foreground'}`} />
                        </button>

                        {/* Profile Dropdown Menu */}
                        {showProfileMenu && (
                            <div className="absolute right-0 top-full mt-4 w-60 bg-card/95 backdrop-blur-2xl border border-border rounded-2xl shadow-2xl overflow-hidden z-50 animate-fade-in origin-top-right">
                                <div className="p-1.5 space-y-0.5">
                                    <button
                                        onClick={() => handleSettingsClick('profile')}
                                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors group"
                                    >
                                        <User size={16} className="text-muted-foreground group-hover:text-primary-500 transition-colors" />
                                        My Profile
                                    </button>
                                    <button
                                        onClick={() => handleSettingsClick('billing')}
                                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors group"
                                    >
                                        <CreditCard size={16} className="text-muted-foreground group-hover:text-primary-500 transition-colors" />
                                        Billing
                                    </button>
                                    <button
                                        onClick={() => handleSettingsClick('profile')}
                                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors group"
                                    >
                                        <Settings size={16} className="text-muted-foreground group-hover:text-primary-500 transition-colors" />
                                        Settings
                                    </button>
                                    <button
                                        onClick={() => handleSettingsClick('team')}
                                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors group"
                                    >
                                        <Users size={16} className="text-muted-foreground group-hover:text-primary-500 transition-colors" />
                                        Team
                                    </button>
                                </div>

                                <div className="h-px bg-border/50 mx-2 my-0.5"></div>

                                <div className="p-1.5 space-y-0.5">
                                    <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors group">
                                        <HelpCircle size={16} className="text-muted-foreground group-hover:text-primary-500 transition-colors" />
                                        Help Center
                                    </button>
                                    <Link
                                        href="/"
                                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-900/10 transition-colors group"
                                    >
                                        <LogOut size={16} className="text-red-500 group-hover:text-red-600" />
                                        Log Out
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </header>
    );
};

export default Header;
