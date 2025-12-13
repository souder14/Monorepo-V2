'use client';

import React, { useState, useEffect } from 'react';
import {
  User,
  Briefcase,
  Clock,
  Link,
  CreditCard,
  Bot,
  ShieldCheck,
  Users,
  ChevronRight,
  LogOut
} from 'lucide-react';
import ProfileSection from './settings/ProfileSection';
import AvailabilitySection from './settings/AvailabilitySection';
import ServicesSection from './settings/ServicesSection';
import IntegrationsSection from './settings/IntegrationsSection';
import AiSection from './settings/AiSection';
import BillingSection from './settings/BillingSection';
import TeamSection from './settings/TeamSection';

interface SettingsProps {
  initialTab?: string;
  onMobileViewChange?: (isViewingSubPage: boolean, subPageLabel: string) => void;
  triggerBackToMenu?: boolean;
}

export default function Settings({ initialTab, onMobileViewChange, triggerBackToMenu }: SettingsProps) {
  const [activeTab, setActiveTab] = useState('profile');
  const [isMobileListVisible, setIsMobileListVisible] = useState(true);

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User, desc: 'Manage branding and contact info' },
    { id: 'team', label: 'Team', icon: Users, desc: 'Manage access and roles' },
    { id: 'availability', label: 'Availability', icon: Clock, desc: 'Set your hours and buffers' },
    { id: 'services', label: 'Services', icon: Briefcase, desc: 'Menu and pricing' },
    { id: 'integrations', label: 'Integrations', icon: Link, desc: 'Connect your tools' },
    { id: 'ai', label: 'AI & Auto', icon: Bot, desc: 'Configure Ava\'s behavior' },
    { id: 'billing', label: 'Billing', icon: CreditCard, desc: 'Plan and payments' },
  ];

  // Effect to update active tab if initialTab prop changes (e.g. from Header navigation)
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      setIsMobileListVisible(false);
    }
  }, [initialTab]);

  // Notify parent about mobile view state changes
  useEffect(() => {
    const activeTabLabel = tabs.find(t => t.id === activeTab)?.label || '';
    onMobileViewChange?.(!isMobileListVisible, activeTabLabel);
  }, [isMobileListVisible, activeTab, onMobileViewChange]);

  // Handle back trigger from Header
  useEffect(() => {
    if (triggerBackToMenu) {
      setIsMobileListVisible(true);
    }
  }, [triggerBackToMenu]);

  const handleTabSelect = (tabId: string) => {
    setActiveTab(tabId);
    setIsMobileListVisible(false);
  };

  return (
    <div className="flex flex-col h-full bg-card/50 animate-fade-in relative rounded-3xl border border-border overflow-hidden backdrop-blur-sm transition-colors duration-300">

      {/* Mobile Menu List (Visible only on mobile when list is active) */}
      <div className={`flex-1 overflow-y-auto ${isMobileListVisible ? 'block md:hidden' : 'hidden'}`}>
        <div className="p-4 space-y-2 pb-24">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabSelect(tab.id)}
              className="w-full flex items-center justify-between p-4 bg-card hover:bg-muted/50 rounded-2xl border border-border/50 transition-all group"
            >
              <div className="flex items-center gap-4 text-left">
                <div className={`p-2.5 rounded-xl transition-colors ${activeTab === tab.id ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground group-hover:text-foreground'}`}>
                  <tab.icon size={22} className="stroke-[2px]" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-base">{tab.label}</h3>
                  <p className="text-xs text-muted-foreground font-medium mt-0.5">{tab.desc}</p>
                </div>
              </div>
              <ChevronRight className="text-muted-foreground/50 group-hover:text-foreground transition-colors" size={20} />
            </button>
          ))}

          {/* Logout Option Style Mockup */}
          <button className="w-full flex items-center justify-between p-4 mt-6 bg-red-50/50 hover:bg-red-50 rounded-2xl border border-red-100 transition-all group">
            <div className="flex items-center gap-4 text-left">
              <div className="p-2.5 rounded-xl bg-red-100 text-red-600">
                <LogOut size={22} className="stroke-[2px]" />
              </div>
              <div>
                <h3 className="font-bold text-red-600 text-base">Logout</h3>
                <p className="text-xs text-red-400 font-medium mt-0.5">Sign out of your account</p>
              </div>
            </div>
            <ChevronRight className="text-red-300" size={20} />
          </button>
        </div>
      </div>

      {/* Desktop Tabs (Hidden on Mobile) */}
      <div className="hidden md:block sticky top-0 z-30 w-full bg-card/90 backdrop-blur-xl border-b border-border transition-colors duration-300">
        <div className="max-w-6xl mx-auto px-4 md:px-8">
          <div className="flex overflow-x-auto no-scrollbar py-5 gap-3 snap-x items-center">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-all snap-start border ${activeTab === tab.id
                  ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white border-primary-500 shadow-lg shadow-primary-500/20 scale-105'
                  : 'bg-muted/50 border-border text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
              >
                <tab.icon size={16} />
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Area (Hidden on Mobile if showing list) */}
      <div className={`flex-1 overflow-y-auto ${isMobileListVisible ? 'hidden md:block' : 'block'}`}>

        <div className="max-w-5xl mx-auto p-4 md:p-10 min-h-full pb-32">

          {/* Dynamic Content Render */}
          <div className="animate-slide-up [animation-delay:200ms]">
            {activeTab === 'profile' && <ProfileSection />}
            {activeTab === 'team' && <TeamSection />}
            {activeTab === 'availability' && <AvailabilitySection />}
            {activeTab === 'services' && <ServicesSection />}
            {activeTab === 'integrations' && <IntegrationsSection />}
            {activeTab === 'ai' && <AiSection />}
            {activeTab === 'billing' && <BillingSection />}
          </div>

          {/* Footer Info */}
          <div className="mt-20 pt-8 border-t border-border flex flex-col md:flex-row justify-between items-center text-xs text-muted-foreground opacity-60">
            <div className="flex items-center gap-2 mb-2 md:mb-0">
              <ShieldCheck size={14} />
              <span>Secure & Encrypted</span>
            </div>
            <p>Ava Inc. © 2025 • Version 2.4.1 (Pro)</p>
          </div>

        </div>
      </div>
    </div>
  );
}