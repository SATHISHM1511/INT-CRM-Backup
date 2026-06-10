import React, { useState } from 'react';

const ContactPage = ({ onBack }) => {
    return (
        <div className="min-h-screen bg-slate-50 font-outfit py-20 px-6">
            <div className="max-w-7xl mx-auto">
                <button onClick={onBack} className="mb-12 text-primary font-bold hover:underline flex items-center gap-2">
                    ← Back to Skandax INT
                </button>

                <div className="grid lg:grid-cols-2 gap-20">
                    <div className="animate-fade-in">
                        <h1 className="text-5xl lg:text-7xl font-black text-dark mb-8 tracking-tighter leading-none">
                            Let's build something <span className="text-primary italic">extraordinary</span> together.
                        </h1>
                        <p className="text-xl text-slate-500 mb-12 font-medium max-w-lg">
                            Have questions about Skandax INT? Our team of experts is ready to help you scale your business.
                        </p>

                        <div className="space-y-8">
                            <div className="flex items-center gap-6 group cursor-pointer bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-blue-500/5 transition-all">
                                <div className="w-16 h-16 bg-blue-50 text-primary flex items-center justify-center text-3xl rounded-2xl group-hover:scale-110 transition-transform">📧</div>
                                <div>
                                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-1">Email Us</h3>
                                    <p className="text-xl font-bold text-dark">hello@skandaxint.com</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-6 group cursor-pointer bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-blue-500/5 transition-all">
                                <div className="w-16 h-16 bg-emerald-50 text-emerald-500 flex items-center justify-center text-3xl rounded-2xl group-hover:scale-110 transition-transform">📞</div>
                                <div>
                                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-1">Call Anywhere</h3>
                                    <p className="text-xl font-bold text-dark">+91 9600563365</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-6 group cursor-pointer bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-blue-500/5 transition-all">
                                <div className="w-16 h-16 bg-orange-50 text-orange-500 flex items-center justify-center text-3xl rounded-2xl group-hover:scale-110 transition-transform">📍</div>
                                <div>
                                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-1">Office</h3>
                                    <p className="text-xl font-bold text-dark">Innovation Hub, Silicon Valley</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-12 rounded-[3.5rem] shadow-2xl shadow-blue-500/5 border border-slate-100 animate-fade-in-up">
                        <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>
                            <div className="grid md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-bold text-dark mb-2 ml-1">Full Name</label>
                                    <input type="text" className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 focus:border-primary outline-none transition-all font-medium" placeholder="John Doe" />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-dark mb-2 ml-1">Work Email</label>
                                    <input type="email" className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 focus:border-primary outline-none transition-all font-medium" placeholder="john@company.com" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-dark mb-2 ml-1">Subject</label>
                                <select className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 focus:border-primary outline-none transition-all font-medium">
                                    <option>General Inquiry</option>
                                    <option>Enterprise Sales</option>
                                    <option>Technical Support</option>
                                    <option>Partnership</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-dark mb-2 ml-1">Message</label>
                                <textarea rows="5" className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 focus:border-primary outline-none transition-all font-medium" placeholder="How can we help Skandax your business?"></textarea>
                            </div>
                            <button className="w-full py-5 bg-primary hover:bg-primary-dark text-white font-black rounded-2xl shadow-xl shadow-primary/30 transition-all hover:scale-[1.02] active:scale-[0.98]">
                                Send Message
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ContactPage;
