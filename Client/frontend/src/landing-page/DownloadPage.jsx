import React, { useState } from 'react';

const DownloadPage = ({ onBack }) => {
    const [formData, setFormData] = useState({
        companyName: '',
        companyEmail: '',
        admins: 1,
        users: 5
    });

    return (
        <div className="min-h-screen bg-[#f4faff] text-slate-900 font-outfit relative overflow-hidden flex items-center justify-center p-6">
            {/* Soft Blue Glitter Background */}
            <div className="absolute inset-0">
                <div className="absolute top-[-5%] left-[-5%] w-[60%] h-[60%] bg-primary/15 rounded-full blur-[140px] animate-pulse"></div>
                <div className="absolute bottom-[-5%] right-[-5%] w-[60%] h-[60%] bg-accent/15 rounded-full blur-[140px] animate-pulse delay-1000"></div>
                <div className="absolute inset-0 opacity-20 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] pointer-events-none"></div>
            </div>

            <div className="relative z-10 w-full max-w-4xl bg-white/80 backdrop-blur-3xl border border-blue-100 rounded-[3.5rem] p-10 lg:p-14 shadow-[0_40px_120px_rgba(59,130,246,0.12)] animate-fade-in">
                <button onClick={onBack} className="absolute top-10 left-10 text-slate-400 hover:text-primary transition-colors flex items-center gap-2 font-bold group">
                    <span className="group-hover:-translate-x-1 transition-transform">←</span> Back
                </button>

                <div className="text-center mb-14">
                    <div className="inline-block px-5 py-1.5 rounded-full bg-blue-100/50 text-primary text-[10px] font-black uppercase tracking-[0.25em] mb-5 border border-blue-200">Desktop App</div>
                    <h1 className="text-4xl lg:text-7xl font-black mb-4 tracking-tight text-slate-900">
                        Download <span className="bg-gradient-to-r from-primary via-blue-600 to-accent bg-clip-text text-transparent">Skandax INT</span>
                    </h1>
                    <p className="text-slate-500 text-lg font-medium">Verify your organizational identity to start the installation</p>
                </div>

                <div className="grid lg:grid-cols-2 gap-12 items-start">
                    {/* Left Column: Form */}
                    <div className="space-y-8">
                        <div className="space-y-5">
                            <div className="group">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2.5 ml-2 transition-colors group-focus-within:text-primary">Company Identity</label>
                                <input
                                    type="text"
                                    placeholder="Company Name"
                                    className="w-full px-7 py-5 rounded-[2rem] bg-blue-50/30 border border-blue-100 focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/5 outline-none transition-all font-bold placeholder:text-slate-400/50 shadow-sm"
                                    value={formData.companyName}
                                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                                />
                            </div>
                            <div className="group">
                                <input
                                    type="email"
                                    placeholder="Business Email"
                                    className="w-full px-7 py-5 rounded-[2rem] bg-blue-50/30 border border-blue-100 focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/5 outline-none transition-all font-bold placeholder:text-slate-400/50 shadow-sm"
                                    value={formData.companyEmail}
                                    onChange={(e) => setFormData({ ...formData, companyEmail: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-5">
                            <div className="p-6 bg-blue-50/20 rounded-[2rem] border border-blue-100 transition-all hover:bg-white hover:shadow-xl hover:shadow-blue-500/10 group">
                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Total Admins</label>
                                <div className="flex items-center justify-between">
                                    <span className="text-3xl font-black text-dark">{formData.admins}</span>
                                    <div className="flex flex-col gap-1.5">
                                        <button onClick={() => setFormData({ ...formData, admins: formData.admins + 1 })} className="text-blue-300 hover:text-primary transition-colors">
                                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" /></svg>
                                        </button>
                                        <button onClick={() => setFormData({ ...formData, admins: Math.max(1, formData.admins - 1) })} className="text-blue-300 hover:text-primary transition-colors">
                                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" /></svg>
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div className="p-6 bg-blue-50/20 rounded-[2rem] border border-blue-100 transition-all hover:bg-white hover:shadow-xl hover:shadow-accent/10 group">
                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Employees</label>
                                <div className="flex items-center justify-between">
                                    <span className="text-3xl font-black text-dark">{formData.users}</span>
                                    <div className="flex flex-col gap-1.5">
                                        <button onClick={() => setFormData({ ...formData, users: formData.users + 1 })} className="text-blue-300 hover:text-accent transition-colors">
                                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" /></svg>
                                        </button>
                                        <button onClick={() => setFormData({ ...formData, users: Math.max(0, formData.users - 1) })} className="text-blue-300 hover:text-accent transition-colors">
                                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" /></svg>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <button className="w-full py-6 bg-primary hover:bg-blue-700 text-white hover:scale-[1.01] active:scale-[0.99] transition-all rounded-[2rem] font-black text-xl shadow-2xl shadow-primary/30 flex items-center justify-center gap-4 group">
                            Start Secure Download
                            <svg className="w-6 h-6 group-hover:translate-y-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 14l-7 7m0 0l-7-7m7 7V3" /></svg>
                        </button>
                    </div>

                    {/* Right Column: Highlights & Support */}
                    <div className="space-y-10">
                        <div className="p-8 rounded-[2.5rem] bg-primary/5 border border-primary/10 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 p-6 opacity-[0.1] group-hover:scale-125 transition-all duration-1000">💎</div>
                            <h4 className="text-primary font-black uppercase text-[10px] tracking-widest mb-4 flex items-center gap-2">
                                <span className="w-6 h-0.5 bg-primary/30 rounded-full"></span>
                                Standalone Excellence
                            </h4>
                            <p className="text-base font-bold leading-relaxed text-slate-700 italic">
                                "The standalone engine provides <span className="text-primary underline decoration-2 underline-offset-4">hardware-accelerated</span> processing for multi-level CRM data analysis."
                            </p>
                        </div>

                        <div className="space-y-6">
                            <div className="pl-6 border-l-[3px] border-primary/20">
                                <h4 className="text-slate-900 font-black text-sm uppercase tracking-wider mb-2">Billing & Licensing</h4>
                                <p className="text-sm text-slate-500 leading-relaxed font-medium">
                                    Need a customized quote for <span className="text-dark font-black">enterprise-scale</span> deployment? Our experts are here to assist.
                                </p>
                            </div>

                            <div className="grid gap-4">
                                <a href="mailto:support@skandaxint.com" className="flex items-center gap-5 p-5 rounded-[1.5rem] bg-white border border-blue-50 hover:border-primary hover:shadow-xl hover:shadow-primary/5 transition-all group">
                                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-primary flex items-center justify-center text-xl group-hover:bg-primary group-hover:text-white transition-all">✉️</div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Primary Email</p>
                                        <p className="text-sm font-black text-slate-800">support@skandaxint.com</p>
                                    </div>
                                </a>
                                <a href="tel:+1234567890" className="flex items-center gap-5 p-5 rounded-[1.5rem] bg-white border border-blue-50 hover:border-accent hover:shadow-xl hover:shadow-accent/5 transition-all group">
                                    <div className="w-12 h-12 rounded-2xl bg-blue-50/50 text-accent flex items-center justify-center text-xl group-hover:bg-accent group-hover:text-white transition-all">📞</div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">24/7 Helpline</p>
                                        <p className="text-sm font-black text-slate-800">+1 (234) 567-890</p>
                                    </div>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-16 pt-8 border-t border-blue-100 flex flex-col md:flex-row justify-between items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    <span>© 2026 Skandax INT</span>
                    <div className="flex gap-6">
                        <a href="#" className="hover:text-primary">EULA</a>
                        <a href="#" className="hover:text-primary">Privacy Policy</a>
                        <a href="#" className="hover:text-primary">Terms of Service</a>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DownloadPage;
