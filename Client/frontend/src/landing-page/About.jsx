import React, { useEffect } from 'react';

const AboutPage = ({ onBack }) => {
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    const stats = [
        { label: 'Founded', value: '2025' },
        { label: 'Team Members', value: '20+' },
        { label: 'Global Offices', value: '4' },
        { label: 'Businesses Scaled', value: '10k+' }
    ];

    const values = [
        {
            icon: '🎯',
            title: 'Precision Driven',
            desc: 'We believe in the power of data and specialized tools to drive business efficiency.'
        },
        {
            icon: '🛡️',
            title: 'Security First',
            desc: 'Enterprise-grade encryption and privacy are at the core of every feature we build.'
        },
        {
            icon: '🚀',
            title: 'Continuous Innovation',
            desc: 'Our AI-first approach ensures you always stay ahead of the competition.'
        }
    ];

    return (
        <div className="min-h-screen bg-white font-outfit">
            {/* Navigation Bar (Reduced) */}
            <nav className="fixed top-0 left-0 w-full z-10 bg-white/80 backdrop-blur-md border-b border-black/5 py-4">
                <div className="container mx-auto px-6 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-gradient-to-br from-primary to-accent rounded-lg"></div>
                        <span className="text-2xl font-extrabold text-dark tracking-tighter">Skandax<span className="text-primary font-black uppercase text-xl ml-0.5">INT</span></span>
                    </div>
                    <button
                        onClick={onBack}
                        className="flex items-center gap-2 font-bold text-slate-500 hover:text-primary transition-colors"
                    >
                        ← Back to Home
                    </button>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="pt-32 pb-20 bg-slate-50 relative overflow-hidden">
                <div className="container mx-auto px-6 relative z-10">
                    <div className="max-w-4xl mx-auto text-center animate-fade-in-up">
                        <span className="text-primary font-bold tracking-widest uppercase text-sm mb-4 block underline decoration-accent underline-offset-4 decoration-2">Our Story</span>
                        <h1 className="text-5xl lg:text-7xl font-black text-dark mb-8 leading-tight">
                            Pioneering the Future of <span className="text-primary">CRM & Productivity</span>
                        </h1>
                        <p className="text-xl text-slate-500 leading-relaxed max-w-2xl mx-auto">
                            Skandax INT was born out of a simple realization: modern businesses are drowning in tools but starving for integrated intelligence. We set out to bridge that gap.
                        </p>
                    </div>
                </div>
                <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/5 rounded-full blur-[100px]"></div>
                <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-accent/5 rounded-full blur-[100px]"></div>
            </section>

            {/* Stats Section */}
            <section className="py-20 border-y border-slate-100">
                <div className="container mx-auto px-6">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-12">
                        {stats.map((stat, i) => (
                            <div key={i} className="text-center">
                                <div className="text-4xl lg:text-5xl font-black text-primary mb-2 tracking-tighter">{stat.value}</div>
                                <div className="text-slate-500 font-bold uppercase text-xs tracking-widest">{stat.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Mission Section */}
            <section className="py-32">
                <div className="container mx-auto px-6">
                    <div className="flex flex-col lg:flex-row gap-20 items-center">
                        <div className="lg:w-1/2">
                            <h2 className="text-4xl font-extrabold text-dark mb-6">Our Mission</h2>
                            <p className="text-lg text-slate-500 leading-relaxed mb-8">
                                To empower companies by providing them with a "Single Source of Truth" and intelligent agents that reduce administrative burden, allowing teams to focus on what matters most: human connections and creative problem-solving.
                            </p>
                            <div className="space-y-6">
                                {values.map((v, i) => (
                                    <div key={i} className="flex gap-6 items-start">
                                        <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-2xl flex-shrink-0">
                                            {v.icon}
                                        </div>
                                        <div>
                                            <h4 className="text-xl font-bold text-dark mb-1">{v.title}</h4>
                                            <p className="text-slate-500">{v.desc}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="lg:w-1/2">
                            <div className="relative">
                                <div className="absolute -inset-4 bg-gradient-to-tr from-primary/20 to-accent/20 rounded-[3rem] blur-2xl"></div>
                                <div className="relative glass-card aspect-square rounded-[3rem] overflow-hidden flex flex-col p-12 justify-center bg-white border border-slate-100 shadow-2xl">
                                    <div className="text-6xl mb-8">🏗️</div>
                                    <h3 className="text-3xl font-black text-dark mb-4">Building Innovation</h3>
                                    <p className="text-slate-500 text-lg leading-relaxed mb-6">
                                        We operate at the intersection of AI and human-centric design. Our platform is continuously evolving based on real-world feedback from global scaling partners.
                                    </p>
                                    <div className="flex gap-4">
                                        <div className="w-12 h-2 bg-primary rounded-full"></div>
                                        <div className="w-4 h-2 bg-slate-200 rounded-full"></div>
                                        <div className="w-4 h-2 bg-slate-200 rounded-full"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Founders Note */}
            <section className="py-32 bg-[#172554] text-white">
                <div className="container mx-auto px-6">
                    <div className="max-w-3xl mx-auto text-center">
                        <div className="mb-10 inline-block p-4 rounded-full bg-white/10 backdrop-blur-md">
                            <svg className="w-10 h-10 text-primary" fill="currentColor" viewBox="0 0 24 24"><path d="M14.017 21L14.017 18C14.017 16.8954 14.9124 16 16.017 16H19.017C19.5693 16 20.017 15.5523 20.017 15V9C20.017 8.44772 19.5693 8 19.017 8H16.017C14.9124 8 14.017 7.10457 14.017 6V5C14.017 3.34315 15.3601 2 17.017 2H19.017C20.6739 2 22.017 3.34315 22.017 5V15C22.017 18.3137 19.3307 21 16.017 21H14.017ZM3.017 21L3.017 18C3.017 16.8954 3.91239 16 5.017 16H8.017C8.56928 16 9.017 15.5523 9.017 15V9C9.017 8.44772 8.56928 8 8.017 8H5.017C3.91239 8 3.017 7.10457 3.017 6V5C3.017 3.34315 4.36014 2 6.017 2H8.017C9.67386 2 11.017 3.34315 11.017 5V15C11.017 18.3137 8.33071 21 5.017 21H3.017Z" /></svg>
                        </div>
                        <h2 className="text-3xl font-bold italic mb-10 leading-relaxed">
                            "We didn't just want to build another CRM. We wanted to build a business OS that feels natural, helpful, and actually drives growth instead of just recording it."
                        </h2>
                        <div>
                            <div className="font-extrabold text-xl">The Founders</div>
                            <div className="text-blue-200/60 font-bold uppercase tracking-widest text-sm">Skandax INT Leadership</div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Inquiry Section */}
            <section className="py-32 bg-slate-50 border-t border-slate-100">
                <div className="container mx-auto px-6">
                    <div className="max-w-5xl mx-auto flex flex-col lg:flex-row gap-16 items-center">
                        <div className="lg:w-1/2">
                            <span className="text-primary font-bold tracking-widest uppercase text-sm mb-4 block underline decoration-accent underline-offset-4 decoration-2">Direct Inquiry</span>
                            <h2 className="text-4xl font-black text-dark mb-6 leading-tight">Have a Specific <span className="text-primary">Query?</span></h2>
                            <p className="text-lg text-slate-500 mb-10 leading-relaxed font-medium">
                                Whether you're interested in partnerships, investment opportunities, or just want to learn more about our roadmap, we're here to talk.
                            </p>
                            <div className="space-y-6">
                                <div className="flex items-center gap-4 text-slate-500 font-bold">
                                    <div className="w-10 h-10 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center text-primary">📧</div>
                                    <span>nex@skandax.nexus</span>
                                </div>
                                <div className="flex items-center gap-4 text-slate-500 font-bold">
                                    <div className="w-10 h-10 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center text-emerald-500">📞</div>
                                    <span>+91 9600563365</span>
                                </div>
                            </div>
                        </div>
                        <div className="lg:w-1/2 w-full">
                            <form className="bg-white p-8 lg:p-10 rounded-[2.5rem] shadow-xl border border-slate-100 space-y-4" onSubmit={(e) => e.preventDefault()}>
                                <div>
                                    <input type="email" placeholder="Your Work Email" className="w-full px-6 py-4 rounded-xl bg-slate-50 border border-slate-100 outline-none focus:border-primary transition-all font-medium" />
                                </div>
                                <div>
                                    <input type="tel" placeholder="Contact Number (Optional)" className="w-full px-6 py-4 rounded-xl bg-slate-50 border border-slate-100 outline-none focus:border-primary transition-all font-medium" />
                                </div>
                                <div>
                                    <textarea placeholder="Tell us about your query..." rows="4" className="w-full px-6 py-4 rounded-xl bg-slate-50 border border-slate-100 outline-none focus:border-primary transition-all font-medium"></textarea>
                                </div>
                                <button className="w-full py-4 bg-primary text-white font-black rounded-xl hover:bg-primary-dark transition-all shadow-lg shadow-primary/20">
                                    Send Private Query
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </section>

            {/* Call to Action Bar */}
            <section className="py-20 bg-primary">
                <div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-8">
                    <div>
                        <h3 className="text-2xl font-black text-white">Ready to join the revolution?</h3>
                        <p className="text-white/80 font-medium">Start your 14-day free trial today.</p>
                    </div>
                    <button onClick={onBack} className="px-10 py-4 bg-white text-primary font-black rounded-2xl hover:bg-slate-50 transition-colors">
                        Get Started Now
                    </button>
                </div>
            </section>

            {/* Footer (Simplified) */}
            <footer className="py-12 bg-slate-50 border-t border-slate-200">
                <div className="container mx-auto px-6 text-center text-slate-400 text-sm font-medium">
                    &copy; 2026 Skandax INT. All rights reserved.
                </div>
            </footer>
        </div>
    );
};

export default AboutPage;
