'use client';

import React, { useState, useEffect, Suspense } from 'react';
import dynamic from 'next/dynamic';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import Header from './Header';
import { Loader2 } from 'lucide-react';
import { useTheme } from '@/components/providers/ThemeProvider';

// Lazy load components to improve performance
const Overview = dynamic(() => import('./Overview'), { ssr: false });
const Bookings = dynamic(() => import('./Bookings'), { ssr: false });
const Inbox = dynamic(() => import('./Inbox'), { ssr: false });
const Settings = dynamic(() => import('./Settings'), { ssr: false });

const LoadingFallback = () => (
    <div className="flex items-center justify-center h-full w-full">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
    </div>
);

const DashboardLayout: React.FC = () => {
    const { isDark, toggleTheme } = useTheme();
    const [activeTab, setActiveTab] = useState('overview');
    const [isMobileNavHidden, setIsMobileNavHidden] = useState(false);
    const [settingsTab, setSettingsTab] = useState('profile');
    const [settingsMobileSubPage, setSettingsMobileSubPage] = useState<{ isViewingSubPage: boolean; label: string }>({ isViewingSubPage: false, label: '' });
    const [settingsBackTrigger, setSettingsBackTrigger] = useState(0);
    const [inboxConversation, setInboxConversation] = useState<{ isViewingConversation: boolean; contactName: string }>({ isViewingConversation: false, contactName: '' });
    const [inboxBackTrigger, setInboxBackTrigger] = useState(0);

    // Calendar and Inbox need edge-to-edge layouts without standard padding
    const isFullHeight = activeTab === 'bookings' || activeTab === 'inbox' || activeTab === 'settings';

    // Reset mobile nav visibility when switching tabs
    useEffect(() => {
        setIsMobileNavHidden(false);
    }, [activeTab]);

    const handleNavigateToSettings = (tab: string) => {
        setSettingsTab(tab);
        setActiveTab('settings');
    };

    const handleSettingsMobileViewChange = (isViewingSubPage: boolean, label: string) => {
        setSettingsMobileSubPage({ isViewingSubPage, label });
    };

    const handleSettingsBackFromHeader = () => {
        setSettingsBackTrigger(prev => prev + 1);
    };

    const handleInboxConversationChange = (isViewingConversation: boolean, contactName: string) => {
        setInboxConversation({ isViewingConversation, contactName });
    };

    const handleInboxBackFromHeader = () => {
        setInboxBackTrigger(prev => prev + 1);
    };

    return (
        <div className="flex h-screen w-full bg-background text-foreground overflow-hidden selection:bg-primary-500/30 relative transition-colors duration-300">

            {/* Global Background Effects (Optimized for Mobile) */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
                <div className="absolute inset-0 bg-grid opacity-[0.06] dark:opacity-[0.04] [mask-image:linear-gradient(to_bottom,black,transparent)]"></div>
                <div className="absolute inset-0 bg-noise opacity-[0.03] dark:opacity-[0.05] mix-blend-plus-lighter"></div>
                {/* Reduced blur radius and opacity for better mobile performance */}
                <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] md:w-[800px] md:h-[800px] bg-primary-500/5 rounded-full blur-[60px] md:blur-[120px]"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[400px] h-[400px] md:w-[600px] md:h-[600px] bg-purple-500/5 rounded-full blur-[60px] md:blur-[100px]"></div>
            </div>

            {/* Desktop Sidebar (Full Height) */}
            <div className="relative z-20 h-full hidden lg:block">
                <Sidebar
                    activeTab={activeTab}
                    setActiveTab={setActiveTab}
                />
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col h-full overflow-hidden relative min-w-0 z-10">
                <div className={activeTab === 'inbox' && inboxConversation.isViewingConversation ? 'hidden md:block' : 'w-full'}>
                    <Header
                        activeTab={activeTab}
                        navigateToSettings={handleNavigateToSettings}
                        settingsMobileSubPage={activeTab === 'settings' ? settingsMobileSubPage : undefined}
                        onSettingsBack={handleSettingsBackFromHeader}
                        inboxConversation={activeTab === 'inbox' ? inboxConversation : undefined}
                        onInboxBack={handleInboxBackFromHeader}
                    />
                </div>

                {/* Scrollable Content */}
                <main
                    className={`flex-1 relative ${isFullHeight
                        ? 'overflow-hidden flex flex-col'
                        : 'overflow-y-auto pb-20 lg:pb-0 scroll-smooth'
                        }`}
                >
                    <div
                        className={`h-full mx-auto ${isFullHeight
                            ? 'p-0 w-full max-w-full' // Edge-to-edge
                            : 'p-4 md:p-8 max-w-[1600px]' // Standard padding
                            }`}
                    >
                        <Suspense fallback={<LoadingFallback />}>
                            {activeTab === 'overview' && <Overview setActiveTab={setActiveTab} />}
                            {activeTab === 'bookings' && <Bookings />}
                            {activeTab === 'inbox' && (
                                <Inbox
                                    onMobileThreadViewChange={setIsMobileNavHidden}
                                    onConversationChange={handleInboxConversationChange}
                                    triggerBackToList={inboxBackTrigger > 0 ? true : undefined}
                                    key={`inbox-${inboxBackTrigger}`}
                                />
                            )}
                            {activeTab === 'settings' && (
                                <Settings
                                    initialTab={settingsTab}
                                    onMobileViewChange={handleSettingsMobileViewChange}
                                    triggerBackToMenu={settingsBackTrigger > 0 ? true : undefined}
                                    key={settingsBackTrigger}
                                />
                            )}

                            {activeTab !== 'overview' && activeTab !== 'bookings' && activeTab !== 'inbox' && activeTab !== 'settings' && (
                                <div className="flex flex-col items-center justify-center h-[60vh] text-center p-8 animate-fade-in">
                                    <div className="w-24 h-24 rounded-3xl bg-card border border-border shadow-2xl flex items-center justify-center mb-6 backdrop-blur-sm">
                                        <span className="text-4xl">🚧</span>
                                    </div>
                                    <h2 className="text-3xl font-bold mb-3 text-foreground tracking-tight">Work in Progress</h2>
                                    <p className="text-muted-foreground max-w-md text-lg leading-relaxed">
                                        We&apos;re currently building the <span className="text-foreground font-semibold">{activeTab}</span> module. Check back soon for updates.
                                    </p>
                                    <button
                                        onClick={() => setActiveTab('overview')}
                                        className="mt-8 px-8 py-3 bg-primary-600 hover:bg-primary-500 text-white rounded-xl font-bold shadow-lg shadow-primary-500/20 transition-all hover:scale-105 active:scale-95"
                                    >
                                        Back to Dashboard
                                    </button>
                                </div>
                            )}
                        </Suspense>
                    </div>
                </main>
            </div>

            {/* Mobile Navigation */}
            {!isMobileNavHidden && <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />}
        </div>
    );
};

export default DashboardLayout;
