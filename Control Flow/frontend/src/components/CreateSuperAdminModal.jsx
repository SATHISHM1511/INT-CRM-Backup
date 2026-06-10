import React, { useState } from "react";
import { X, Loader2, RotateCcw } from "lucide-react";
import Button from "./ui/Button";
import ResetPasswordModal from "./ResetPasswordModal";

const CreateSuperAdminModal = ({ isOpen, onClose }) => {
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(false);
    const [showResetModal, setShowResetModal] = useState(false);

    if (!isOpen && !showResetModal) return null; // Keep rendered if reset modal is open to avoid unmount issues if nested, but here they are siblings or managed. Actually better to manage reset modal in parent or here. Let's try managing here.

    if (!isOpen) return null;

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        setError(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setSuccess(false);

        try {
            const token = localStorage.getItem("cf_token"); // Auth token stored as cf_token
            const response = await fetch(`${import.meta.env.VITE_CONTROL_FLOW_BACKEND_URL}/api/super-admin/create`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(formData),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to create super admin");
            }

            setSuccess(true);
            setTimeout(() => {
                onClose();
                setSuccess(false);
                setFormData({ name: "", email: "", password: "" });
            }, 1500);

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            {isOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div
                        className="max-w-md w-full rounded-2xl overflow-hidden glass-card !p-0"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Create Super Admin"
                    >
                        <div className="p-5 border-b border-white/10 bg-white/5 flex items-center justify-between">
                            <h3 className="text-lg font-bold text-text-primary">Create Super Admin</h3>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setShowResetModal(true)}
                                    className="p-1.5 rounded-lg text-text-muted hover:text-teal hover:bg-teal/10 transition-colors mr-2"
                                    title="Reset Super Admin Password"
                                >
                                    <RotateCcw size={16} />
                                </button>
                                <button
                                    onClick={onClose}
                                    className="text-text-muted hover:text-white transition-colors"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>
                        <div className="p-6">
                            {success ? (
                                <div className="text-center py-4">
                                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-green-500/20 text-green-500 mb-3">
                                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                    </div>
                                    <p className="text-white font-medium">Super Admin Created Successfully!</p>
                                </div>
                            ) : (
                                <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
                                    {error && (
                                        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                                            {error}
                                        </div>
                                    )}
                                    <div>
                                        <label className="block text-sm font-bold text-text-primary mb-1">
                                            Name
                                        </label>
                                        <input
                                            name="name"
                                            value={formData.name}
                                            onChange={handleChange}
                                            required
                                            className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors placeholder-text-muted"
                                            placeholder="Enter full name"
                                            autoComplete="off"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-text-primary mb-1">
                                            Email
                                        </label>
                                        <input
                                            name="email"
                                            type="email"
                                            value={formData.email}
                                            onChange={handleChange}
                                            required
                                            className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors placeholder-text-muted"
                                            placeholder="Enter email address"
                                            autoComplete="new-password"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-text-primary mb-1">
                                            Password
                                        </label>
                                        <input
                                            name="password"
                                            type="password"
                                            value={formData.password}
                                            onChange={handleChange}
                                            required
                                            className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors placeholder-text-muted"
                                            placeholder="Enter strong password"
                                            autoComplete="new-password"
                                        />
                                    </div>
                                    <div className="flex justify-end gap-3 pt-2">
                                        <Button variant="ghost" type="button" onClick={onClose}>
                                            Cancel
                                        </Button>
                                        <Button type="submit" disabled={loading}>
                                            {loading ? <><Loader2 size={16} className="animate-spin mr-2" /> Creating...</> : "Create Admin"}
                                        </Button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            )}
            <ResetPasswordModal isOpen={showResetModal} onClose={() => setShowResetModal(false)} />
        </>
    );
};

export default CreateSuperAdminModal;
