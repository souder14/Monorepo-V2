'use client';

import React from 'react';
import { Sparkles, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/components/providers/ThemeProvider';
import { motion } from 'framer-motion';

interface BookingLayoutProps {
  children: React.ReactNode;
  step?: string;
}

export function BookingLayout({ children, step }: BookingLayoutProps) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background flex flex-col transition-colors duration-300 relative isolate">
      {/* Grain Texture Overlay */}
      <div
        className="absolute inset-0 z-[-1] opacity-40 pointer-events-none mix-blend-overlay"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.05'/%3E%3C/svg%3E")`
        }}
      />

      {/* Header */}
      <header className="flex-none flex items-center justify-between px-6 py-4 md:px-8 md:py-6 relative z-50">
        <div className="flex items-center gap-2 select-none">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/20">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight text-foreground">Ava</span>
        </div>

        <button
          onClick={toggleTheme}
          className="p-2 -mr-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Toggle theme"
        >
          {isDark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </header>

      {/* Main Content Centered */}
      <main className="flex-1 flex items-center justify-center p-4 md:p-8">
        <motion.div
          layout
          initial={false}
          animate={{
            maxWidth: step === 'payment' ? '52rem' : '64rem' // 52rem is approx 832px, 64rem is 1024px
          }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 30
          }}
          className="w-full lg:h-[550px] min-h-[550px] h-auto bg-card border border-border rounded-xl shadow-2xl shadow-black/5 dark:shadow-primary/5 lg:overflow-hidden overflow-visible flex flex-col lg:flex-row"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
