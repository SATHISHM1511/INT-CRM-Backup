import React, { useState } from 'react';

const AuthPage = ({ type: initialType, onBack, onSuccess }) => {
    const [type, setType] = useState(initialType);

    return (
        <div className="min-h-screen bg-[#CED3FE] font-outfit flex items-center justify-center p-6">
            <div className="bg-white p-12 rounded-[2rem] shadow-2xl w-full max-w-md animate-fade-in relative overflow-hidden flex flex-col items-center">
                {/* Logo Section */}
                <div className="flex flex-col items-center mb-8">
                    <div className="w-16 h-16 bg-[#EEF2FF] rounded-full flex items-center justify-center shadow-lg border-2 border-white mb-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-[#2563EB] to-[#7C3AED] rounded-full flex items-center justify-center">
                            <span className="text-white font-black text-xl italic tracking-tighter">INT</span>
                        </div>
                    </div>
                    <h1 className="text-4xl font-extrabold text-[#1E1B4B] tracking-tight mb-2">Skandax INT</h1>
                    <h2 className="text-xl font-bold text-[#1E1B4B]">Welcome to Your Dashboard</h2>
                    <p className="text-[#94A3B8] text-center text-sm font-medium mt-1">
                        Access the Admin or Employee portal by signing in below.
                    </p>
                </div>

                <form className="w-full space-y-6" onSubmit={(e) => { e.preventDefault(); onSuccess(); }}>
                    <div>
                        <label className="block text-sm font-bold text-[#1E1B4B] mb-2">Work Email Address</label>
                        <input
                            type="email"
                            required
                            placeholder="e.g., john.doe@company.com"
                            className="w-full px-5 py-3 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#4F46E5] outline-none transition-all font-medium placeholder:text-[#CBD5E1]"
                        />
                    </div>
                    <div>
                        <div className="flex justify-between items-center mb-2">
                            <label className="block text-sm font-bold text-[#1E1B4B]">Secure Password</label>
                        </div>
                        <div className="relative">
                            <input
                                type="password"
                                required
                                placeholder="Enter your confidential password"
                                className="w-full px-5 py-3 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#4F46E5] outline-none transition-all font-medium placeholder:text-[#CBD5E1]"
                            />
                            <button type="button" className="absolute right-4 top-1/2 -translate-y-1/2 text-[#94A3B8]">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" className="w-4 h-4 rounded border-[#E2E8F0] text-[#4F46E5]" />
                            <span className="text-sm font-medium text-[#64748B]">Keep me logged in</span>
                        </label>
                        <button type="button" className="text-sm font-bold text-[#4F46E5] hover:underline whitespace-nowrap">Forgot password?</button>
                    </div>

                    <button type="submit" className="w-full py-4 bg-[#4B40E3] hover:bg-[#3B32C1] text-white font-bold rounded-xl shadow-lg transition-all active:scale-[0.98]">
                        Access Portal
                    </button>

                    <div className="text-center pt-2">
                        <span className="text-[#64748B] text-sm">New here? </span>
                        <button type="button" className="text-sm font-bold text-[#4B40E3] hover:underline">Register</button>
                    </div>
                </form>

                <div className="mt-12 pt-6 border-t border-[#F1F5F9] w-full text-center">
                    <p className="text-[#94A3B8] text-xs font-medium">Powered by Skandax-Nexus © 2025</p>
                </div>
            </div>

            <button onClick={onBack} className="fixed bottom-8 left-1/2 -translate-x-1/2 text-slate-500 font-bold hover:text-primary transition-colors text-sm">
                ← Return to Preview
            </button>
        </div>
    );
};

export default AuthPage;
