import React from 'react';
import Link from 'next/link';
import { Sparkles, Twitter, Github, Linkedin } from 'lucide-react';

const Footer: React.FC = () => {
    return (
        <footer className="w-full border-t border-border py-12 px-4 bg-background">
            <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
                <div className="col-span-2 md:col-span-1">
                    <Link href="/" className="flex items-center gap-2 mb-4">
                        <div className="w-6 h-6 rounded bg-primary-500 flex items-center justify-center">
                            <Sparkles size={14} className="text-white" />
                        </div>
                        <span className="text-lg font-bold text-foreground">Ava</span>
                    </Link>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                        The AI that lives in your inbox and fills your calendar.
                    </p>
                </div>

                <div>
                    <h4 className="text-foreground font-semibold mb-4">Product</h4>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">Features</li>
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">Integrations</li>
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">Pricing</li>
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">Changelog</li>
                    </ul>
                </div>

                <div>
                    <h4 className="text-foreground font-semibold mb-4">Company</h4>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">About</li>
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">Careers</li>
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">Blog</li>
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">Contact</li>
                    </ul>
                </div>

                <div>
                    <h4 className="text-foreground font-semibold mb-4">Legal</h4>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">Privacy Policy</li>
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">Terms of Service</li>
                        <li className="hover:text-primary-500 cursor-pointer transition-colors">Security</li>
                    </ul>
                </div>
            </div>

            <div className="max-w-7xl mx-auto pt-8 border-t border-border flex flex-col md:flex-row justify-between items-center gap-4">
                <p className="text-muted-foreground text-sm">
                    © {new Date().getFullYear()} Ava Inc. All rights reserved.
                </p>
                <div className="flex gap-4">
                    <div className="p-2 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-muted-foreground hover:text-foreground cursor-pointer transition-colors">
                        <Twitter size={18} />
                    </div>
                    <div className="p-2 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-muted-foreground hover:text-foreground cursor-pointer transition-colors">
                        <Github size={18} />
                    </div>
                    <div className="p-2 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-muted-foreground hover:text-foreground cursor-pointer transition-colors">
                        <Linkedin size={18} />
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
