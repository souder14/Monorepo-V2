import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { TRPCProvider } from '@/components/providers/TRPCProvider';
import { TenantProvider } from '@/hooks/useTenant';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
    subsets: ['latin'],
    weight: ['300', '400', '500', '600', '700'],
    variable: '--font-plus-jakarta-sans',
    display: 'swap',
});

export const metadata: Metadata = {
    title: 'Ava | Your AI that lives in your inbox',
    description: 'Ava is your AI booking assistant that manages appointments, schedules, and client communications automatically.',
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" className={`scroll-smooth ${plusJakartaSans.variable}`} suppressHydrationWarning>
            <body className={`${plusJakartaSans.className} bg-background text-foreground antialiased overflow-x-hidden selection:bg-primary-500 selection:text-white transition-colors duration-300`}>
                <TenantProvider>
                    <TRPCProvider>
                        <ThemeProvider>
                            {children}
                        </ThemeProvider>
                    </TRPCProvider>
                </TenantProvider>
            </body>
        </html>
    );
}
