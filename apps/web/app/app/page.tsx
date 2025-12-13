'use client';

import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import Features from '@/components/Features';
import HowItWorks from '@/components/HowItWorks';
import Testimonials from '@/components/Testimonials';
import Pricing from '@/components/Pricing';
import CTA from '@/components/CTA';
import Footer from '@/components/Footer';

export default function HomePage() {
    return (
        <div className="relative min-h-screen w-full bg-background text-foreground overflow-hidden transition-colors duration-300 flex flex-col">
            {/* Global Background Effects */}
            <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute inset-0 bg-grid opacity-[0.08] dark:opacity-[0.05] [mask-image:linear-gradient(to_bottom,black_40%,transparent_100%)]"></div>
                <div className="absolute inset-0 bg-noise opacity-50 dark:opacity-30 mix-blend-overlay dark:mix-blend-soft-light"></div>
                <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-primary-500/20 dark:bg-primary-500/20 rounded-full blur-[128px] animate-blob mix-blend-multiply dark:mix-blend-normal"></div>
                <div className="absolute top-[20%] right-[-10%] w-96 h-96 bg-purple-500/20 dark:bg-purple-500/20 rounded-full blur-[128px] animate-blob animation-delay-2000 mix-blend-multiply dark:mix-blend-normal"></div>
                <div className="absolute bottom-[-10%] left-[20%] w-96 h-96 bg-blue-500/10 dark:bg-blue-500/10 rounded-full blur-[128px] animate-blob animation-delay-4000 mix-blend-multiply dark:mix-blend-normal"></div>
            </div>

            <div className="relative z-10 flex flex-col items-center w-full flex-1">
                <Navbar />
                <main className="w-full flex flex-col items-center">
                    <Hero />
                    <Features />
                    <HowItWorks />
                    <Testimonials />
                    <Pricing />
                    <CTA />
                </main>
                <Footer />
            </div>
        </div>
    );
}
