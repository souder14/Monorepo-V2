'use client';

import React from 'react';
import {
    LayoutDashboard,
    Calendar,
    MessageSquare,
    Users,
    Megaphone,
    Settings
} from 'lucide-react';

interface MobileNavProps {
    activeTab: string;
    setActiveTab: (tab: string) => void;
}

const MobileNav: React.FC<MobileNavProps> = ({ activeTab, setActiveTab }) => {
    const navItems = [
        { id: 'overview', label: 'Home', icon: LayoutDashboard },
        { id: 'bookings', label: 'Bookings', icon: Calendar },
        { id: 'inbox', label: 'Inbox', icon: MessageSquare, badge: true },
        { id: 'clients', label: 'Clients', icon: Users },
        { id: 'marketing', label: 'Marketing', icon: Megaphone },
        { id: 'settings', label: 'Settings', icon: Settings },
    ];

    return (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-xl border-t border-border z-50 px-4 pb-[env(safe-area-inset-bottom,20px)] pt-2">
            <div className="flex items-center justify-between h-14 max-w-lg mx-auto">
                {navItems.map((item) => (
                    <button
                        key={item.id}
                        onClick={() => setActiveTab(item.id)}
                        className="relative flex flex-col items-center justify-center w-14 h-full gap-1 active:scale-95 transition-transform"
                    >
                        <div className={`relative p-1 rounded-xl transition-colors ${activeTab === item.id
                            ? 'text-primary-600'
                            : 'text-muted-foreground hover:text-foreground'
                            }`}>
                            <item.icon size={24} strokeWidth={activeTab === item.id ? 2.5 : 2} />

                            {item.badge && (
                                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-primary-600 rounded-full border-2 border-background"></span>
                            )}
                        </div>
                        <span className={`text-[10px] font-medium transition-colors ${activeTab === item.id ? 'text-primary-600' : 'text-muted-foreground'
                            }`}>
                            {item.label}
                        </span>
                    </button>
                ))}
            </div>
        </div>
    );
};

export default MobileNav;
