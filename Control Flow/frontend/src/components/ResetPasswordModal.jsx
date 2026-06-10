import React, { useState } from "react";
import { X, Loader2, CheckCircle, Lock, Mail, Key } from "lucide-react";
import Button from "./ui/Button";

const ResetPasswordModal = ({ isOpen, onClose }) => {
    const [step, setStep] = useState(1); // 1: Email, 2: OTP & New Password
    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(false);

    if (!isOpen) return null;

    const handleSendOtp = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const token = localStorage.getItem("cf_token");
            const response = await fetch(`${import.meta.env.VITE_CONTROL_FLOW_BACKEND_URL}/api/super-admin/send-otp`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({ email }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Failed to send OTP");
            setStep(2);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const token = localStorage.getItem("cf_token");
            const response = await fetch(`${import.meta.env.VITE_CONTROL_FLOW_BACKEND_URL}/api/super-admin/reset-password`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({ email, otp, newPassword }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Failed to reset password");
            setSuccess(true);
            setTimeout(() => {
                onClose();
                setSuccess(false);
                setStep(1);
                setEmail("");
                setOtp("");
                setNewPassword("");
            }, 2000);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="max-w-md w-full rounded-2xl overflow-hidden glass-card !p-0">
                <div className="p-5 border-b border-white/10 bg-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="p-1 rounded bg-teal/10 text-teal">
                            <Lock size={16} />
                        </div>
                        <h3 className="text-lg font-bold text-text-primary">Reset Password</h3>
                    </div>
                    <button onClick={onClose} className="text-text-muted hover:text-white transition-colors">
                        <X size={18} />
                    </button>
                </div>

                <div className="p-6">
                    {success ? (
                        <div className="text-center py-6">
                            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-green-500/20 text-green-500 mb-3">
                                <CheckCircle size={24} />
                            </div>
                            <p className="text-white font-medium text-lg">Password Reset Successfully!</p>
                            <p className="text-text-muted text-sm mt-1">You can now login with your new password.</p>
                        </div>
                    ) : (
                        <form onSubmit={step === 1 ? handleSendOtp : handleResetPassword} className="space-y-4">
                            {error && (
                                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                                    {error}
                                </div>
                            )}

                            {step === 2 && (
                                <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 text-xs flex items-center gap-2 mb-4">
                                    <CheckCircle size={12} />
                                    OTP sent to {email}
                                </div>
                            )}

                            {step === 1 ? (
                                <div>
                                    <label className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">Email Address</label>
                                    <div className="relative">
                                        <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            required
                                            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors placeholder-text-muted focus:bg-white/10"
                                            placeholder="example@company.com"
                                        />
                                    </div>
                                    <p className="text-xs text-text-muted mt-2">
                                        Enter the email address associated with the account. We'll send a One-Time Password (OTP) to reset the access.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <div>
                                        <label className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">One-Time Password (OTP)</label>
                                        <div className="relative">
                                            <Key size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                                            <input
                                                type="text"
                                                value={otp}
                                                onChange={(e) => setOtp(e.target.value)}
                                                required
                                                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors placeholder-text-muted focus:bg-white/10"
                                                placeholder="XXXXXX"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">New Password</label>
                                        <div className="relative">
                                            <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                                            <input
                                                type="password"
                                                value={newPassword}
                                                onChange={(e) => setNewPassword(e.target.value)}
                                                required
                                                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors placeholder-text-muted focus:bg-white/10"
                                                placeholder="Enter new strong password"
                                            />
                                        </div>
                                    </div>
                                </>
                            )}

                            <div className="flex justify-end gap-3 pt-2">
                                {step === 2 && (
                                    <Button variant="ghost" type="button" onClick={() => setStep(1)}>
                                        Back
                                    </Button>
                                )}
                                <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                                    {loading ? (
                                        <><Loader2 size={16} className="animate-spin mr-2" /> Processing...</>
                                    ) : (
                                        step === 1 ? "Send OTP" : "Reset Password"
                                    )}
                                </Button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ResetPasswordModal;
