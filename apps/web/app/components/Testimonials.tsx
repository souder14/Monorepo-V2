import React from 'react';

const Testimonials: React.FC = () => {
    const testimonials = [
        {
            quote: "The predictive no-show protection is a game changer. Ava flags risky appointments and asks for a higher deposit automatically.",
            author: "Elena R.",
            role: "Owner @ Luxe Salon",
            image: "https://picsum.photos/100/100?random=1"
        },
        {
            quote: "I used to spend hours replying to DMs. Ava handles it all, checks my calendar, and books them while I sleep.",
            author: "Marcus J.",
            role: "Barber & Stylist",
            image: "https://picsum.photos/100/100?random=2"
        },
        {
            quote: "The smart waitlist filled three cancellations last week instantly. I didn't even have to post on Instagram.",
            author: "Sarah L.",
            role: "Director @ Glow MedSpa",
            image: "https://picsum.photos/100/100?random=3"
        }
    ];

    return (
        <section id="testimonials" className="py-24 px-4 w-full relative overflow-hidden">
            {/* Background decoration */}
            <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-border to-transparent"></div>

            <div className="max-w-7xl mx-auto">
                <h2 className="text-3xl font-bold text-center text-foreground mb-16">
                    2,000+ businesses <br />
                    <span className="text-primary-500">run on Ava.</span>
                </h2>

                <div className="grid md:grid-cols-3 gap-8">
                    {testimonials.map((t, i) => (
                        <div key={i} className="bg-card border border-border p-8 rounded-2xl hover:bg-muted/50 transition-colors shadow-sm">
                            <div className="flex items-center gap-4 mb-6">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={t.image} alt={t.author} className="w-12 h-12 rounded-full object-cover ring-2 ring-primary-500/20" />
                                <div>
                                    <div className="text-foreground font-semibold">{t.author}</div>
                                    <div className="text-primary-500 text-sm">{t.role}</div>
                                </div>
                            </div>
                            <p className="text-muted-foreground italic leading-relaxed">&quot;{t.quote}&quot;</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default Testimonials;
