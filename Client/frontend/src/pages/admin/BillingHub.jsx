// src/pages/admin/BillingHub.jsx
import React, { useState, useEffect, useMemo } from "react";
import api from "../../utils/api";
import {
    CreditCard,
    DollarSign,
    RefreshCw,
    Check,
    X,
    Search,
    ChevronLeft,
    ChevronRight,
    Download,
    AlertCircle,
    CheckCircle,
    XCircle,
    Loader
} from "lucide-react";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

// =====================================================
// CONTACT SALES MODAL
// =====================================================

const ContactModal = ({ isOpen, onClose }) => {
    if (!isOpen) return null;

    const openMail = () => {
        const a = document.createElement("a");
        a.href = "mailto:nex@skandax.nexus";
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full mx-4 p-6 relative">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
                >
                    <X size={24} />
                </button>

                <div className="text-center">
                    <div className="bg-blue-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                        <CheckCircle className="text-blue-600" size={32} />
                    </div>

                    <h3 className="text-xl font-bold text-gray-900 mb-2">
                        Contact Sales
                    </h3>
                    <p className="text-sm text-gray-500 mb-6">
                        Get a tailored quote for your organization
                    </p>

                    <div className="bg-gray-50 rounded-lg p-4 mb-6 text-left space-y-3">
                        <div className="flex items-center gap-3">
                            <span className="font-semibold text-gray-700 text-sm">
                                Phone:
                            </span>
                            <a
                                href="tel:9600563365"
                                className="text-blue-600 hover:underline font-mono text-sm"
                            >
                                9600563365
                            </a>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="font-semibold text-gray-700 text-sm">
                                Email:
                            </span>
                            <span className="text-gray-600 font-mono text-sm">
                                nex@skandax.nexus
                            </span>
                        </div>
                    </div>

                    <button
                        onClick={() => {
                            window.open(
                                "https://mail.google.com/mail/?view=cm&fs=1&to=nex@skandax.nexus",
                                "_blank"
                            );
                        }}
                        className="w-full py-3 bg-blue-900 text-white font-bold rounded-lg hover:bg-blue-800 transition-colors"
                    >
                        Contact via Email
                    </button>




                </div>
            </div>
        </div>
    );
};


// =====================================================
// PAYMENT STATUS MODAL
// =====================================================

const PaymentModal = ({ isOpen, onClose, status, data }) => {
    if (!isOpen) return null;

    const getStatusConfig = () => {
        switch (status) {
            case 'processing':
                return {
                    icon: <Loader className="animate-spin" size={48} />,
                    color: 'text-blue-600',
                    bg: 'bg-blue-50',
                    title: 'Processing Payment...',
                    message: 'Please wait while we set up your payment'
                };
            case 'success':
                return {
                    icon: <CheckCircle size={48} />,
                    color: 'text-green-600',
                    bg: 'bg-green-50',
                    title: 'Payment Initiated Successfully!',
                    message: data?.test_mode
                        ? 'Test mode: Payment order created. In production, Cashfree checkout will open.'
                        : 'Redirecting to Cashfree checkout...'
                };
            case 'error':
                return {
                    icon: <XCircle size={48} />,
                    color: 'text-red-600',
                    bg: 'bg-red-50',
                    title: 'Payment Failed',
                    message: data?.message || 'Something went wrong. Please try again.'
                };
            default:
                return null;
        }
    };

    const config = getStatusConfig();
    if (!config) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 transform transition-all">
                <div className="p-8">
                    {/* Icon */}
                    <div className={`flex justify-center mb-6 ${config.color}`}>
                        {config.icon}
                    </div>

                    {/* Title */}
                    <h3 className="text-2xl font-bold text-gray-900 text-center mb-3">
                        {config.title}
                    </h3>

                    {/* Message */}
                    <p className="text-gray-600 text-center mb-6">
                        {config.message}
                    </p>

                    {/* Order Details (on success) */}
                    {status === 'success' && data && (
                        <div className={`${config.bg} rounded-lg p-4 mb-6 space-y-2`}>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Plan:</span>
                                <span className="font-semibold text-gray-900">{data.plan_name}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Amount:</span>
                                <span className="font-semibold text-gray-900">${data.amount}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Order ID:</span>
                                <span className="font-mono text-xs text-gray-700">{data.order_id}</span>
                            </div>
                        </div>
                    )}

                    {/* Error Details */}
                    {status === 'error' && data?.error && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                            <p className="text-sm text-red-800">
                                {typeof data.error === 'string' ? data.error : JSON.stringify(data.error)}
                            </p>
                        </div>
                    )}

                    {/* Actions */}
                    {status !== 'processing' && (
                        <div className="flex gap-3">
                            <button
                                onClick={onClose}
                                className="flex-1 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold rounded-lg transition-colors"
                            >
                                Close
                            </button>
                            {status === 'error' && (
                                <button
                                    onClick={() => {
                                        onClose();
                                        // Retry logic handled by parent
                                    }}
                                    className="flex-1 px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition-colors"
                                >
                                    Try Again
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// =====================================================
// REUSABLE COMPONENTS (Inline for Admin Theme)
// =====================================================

const Card = ({ children, className = "" }) => (
    <div className={`bg-white rounded-xl shadow-md p-6 ${className}`}>
        {children}
    </div>
);

const Badge = ({ children, variant = "primary" }) => {
    const variants = {
        primary: "bg-blue-100 text-blue-800",
        success: "bg-green-100 text-green-800",
        warning: "bg-yellow-100 text-yellow-800",
        error: "bg-red-100 text-red-800",
        gray: "bg-gray-100 text-gray-800",
    };
    return (
        <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${variants[variant] || variants.primary}`}>
            {children}
        </span>
    );
};

const Button = ({ children, variant = "primary", className = "", onClick, disabled }) => {
    const baseStyle = "px-4 py-2 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2";
    const variants = {
        primary: "bg-primary-900 text-white hover:bg-primary-800 disabled:opacity-50",
        secondary: "bg-white text-primary-900 border border-primary-900 hover:bg-gray-50 disabled:opacity-50",
        outline: "bg-transparent text-gray-600 border border-gray-300 hover:bg-gray-50 disabled:opacity-50",
        danger: "bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
    };
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={`${baseStyle} ${variants[variant]} ${className}`}
        >
            {children}
        </button>
    );
};

const Toggle = ({ enabled, onChange }) => (
    <button
        type="button"
        onClick={() => onChange(!enabled)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 ${enabled ? "bg-primary-600" : "bg-gray-200"}`}
    >
        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? "translate-x-6" : "translate-x-1"}`} />
    </button>
);

// =====================================================
// SUBSCRIPTION PLANS TAB
// =====================================================

// =====================================================
// FREE TRIAL MODAL
// =====================================================

const FreeTrialModal = ({ isOpen, onClose, plan, onConfirm }) => {
    if (!isOpen || !plan) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full mx-4 overflow-hidden transform transition-all scale-100">
                <div className="p-6 text-center">
                    <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
                        <AlertCircle className="text-blue-600" size={32} />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Get the Free Trial</h3>
                    <p className="text-gray-600 mb-4 text-sm">
                        Experience full features for <strong>{plan.name}</strong>.
                    </p>
                    <ul className="text-left text-sm text-gray-500 mb-6 space-y-3 bg-gray-50 p-4 rounded-lg">
                        <li className="flex items-center gap-3">
                            <CheckCircle size={18} className="text-green-500 flex-shrink-0" /> <span><strong>15 Days</strong> Free Access</span>
                        </li>
                        <li className="flex items-center gap-3">
                            <CheckCircle size={18} className="text-green-500 flex-shrink-0" /> <span>Limited to <strong>{plan.name}</strong> features</span>
                        </li>
                        <li className="flex items-center gap-3">
                            <CheckCircle size={18} className="text-green-500 flex-shrink-0" /> <span><strong>₹1</strong> Verification Charge</span>
                        </li>
                    </ul>
                    <div className="flex gap-3">
                        <button onClick={onClose} className="flex-1 py-2.5 border border-gray-300 rounded-lg text-gray-600 font-semibold hover:bg-gray-50 transition-colors">Cancel</button>
                        <button onClick={onConfirm} className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors shadow-md">Get Free Trial</button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const UpgradeReminderModal = ({ isOpen, onClose, daysLeft }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 p-6 relative border-t-4 border-yellow-500 animate-in fade-in zoom-in duration-300">
                <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>
                <div className="flex items-center gap-3 mb-3">
                    <AlertCircle className="text-yellow-600" size={28} />
                    <h3 className="text-xl font-bold text-gray-900">Trial Expiring Soon!</h3>
                </div>
                <p className="text-gray-600 mb-6 ml-10">Your free trial ends in <span className="font-bold text-red-600 text-lg">{daysLeft} days</span>. Upgrade/Renew now to continue using premium features without interruption.</p>
                <div className="ml-10">
                    <button onClick={onClose} className="w-full py-3 bg-primary-900 text-white font-bold rounded-lg hover:bg-primary-800 transition-colors shadow-lg">Upgrade / Renew Plan</button>
                </div>
            </div>
        </div>
    );
};

const SubscriptionPlans = () => {
    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [currentPlan, setCurrentPlan] = useState(null);
    const [billingCycle, setBillingCycle] = useState("monthly");
    const [processing, setProcessing] = useState(null);
    const [paymentModal, setPaymentModal] = useState({ isOpen: false, status: null, data: null });
    const [contactModal, setContactModal] = useState(false); // Contact Modal State

    // Step 1: Configuration Modal State
    const [configModal, setConfigModal] = useState({ isOpen: false, plan: null });
    const [userCounts, setUserCounts] = useState({ admins: 0, employees: 0 });
    const [gstNumber, setGstNumber] = useState("");
    const [currency, setCurrency] = useState("INR");

    // Free Trial State
    const [freeTrialModal, setFreeTrialModal] = useState({ isOpen: false, plan: null });
    const [reminderModal, setReminderModal] = useState({ isOpen: false, daysLeft: 0 });

    // Step 2: Confirmation Modal State
    const [confirmModal, setConfirmModal] = useState({ isOpen: false, details: null });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [plansRes, subRes] = await Promise.all([
                    api.get("/billing/plans"),
                    api.get("/billing/subscription")
                ]);
                setPlans(plansRes.data);
                setCurrentPlan(subRes.data);
            } catch (err) {
                console.error("Error fetching plans", err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
        fetchData();
    }, []);

    // Reminder Check Effect
    useEffect(() => {
        if (currentPlan && currentPlan.is_trial && currentPlan.status === 'trial') {
            // Calculate days left
            let daysLeft = 0;
            if (currentPlan.trial_days_remaining !== undefined) {
                daysLeft = currentPlan.trial_days_remaining;
            } else {
                // Fallback calculation
                const now = new Date();
                const end = new Date(currentPlan.next_billing_date);
                daysLeft = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
            }

            if (daysLeft <= 3 && daysLeft >= 0) {
                setReminderModal({ isOpen: true, daysLeft });
            }
        }
    }, [currentPlan]);

    // Initialize counters when config modal opens
    useEffect(() => {
        if (configModal.isOpen && configModal.plan) {
            const planName = configModal.plan.name;
            if (planName === "Basic") {
                setUserCounts({ admins: 5, employees: 25 }); // Total 30
            } else if (planName === "Pro") {
                setUserCounts({ admins: 10, employees: 90 }); // Total 100
            } else {
                setUserCounts({ admins: 10, employees: 140 }); // Total 150
            }
        }
    }, [configModal.isOpen, configModal.plan]);

    // Calculate Pricing
    const pricingDetails = useMemo(() => {
        if (!configModal.plan) return { totalUsers: 0, amount: 0, currency };

        const totalUsers = userCounts.admins + userCounts.employees;
        const planName = configModal.plan.name;
        let amount = 0;

        // NEW PRICING RULES (PER USER)
        // Base Price: ₹100
        // Monthly (60% OFF): ₹40 (USD 0.48)
        // Yearly (85% OFF): ₹15 (USD 0.18)

        const RATE_MONTHLY_INR = 40;
        const RATE_YEARLY_INR = 15;
        const RATE_MONTHLY_USD = 0.48;
        const RATE_YEARLY_USD = 0.18;

        const rateInr = billingCycle === "monthly" ? RATE_MONTHLY_INR : RATE_YEARLY_INR;
        const rateUsd = billingCycle === "monthly" ? RATE_MONTHLY_USD : RATE_YEARLY_USD;
        // Multiplier is 1 for monthly, 12 for yearly (to show total amount)
        const multiplier = billingCycle === "monthly" ? 1 : 12;

        let payableUsers = totalUsers;

        // Apply Paid User Caps
        if (planName === "Basic") {
            // Max 30, all paid
            payableUsers = Math.min(totalUsers, 30);
        } else if (planName === "Pro") {
            // Max 100 paid, +10 free = 110 total
            payableUsers = Math.min(totalUsers, 100);
        } else if (planName === "Enterprise") {
            // Max 150 paid, +20 free = 170 total
            payableUsers = Math.min(totalUsers, 150);
        }

        if (currency === "INR") {
            amount = payableUsers * rateInr * multiplier;
        } else {
            amount = payableUsers * rateUsd * multiplier;
            amount = parseFloat(amount.toFixed(2));
        }

        return { totalUsers, amount, currency };
    }, [userCounts, configModal.plan, billingCycle, currency]);

    // Helper to check max limits (SELECTABLE LIMITS)
    const getMaxUsers = (planName) => {
        if (planName === "Basic") return 30;
        if (planName === "Pro") return 110; // 100 Paid + 10 Free
        if (planName === "Enterprise") return 170; // 150 Paid + 20 Free
        return 170;
    };


    const closeModal = () => {
        setPaymentModal({ isOpen: false, status: null, data: null });
    };

    const loadCashfreeSDK = () => {
        return new Promise((resolve, reject) => {
            if (window.Cashfree) {
                resolve(window.Cashfree);
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
            script.async = true;
            script.onload = () => window.Cashfree ? resolve(window.Cashfree) : reject(new Error('Cashfree SDK loaded but not available'));
            script.onerror = () => reject(new Error('Failed to load Cashfree SDK'));
            document.head.appendChild(script);
        });
    };

    // Step 1: Open Config Modal
    const initiateUpgrade = (plan) => {
        setConfigModal({ isOpen: true, plan });
        setGstNumber("");
    };

    // Step 2: Proceed to Confirmation
    const handleProceedToConfirm = () => {
        setConfirmModal({
            isOpen: true,
            details: {
                plan: configModal.plan,
                billingCycle: billingCycle,
                admins: userCounts.admins,
                employees: userCounts.employees,
                totalUsers: pricingDetails.totalUsers,
                amount: pricingDetails.amount,
                currency: pricingDetails.currency,
                gstNumber: gstNumber
            }
        });
        setConfigModal({ isOpen: false, plan: null });
    };

    // Step 3: Trigger Payment
    const handleFinalPayment = async () => {
        const { plan, amount } = confirmModal.details;
        const planId = plan.id;

        setConfirmModal({ isOpen: false, details: null }); // Close confirm modal

        try {
            setProcessing(planId);
            setPaymentModal({ isOpen: true, status: 'processing', data: null });

            console.log("Creating payment order for plan:", planId, "Amount:", amount);

            // Calculate Final Amount with GST
            const gstAmount = amount * 0.18; // 18% GST
            const finalAmount = amount + gstAmount;

            // Create payment order (Dynamic Payload)
            const payload = {
                plan: plan.name.toLowerCase(),
                admins: confirmModal.details.admins,
                employees: confirmModal.details.employees,
                total_users: confirmModal.details.totalUsers,
                amount: finalAmount, // Send FINAL amount including GST
                currency: confirmModal.details.currency,
                gst_number: confirmModal.details.gstNumber,
                // Additional context
                plan_id: planId,
                billing_cycle: billingCycle
            };

            const response = await api.post("/billing/create-order", payload);

            if (response.data.success && response.data.payment_session_id) {
                setPaymentModal({ isOpen: false, status: null, data: null });
                const Cashfree = await loadCashfreeSDK();
                const cashfree = Cashfree({ mode: "sandbox" });

                const checkoutOptions = {
                    paymentSessionId: response.data.payment_session_id,
                    redirectTarget: "_modal",
                    returnUrl: `${window.location.origin}/admin/billing?payment=success&order_id=${response.data.order_id}`,
                    onPaymentSuccess: function (data) {
                        setPaymentModal({
                            isOpen: true,
                            status: 'success',
                            data: { ...response.data, message: 'Payment completed successfully!' }
                        });
                        setTimeout(() => window.location.reload(), 2000);
                    },
                    onPaymentFailure: function (data) {
                        setPaymentModal({
                            isOpen: true,
                            status: 'error',
                            data: { message: 'Payment failed', error: data.errorMessage || 'Payment was not completed' }
                        });
                    }
                };
                cashfree.checkout(checkoutOptions);
            } else {
                setPaymentModal({
                    isOpen: true,
                    status: 'error',
                    data: { message: 'Failed to create payment order', error: response.data }
                });
            }
        } catch (err) {
            console.error("Error creating order:", err);
            const errorMessage = err.response?.data?.message || "Payment initiation failed";
            const errorDetails = err.response?.data?.error || err.message;
            setPaymentModal({ isOpen: true, status: 'error', data: { message: errorMessage, error: errorDetails } });
        } finally {
            setProcessing(null);
        }
    };


    const handleFreeTrialPayment = async () => {
        const plan = freeTrialModal.plan;
        if (!plan) return;

        const planId = plan.id;
        setFreeTrialModal({ isOpen: false, plan: null });

        try {
            setProcessing(planId);
            setPaymentModal({ isOpen: true, status: 'processing', data: null });

            console.log("Initiating Free Trial for:", plan.name);

            // Payload for Free Trial (₹1 Charge)
            const payload = {
                plan: plan.name.toLowerCase(),
                admins: plan.name === "Basic" ? 5 : (plan.name === "Pro" ? 10 : 10), // Default mins
                employees: plan.name === "Basic" ? 25 : (plan.name === "Pro" ? 90 : 140),
                total_users: plan.name === "Basic" ? 30 : (plan.name === "Pro" ? 100 : 150),
                amount: 1, // FIXED ₹1 CHARGE
                currency: "INR",
                gst_number: "", // No GST for trial
                plan_id: planId,
                billing_cycle: "monthly" // Default
            };

            const response = await api.post("/billing/create-order", payload);

            if (response.data.success && response.data.payment_session_id) {
                setPaymentModal({ isOpen: false, status: null, data: null });
                const Cashfree = await loadCashfreeSDK();
                const cashfree = Cashfree({ mode: "sandbox" });

                const checkoutOptions = {
                    paymentSessionId: response.data.payment_session_id,
                    redirectTarget: "_modal",
                    returnUrl: `${window.location.origin}/admin/billing?payment=success&is_trial=true&order_id=${response.data.order_id}`,
                    onPaymentSuccess: function (data) {
                        setPaymentModal({
                            isOpen: true,
                            status: 'success',
                            data: { ...response.data, message: 'Free Trial Activated Successfully!' }
                        });
                        setTimeout(() => window.location.reload(), 2000);
                    },
                    onPaymentFailure: function (data) {
                        setPaymentModal({
                            isOpen: true,
                            status: 'error',
                            data: { message: 'Verification Failed', error: data.errorMessage || 'Payment was not completed' }
                        });
                    }
                };
                cashfree.checkout(checkoutOptions);
            } else {
                throw new Error("Failed to init trial");
            }

        } catch (err) {
            console.error("Trial Error:", err);
            setPaymentModal({ isOpen: true, status: 'error', data: { message: "Trial Activation Failed", error: err.message } });
        } finally {
            setProcessing(null);
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading plans...</div>;

    return (
        <div className="space-y-8">
            {/* Payment Status Modal */}
            <PaymentModal
                isOpen={paymentModal.isOpen}
                onClose={closeModal}
                status={paymentModal.status}
                data={paymentModal.data}
            />

            <ContactModal
                isOpen={contactModal}
                onClose={() => setContactModal(false)}
            />

            {/* ADDITIONAL MODALS */}
            <FreeTrialModal
                isOpen={freeTrialModal.isOpen}
                plan={freeTrialModal.plan}
                onClose={() => setFreeTrialModal({ isOpen: false, plan: null })}
                onConfirm={handleFreeTrialPayment}
            />

            <UpgradeReminderModal
                isOpen={reminderModal.isOpen}
                daysLeft={reminderModal.daysLeft}
                onClose={() => setReminderModal({ ...reminderModal, isOpen: false })}
            />

            {/* STEP 1: CONFIGURATION POPUP */}
            {configModal.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full mx-4 overflow-hidden">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <h3 className="text-xl font-bold text-gray-900">Configure {configModal.plan.name} Plan</h3>
                            <button onClick={() => setConfigModal({ isOpen: false, plan: null })} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Admin Counter */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Number of Admins</label>
                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => setUserCounts(p => ({ ...p, admins: Math.max(1, p.admins - 1) }))}
                                        className="w-10 h-10 rounded-lg border border-gray-300 flex items-center justify-center hover:bg-gray-50 text-gray-600 font-bold"
                                    >-</button>
                                    <input
                                        type="number"
                                        value={userCounts.admins}
                                        onChange={(e) => {
                                            const val = parseInt(e.target.value) || 0;
                                            const max = getMaxUsers(configModal.plan.name);
                                            const currentEmployees = userCounts.employees;
                                            if (val + currentEmployees <= max) {
                                                setUserCounts(p => ({ ...p, admins: Math.max(1, val) }));
                                            }
                                        }}
                                        className="flex-1 h-10 border border-gray-300 rounded-lg text-center font-semibold"
                                    />
                                    <button
                                        onClick={() => {
                                            const max = getMaxUsers(configModal.plan.name);
                                            if (userCounts.admins + userCounts.employees < max) {
                                                setUserCounts(p => ({ ...p, admins: p.admins + 1 }));
                                            }
                                        }}
                                        disabled={userCounts.admins + userCounts.employees >= getMaxUsers(configModal.plan.name)}
                                        className="w-10 h-10 rounded-lg border border-gray-300 flex items-center justify-center hover:bg-gray-50 text-gray-600 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                                    >+</button>
                                </div>
                            </div>

                            {/* Employee Counter */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Number of Employees</label>
                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => setUserCounts(p => ({ ...p, employees: Math.max(0, p.employees - 1) }))}
                                        className="w-10 h-10 rounded-lg border border-gray-300 flex items-center justify-center hover:bg-gray-50 text-gray-600 font-bold"
                                    >-</button>
                                    <input
                                        type="number"
                                        value={userCounts.employees}
                                        onChange={(e) => {
                                            const val = parseInt(e.target.value) || 0;
                                            const max = getMaxUsers(configModal.plan.name);
                                            const currentAdmins = userCounts.admins;
                                            if (val + currentAdmins <= max) {
                                                setUserCounts(p => ({ ...p, employees: Math.max(0, val) }));
                                            }
                                        }}
                                        className="flex-1 h-10 border border-gray-300 rounded-lg text-center font-semibold"
                                    />
                                    <button
                                        onClick={() => {
                                            const max = getMaxUsers(configModal.plan.name);
                                            if (userCounts.admins + userCounts.employees < max) {
                                                setUserCounts(p => ({ ...p, employees: p.employees + 1 }));
                                            }
                                        }}
                                        disabled={userCounts.admins + userCounts.employees >= getMaxUsers(configModal.plan.name)}
                                        className="w-10 h-10 rounded-lg border border-gray-300 flex items-center justify-center hover:bg-gray-50 text-gray-600 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                                    >+</button>
                                </div>
                                {getMaxUsers(configModal.plan.name) !== Infinity && (
                                    <p className="text-xs text-gray-500 mt-2">
                                        Max availability: {getMaxUsers(configModal.plan.name)} users for this plan.
                                    </p>
                                )}
                            </div>

                            {/* GST Number Field */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">GST Number (If available)</label>
                                <input
                                    type="text"
                                    value={gstNumber}
                                    onChange={(e) => setGstNumber(e.target.value)}
                                    placeholder="Enter GST Number"
                                    className="w-full h-10 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 uppercase"
                                />
                            </div>

                            <div className="border-t border-gray-100 pt-4">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-gray-600">Total Users</span>
                                    <span className="font-semibold text-gray-900">{pricingDetails.totalUsers}</span>
                                </div>
                                <div className="flex justify-between items-center text-lg">
                                    <span className="font-bold text-gray-800">Total Amount ({pricingDetails.currency})</span>
                                    <span className="font-extrabold text-primary-600">
                                        {pricingDetails.currency === 'USD' ? '$' : '₹'}{pricingDetails.amount.toLocaleString()}
                                    </span>
                                </div>
                                {configModal.plan.name === "Enterprise" && (
                                    <p className="text-xs text-gray-500 mt-1 text-right">
                                        {/* *Flat Pricing - Unlimited Users */}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="p-6 bg-gray-50 border-t border-gray-100 flex justify-between items-center gap-4">
                            {!configModal.plan.name.toLowerCase().includes("trial") && (
                                <button
                                    onClick={() => {
                                        setFreeTrialModal({ isOpen: true, plan: configModal.plan });
                                        setConfigModal({ isOpen: false, plan: null });
                                    }}
                                    className="text-blue-600 font-bold hover:text-blue-800 hover:underline transition-colors text-sm"
                                >
                                    Start 15-Day Free Trial
                                </button>
                            )}

                            <div className="flex gap-3 ml-auto">
                                <button
                                    onClick={() => setConfigModal({ isOpen: false, plan: null })}
                                    className="px-5 py-2.5 rounded-lg border border-gray-300 text-gray-600 font-semibold hover:bg-white transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleProceedToConfirm}
                                    className="px-5 py-2.5 rounded-lg bg-primary-900 text-white font-semibold hover:bg-primary-800 transition-colors shadow-lg"
                                    disabled={pricingDetails.totalUsers < 1}
                                >
                                    Proceed
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* STEP 2: CONFIRMATION POPUP */}
            {confirmModal.isOpen && confirmModal.details && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 overflow-hidden">
                        <div className="p-6 border-b border-gray-100">
                            <h3 className="text-xl font-bold text-gray-900 mb-1">Confirm Subscription</h3>
                            <p className="text-sm text-gray-500">Please review your plan details</p>
                        </div>

                        <div className="p-6 space-y-4">
                            <div className="bg-blue-50 rounded-lg p-4 border border-blue-100">
                                <div className="flex justify-between items-center mb-1">
                                    <span className="text-blue-800 font-medium">Plan</span>
                                    <span className="text-blue-900 font-bold text-lg">{confirmModal.details.plan.name}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm text-blue-700">
                                    <span>Billing Cycle</span>
                                    <span className="capitalize">{confirmModal.details.billingCycle}</span>
                                </div>
                            </div>

                            <div className="space-y-2 text-sm text-gray-600">
                                <div className="flex justify-between">
                                    <span>Admins</span>
                                    <span className="font-medium text-gray-900">{confirmModal.details.admins}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Employees</span>
                                    <span className="font-medium text-gray-900">{confirmModal.details.employees}</span>
                                </div>
                                <div className="border-t border-dashed border-gray-200 my-2"></div>
                                <div className="flex justify-between text-base font-semibold text-gray-900">
                                    <span>Total Users</span>
                                    <span>{confirmModal.details.totalUsers}</span>
                                </div>
                            </div>

                            <div className="mt-6 pt-4 border-t border-gray-200">
                                {/* GST Calculation Display */}
                                <div className="flex justify-between items-center mb-2 text-sm text-gray-600">
                                    <span>Subtotal</span>
                                    <span>
                                        {confirmModal.details.currency === 'USD' ? '$' : '₹'}
                                        {confirmModal.details.amount.toLocaleString()}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center mb-3 text-sm text-gray-600">
                                    <span>GST (18%)</span>
                                    <span>
                                        {confirmModal.details.currency === 'USD' ? '$' : '₹'}
                                        {(confirmModal.details.amount * 0.18).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                </div>

                                <div className="flex justify-between items-end border-t border-gray-100 pt-3">
                                    <span className="text-gray-800 font-bold">Amount to Pay</span>
                                    <span className="text-2xl font-bold text-green-600">
                                        {confirmModal.details.currency === 'USD' ? '$' : '₹'}
                                        {(confirmModal.details.amount + (confirmModal.details.amount * 0.18)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                </div>
                                <p className="text-xs text-gray-400 mt-1 text-center">
                                    Secure payment via Cashfree
                                </p>
                            </div>
                        </div>

                        <div className="p-6 bg-gray-50 border-t border-gray-100 flex gap-3">
                            <button
                                onClick={() => setConfirmModal({ isOpen: false, details: null })}
                                className="flex-1 px-5 py-3 rounded-lg border border-gray-300 text-gray-600 font-semibold hover:bg-white transition-colors"
                            >
                                Back
                            </button>
                            <button
                                onClick={handleFinalPayment}
                                className="flex-1 px-5 py-3 rounded-lg bg-green-600 text-white font-semibold hover:bg-green-700 transition-colors shadow-md flex items-center justify-center gap-2"
                            >
                                <CheckCircle size={18} />
                                Confirm & Pay
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Toggles */}
            <div className="flex flex-col md:flex-row items-center justify-center gap-8">
                {/* Billing Cycle Toggle */}
                <div className="flex items-center gap-4">
                    <span className={`font-semibold ${billingCycle === "monthly" ? "text-primary-900" : "text-gray-400"}`}>
                        Monthly <span className="text-green-600 text-sm font-normal">(60% OFF)</span>
                    </span>
                    <Toggle enabled={billingCycle === "yearly"} onChange={() => setBillingCycle(billingCycle === "monthly" ? "yearly" : "monthly")} />
                    <span className={`font-semibold ${billingCycle === "yearly" ? "text-primary-900" : "text-gray-400"}`}>
                        Yearly <span className="text-green-600 text-sm font-normal">(85% OFF)</span>
                    </span>
                </div>

                {/* Currency Toggle */}
                <div className="flex items-center gap-4 border-l pl-8 border-gray-200">
                    <span className={`font-semibold ${currency === "INR" ? "text-primary-900" : "text-gray-400"}`}>INR (₹)</span>
                    <Toggle enabled={currency === "USD"} onChange={() => setCurrency(currency === "INR" ? "USD" : "INR")} />
                    <span className={`font-semibold ${currency === "USD" ? "text-primary-900" : "text-gray-400"}`}>USD ($)</span>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {plans.map((plan) => {
                    const isCurrent = currentPlan?.current_plan_id === plan.id && currentPlan?.subscription?.status === 'active';
                    const isProcessing = processing === plan.id;

                    // Display Pricing Constants
                    const DISPLAY_RATE_MONTHLY_INR = 40;
                    const DISPLAY_RATE_YEARLY_INR = 15;
                    const DISPLAY_RATE_MONTHLY_USD = 0.48;
                    const DISPLAY_RATE_YEARLY_USD = 0.18;

                    // Calculate "Starting at" or "Fixed" price for display
                    let displayPrice = "";
                    let displayPeriod = billingCycle === 'monthly' ? '/mo' : '/yr';

                    const rateInr = billingCycle === "monthly" ? DISPLAY_RATE_MONTHLY_INR : DISPLAY_RATE_YEARLY_INR;
                    const rateUsd = billingCycle === "monthly" ? DISPLAY_RATE_MONTHLY_USD : DISPLAY_RATE_YEARLY_USD;
                    const months = billingCycle === "monthly" ? 1 : 12;

                    // We show the max paid price for consistency with the "Enterprise" visual style in the mockup, 
                    // OR we show per user? The visual usually just shows the big number.
                    // For Pro/Basic, usually it's "Starts at X" or "X / user". 
                    // But previous code showed Total Amount for Max Users.
                    // Let's stick to showing the Total Amount for the Max Paid Users.

                    let maxPaidUsers = 30; // Basic
                    if (plan.name === "Pro") maxPaidUsers = 100;
                    if (plan.name === "Enterprise") maxPaidUsers = 150;

                    if (currency === "INR") {
                        displayPrice = `₹${(maxPaidUsers * rateInr * months).toLocaleString()}`;
                    } else {
                        displayPrice = `$${(maxPaidUsers * rateUsd * months).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                    }

                    return (
                        <Card
                            key={plan.id}
                            className={`relative flex flex-col h-full border-2 transition-all ${plan.is_popular ? "border-primary-500 shadow-xl scale-105 z-10" : "border-transparent hover:border-gray-200"}`}
                        >
                            {plan.is_popular && (
                                <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                                    <span className="bg-primary-500 text-white px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide">
                                        Most Popular
                                    </span>
                                </div>
                            )}

                            <div className="text-center mb-6">
                                <h3 className="text-xl font-bold text-gray-900 mb-2">{plan.name}</h3>
                                <div className="flex flex-col items-center px-4">
                                    <div className="flex items-baseline justify-center gap-1">
                                        <span className="text-4xl font-extrabold text-gray-900">
                                            {displayPrice}
                                        </span>
                                        <span className="text-gray-500 font-medium">{displayPeriod}</span>
                                    </div>
                                    <div className="text-sm text-gray-500 mt-1">
                                        For {maxPaidUsers} Paid Users
                                        {(plan.name === "Pro" || plan.name === "Enterprise") && (
                                            <span className="text-green-600 font-bold block">
                                                + {plan.name === "Pro" ? 10 : 20} Free Users
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <ul className="space-y-3 mb-8 flex-1">
                                {plan.name === "Basic" ? (
                                    [
                                        "Up to 30 users",
                                        `${currency === "INR" ? "₹" : "$"}${currency === "INR" ? rateInr : rateUsd} / user / month`,
                                        "Email support",
                                        "Basic analytics"
                                    ].map((f, i) => (
                                        <li key={i} className="flex items-start gap-3">
                                            <Check size={18} className="text-green-500 flex-shrink-0 mt-0.5" />
                                            <span className="text-gray-600 text-sm">{f}</span>
                                        </li>
                                    ))
                                ) : plan.name === "Pro" ? (
                                    [
                                        "Up to 100 Paid users",
                                        "+10 Free users (110 Total)",
                                        `${currency === "INR" ? "₹" : "$"}${currency === "INR" ? (billingCycle === "monthly" ? "36.36" : "13.63") : (billingCycle === "monthly" ? "0.48" : "0.18")} / user / month`,
                                        // "50GB storage",
                                        "Priority support",
                                        "Advanced analytics"
                                    ].map((f, i) => (
                                        <li key={i} className="flex items-start gap-3">
                                            <Check size={18} className="text-green-500 flex-shrink-0 mt-0.5" />
                                            <span className="text-gray-600 text-sm">{f}</span>
                                        </li>
                                    ))
                                ) : (
                                    [
                                        "Up to 150 Paid users",
                                        "+20 Free users (170 Total)",
                                        `${currency === "INR" ? "₹" : "$"}${currency === "INR" ? (billingCycle === "monthly" ? "35.29" : "13.23") : (billingCycle === "monthly" ? "0.48" : "0.18")} / user / month`,
                                        // "500GB storage",
                                        "24/7 support",
                                        "Dedicated account manager",
                                        // "SSO & SAML"
                                    ].map((f, i) => (
                                        <li key={i} className="flex items-start gap-3">
                                            <Check size={18} className="text-green-500 flex-shrink-0 mt-0.5" />
                                            <span className="text-gray-600 text-sm">{f}</span>
                                        </li>
                                    ))
                                )}
                            </ul>

                            <Button
                                variant={isCurrent ? "outline" : plan.is_popular ? "primary" : "secondary"}
                                className="w-full"
                                disabled={isCurrent || isProcessing}
                                onClick={() => !isCurrent && initiateUpgrade(plan)}
                            >
                                {isProcessing ? "Processing..." : isCurrent ? "Current Plan" : "Upgrade"}
                            </Button>
                        </Card>
                    );
                })}

                {/* Custom Enterprise Card */}
                <Card className="relative flex flex-col h-full border-2 border-transparent hover:border-gray-200 transition-all">
                    <div className="text-center mb-6">
                        <h3 className="text-xl font-bold text-gray-900 mb-2">Custom Enterprise</h3>
                        <div className="flex flex-col items-center px-4">
                            <div className="flex items-baseline justify-center gap-1">
                                <span className="text-4xl font-extrabold text-gray-900">Custom</span>
                            </div>
                            <div className="text-sm text-gray-500 mt-1">
                                Unlimited possibilities
                            </div>
                        </div>
                    </div>

                    <ul className="space-y-3 mb-8 flex-1">
                        {[
                            "Fully customizable users",
                            "Custom pricing options",
                            "Dedicated support team",
                            "On-premise deployment options",
                            "Custom integrations",
                            // "SLA guarantees"
                        ].map((f, i) => (
                            <li key={i} className="flex items-start gap-3">
                                <Check size={18} className="text-green-500 flex-shrink-0 mt-0.5" />
                                <span className="text-gray-600 text-sm">{f}</span>
                            </li>
                        ))}
                    </ul>

                    <Button
                        variant="secondary"
                        className="w-full"
                        onClick={() => setContactModal(true)}
                    >
                        Contact
                    </Button>
                </Card>
            </div>
        </div >
    );
};

// =====================================================
// PAYMENT HISTORY TAB
// =====================================================

const PaymentsHistory = () => {
    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [page, setPage] = useState(1);
    const ITEMS_PER_PAGE = 5;

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const res = await api.get("/billing/history");
                setPayments(res.data);
            } catch (err) {
                console.error("Error fetching history", err);
            } finally {
                setLoading(false);
            }
        };
        fetchHistory();
    }, []);

    const handleRetry = async (id) => {
        try {
            await api.post(`/billing/retry-payment/${id}`);
            // Refresh
            const res = await api.get("/billing/history");
            setPayments(res.data);
        } catch (err) {
            alert("Failed to retry payment");
        }
    };

    const handleDownload = async (invoiceId) => {
        try {
            const response = await api.get(`/billing/download-invoice/${invoiceId}`, {
                responseType: 'blob', // Important: This tells Axios to handle the response as a binary blob
            });

            // Create a Blob from the response data
            const pdfBlob = new Blob([response.data], { type: 'application/pdf' });

            // Create a temporary URL for the Blob
            const url = window.URL.createObjectURL(pdfBlob);

            // Create a temporary anchor element to trigger the download
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `INV_${invoiceId}.pdf`); // Set the filename
            document.body.appendChild(link);

            // Trigger download
            link.click();

            // Cleanup
            link.parentNode.removeChild(link);
            window.URL.revokeObjectURL(url);

        } catch (err) {
            console.error("Download failed:", err);
            alert("Failed to download invoice. Please try again.");
        }
    };

    const filtered = useMemo(() => {
        return payments.filter(p => {
            const matchSearch = p.invoice_id.toLowerCase().includes(searchTerm.toLowerCase()) || p.amount.toString().includes(searchTerm);
            const matchStatus = statusFilter === "all" || p.status === statusFilter;
            return matchSearch && matchStatus;
        });
    }, [payments, searchTerm, statusFilter]);

    const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
    const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

    if (loading) return <div>Loading history...</div>;

    return (
        <Card>
            {/* Filters */}
            <div className="flex flex-col md:flex-row gap-4 mb-6 justify-between">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search invoice ID or amount..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                    />
                </div>
                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-4 py-2 rounded-lg border border-gray-300 bg-white focus:ring-2 focus:ring-primary-500 outline-none"
                >
                    <option value="all">All Status</option>
                    <option value="paid">Paid</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                </select>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-gray-50 border-b border-gray-200">
                            <th className="py-3 px-4 font-semibold text-gray-600">Invoice ID</th>
                            <th className="py-3 px-4 font-semibold text-gray-600">Date</th>
                            <th className="py-3 px-4 font-semibold text-gray-600">Amount</th>
                            <th className="py-3 px-4 font-semibold text-gray-600">Status</th>
                            <th className="py-3 px-4 font-semibold text-gray-600">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {paginated.length > 0 ? paginated.map((p) => (
                            <tr key={p.id} className="border-b border-gray-100 hover:bg-gray-50">
                                <td className="py-3 px-4 font-medium text-primary-600">{p.invoice_id}</td>
                                <td className="py-3 px-4 text-gray-600">{p.payment_date}</td>
                                <td className="py-3 px-4 font-bold text-gray-800">
                                    {(p.currency === "INR" || p.payment_currency === "INR" || p.amount > 500) ? "₹" : "$"}
                                    {p.amount}
                                </td>
                                <td className="py-3 px-4">
                                    <Badge variant={p.status === "paid" ? "success" : p.status === "failed" ? "error" : "warning"}>
                                        {p.status.toUpperCase()}
                                    </Badge>
                                </td>
                                <td className="py-3 px-4">
                                    {p.status === "failed" ? (
                                        <button onClick={() => handleRetry(p.invoice_id)} className="text-red-600 hover:text-red-800 text-sm font-semibold flex items-center gap-1">
                                            <RefreshCw size={14} /> Retry
                                        </button>
                                    ) : (
                                        <button onClick={() => handleDownload(p.invoice_id)} className="text-blue-600 hover:text-blue-800 text-sm font-semibold flex items-center gap-1">
                                            <Download size={14} /> Download
                                        </button>
                                    )}
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan="5" className="py-8 text-center text-gray-500">No payments found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between mt-4 border-t pt-4 border-gray-100">
                <span className="text-sm text-gray-500">
                    Page {page} of {totalPages || 1}
                </span>
                <div className="flex gap-2">
                    <button
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={page === 1}
                        className="p-2 rounded hover:bg-gray-100 disabled:opacity-50"
                    >
                        <ChevronLeft size={20} className="text-gray-600" />
                    </button>
                    <button
                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                        disabled={page === totalPages || totalPages === 0}
                        className="p-2 rounded hover:bg-gray-100 disabled:opacity-50"
                    >
                        <ChevronRight size={20} className="text-gray-600" />
                    </button>
                </div>
            </div>
        </Card>
    );
};

// =====================================================
// RENEWALS TAB
// =====================================================

const RenewalsView = ({ navigateToPlans }) => {
    const [sub, setSub] = useState(null);
    const [planUsage, setPlanUsage] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showDetails, setShowDetails] = useState(false);

    useEffect(() => {
        const fetchAll = async () => {
            try {
                const [subRes, usageRes] = await Promise.allSettled([
                    api.get("/billing/subscription"),
                    api.get("/billing/plan-usage")
                ]);
                if (subRes.status === 'fulfilled') setSub(subRes.value.data);
                if (usageRes.status === 'fulfilled') setPlanUsage(usageRes.value.data);
            } catch (err) {
                console.error("Error fetching subscription", err);
            } finally {
                setLoading(false);
            }
        };
        fetchAll();
    }, []);

    const handleToggleAutoRenew = async () => {
        if (!sub) return;
        try {
            const res = await api.post("/billing/toggle-autorenew");
            setSub(prev => ({ ...prev, auto_renew: res.data.auto_renew }));
        } catch (err) {
            alert("Failed to update auto-renew");
        }
    };

    if (loading) return <div>Loading...</div>;
    if (!sub) return <div>No active subscription found.</div>;

    const daysRemaining = sub.is_trial ? 30 : Math.max(0, Math.ceil((new Date(sub.next_billing_date) - new Date()) / (1000 * 60 * 60 * 24)));
    const progress = Math.min(100, ((30 - daysRemaining) / 30) * 100);

    const isTrial = sub.is_trial || sub.status === "trial";
    const symbol = sub.currency === "INR" ? "₹" : "$";

    // ── Plan Usage bar helper ──
    const UsageBar = ({ current, max, label, color }) => {
        const pct = max ? Math.min(100, Math.round((current / max) * 100)) : 0;
        const danger = pct >= 90;
        return (
            <div className="space-y-1">
                <div className="flex justify-between text-sm">
                    <span className="text-gray-600 font-medium">{label}</span>
                    <span className={`font-bold ${danger ? 'text-red-600' : 'text-gray-900'}`}>
                        {max !== null ? <>{current} / {max} <span className="text-gray-400 font-normal">({Math.max(0, max - current)} remaining)</span></> : <span className="text-gray-400">Unlimited (Trial)</span>}
                    </span>
                </div>
                {max !== null && (
                    <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                        <div
                            className={`h-full rounded-full transition-all duration-500 ${danger ? 'bg-red-500' : color}`}
                            style={{ width: `${pct}%` }}
                        />
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Current Plan Card */}
                <Card className={`border-l-4 ${isTrial ? "border-green-500" : "border-primary-500"}`}>
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className="text-gray-500 font-medium text-sm">Current Plan</p>
                            <h2 className="text-3xl font-bold text-gray-900 mt-1">{sub.plan?.name || "Unknown"}</h2>
                        </div>
                        <Badge variant={isTrial ? "success" : (sub.status === "active" ? "success" : "error")}>
                            {isTrial ? "FREE TRIAL" : sub.status.toUpperCase()}
                        </Badge>
                    </div>

                    {/* Plan Details (Visible for Trial too) */}
                    <div className="space-y-3 mb-6">
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-600">
                                {isTrial ? "Trial Cost" : "Monthly Cost"}
                            </span>
                            <span className="font-semibold text-gray-900">
                                {isTrial ? `${symbol}1.00 (One-time)` : `${symbol}${sub.plan?.price_monthly}/mo`}
                            </span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-600">
                                {isTrial ? "Trial Ends On" : "Next Billing Date"}
                            </span>
                            <span className="font-semibold text-gray-900">{sub.next_billing_date}</span>
                        </div>
                    </div>

                    {isTrial && (
                        <div className="mt-4 mb-4 p-3 bg-green-50 rounded-lg text-sm text-green-800 border border-green-100">
                            You are currently on the <strong>{sub.plan?.name}</strong> Free Trial.
                            <br />
                            Auto-pay is enabled to ensure uninterrupted service after 15 days.
                        </div>
                    )}
                    <Button variant="secondary" className="w-full" onClick={() => setShowDetails(true)}>
                        {isTrial ? "View Trial Details" : "View Plan Details"}
                    </Button>
                </Card>

                {/* Plan Details Modal */}
                {showDetails && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm p-4">
                        <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                            {/* Header */}
                            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex justify-between items-center">
                                <h3 className="text-lg font-bold text-gray-900">Plan Details</h3>
                                <button onClick={() => setShowDetails(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Body */}
                            <div className="p-6 space-y-6">
                                {/* Plan Info */}
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h4 className="text-2xl font-bold text-primary-600">{sub.plan?.name || "Unknown Plan"}</h4>
                                        <p className="text-sm text-gray-500 font-medium capitalize">{sub.billing_cycle || "Monthly"} Billing</p>
                                    </div>
                                    <Badge variant={sub.status === "active" ? "success" : "error"}>{sub.status.toUpperCase()}</Badge>
                                </div>

                                {/* Divider */}
                                <div className="h-px bg-gray-100"></div>

                                {/* Features List */}
                                <div>
                                    <h5 className="text-sm font-bold text-gray-900 mb-3 uppercase tracking-wide">Included Features</h5>
                                    <ul className="space-y-2">
                                        {sub.plan?.features?.map((feature, idx) => (
                                            <li key={idx} className="flex items-start gap-2.5">
                                                <Check size={16} className="text-green-500 flex-shrink-0 mt-0.5" />
                                                <span className="text-sm text-gray-600">{feature}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                {/* Divider */}
                                <div className="h-px bg-gray-100"></div>

                                {/* Subscription Meta */}
                                <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-600">Current Cycle Cost</span>
                                        <span className="font-bold text-gray-900">{symbol}{sub.plan?.price_monthly}/mo</span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-600">Next Billing</span>
                                        <span className="font-bold text-gray-900">{sub.next_billing_date}</span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-600">Auto-Renewal</span>
                                        <span className={`font-bold ${sub.auto_renew ? "text-green-600" : "text-red-600"}`}>
                                            {sub.auto_renew ? "Enabled" : "Disabled"}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="px-6 py-4 bg-gray-50 flex justify-end">
                                <Button variant="secondary" onClick={() => setShowDetails(false)}>Close</Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Auto-Renewal Settings - HIDE FOR TRIAL */}
                {/* Auto-Renewal Settings - Visible for ALL (including Trial) */}
                <Card>
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">Auto-Renewal</h3>
                            <p className="text-sm text-gray-500">
                                {isTrial ? "Automatically upgrades to paid plan after trial" : "Automatically renew at the end of cycle"}
                            </p>
                        </div>
                        {isTrial ? (
                            // Trial Autopay is Locked/Forced Enabled
                            (<div className="px-3 py-1 bg-green-100 text-green-800 text-xs font-bold uppercase rounded-full border border-green-200">Enabled
                                                            </div>)
                        ) : (
                            <Toggle enabled={sub.auto_renew} onChange={handleToggleAutoRenew} />
                        )}
                    </div>

                    {sub.auto_renew ? (
                        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex gap-3">
                            <Check className="text-green-600 flex-shrink-0" size={20} />
                            <div className="flex-1">
                                <p className="text-green-800 font-semibold text-sm">
                                    {isTrial ? "Trial Autopay Enabled" : "Auto-renewal enabled"}
                                </p>
                                <p className="text-green-700 text-xs mt-1">
                                    {isTrial
                                        ? `Your trial ends on ${sub.next_billing_date}. You will be charged ${symbol}${sub.plan?.price_monthly} automatically.`
                                        : `Your card will be charged on ${sub.next_billing_date}.`
                                    }
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex gap-3">
                            <AlertCircle className="text-red-600 flex-shrink-0" size={20} />
                            <div className="flex-1">
                                <p className="text-red-800 font-semibold text-sm">Auto-renewal disabled</p>
                                <p className="text-red-700 text-xs mt-1">Service will stop on {sub.next_billing_date}.</p>
                            </div>
                        </div>
                    )}
                </Card>

                {/* Placeholder Card for Trial if Auto-Renew is hidden to keep layout nice (Optional) */}
                {/* Trial Upgrade Card (Optional - only if Trial) */}
                {isTrial && (
                    <Card className="flex flex-col items-center justify-center text-center p-8 bg-gray-50 border-gray-100">
                        <div className="bg-blue-100 p-3 rounded-full mb-4">
                            <CreditCard className="text-blue-600" size={32} />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900">Upgrade Now</h3>
                        <p className="text-gray-500 mt-2 mb-4 max-w-xs">
                            Skip the trial and upgrade to get priority support instantly.
                        </p>
                        <button
                            onClick={navigateToPlans}
                            className="text-primary-600 font-bold hover:underline"
                        >
                            View Plans
                        </button>
                    </Card>
                )}
            </div>
            {/* Billing Cycle Progress */}
            {(!isTrial || isTrial) && ( // Always show progress or trial remaining
                (<Card>
                    <h3 className="text-lg font-bold text-gray-900 mb-4">{isTrial ? "Trial Period Progress" : "Billing Cycle Progress"}</h3>
                    <div className="mb-2 flex justify-between text-sm font-medium">
                        <span className="text-gray-500">Days Remaining</span>
                        <span className={`${daysRemaining < 3 ? "text-red-600" : "text-primary-600"}`}>{daysRemaining} Days</span>
                    </div>
                    <div className="h-2.5 w-full bg-gray-200 rounded-full overflow-hidden mb-6">
                        <div className={`h-full transition-all duration-500 ${isTrial ? "bg-green-500" : "bg-primary-600"}`} style={{ width: `${progress}%` }}></div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                            <div className="flex items-center gap-2 mb-1 text-primary-600">
                                <RefreshCw size={18} />
                                <span className="text-xs font-bold uppercase tracking-wide">{isTrial ? "Trial Ends" : "Next Renewal"}</span>
                            </div>
                            <p className="text-gray-900 font-semibold">{sub.next_billing_date}</p>
                        </div>
                        <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                            <div className="flex items-center gap-2 mb-1 text-green-600">
                                <DollarSign size={18} />
                                <span className="text-xs font-bold uppercase tracking-wide">{isTrial ? "Renewal Price" : "Next Charge"}</span>
                            </div>
                            <p className="text-gray-900 font-semibold">{symbol}{sub.plan?.price_monthly}</p>
                        </div>
                    </div>
                </Card>)
            )}
            {/* ── Plan Usage Card ── */}
            <Card>
                <div className="flex items-center justify-between mb-5">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">Plan Usage</h3>
                        <p className="text-sm text-gray-500 mt-0.5">Current user counts vs. your plan limits</p>
                    </div>
                    {planUsage?.plan_status === 'ACTIVE' && (
                        <span className="px-3 py-1 bg-green-100 text-green-800 text-xs font-bold rounded-full uppercase border border-green-200">
                            Active Plan
                        </span>
                    )}
                    {(!planUsage?.plan_status || planUsage?.plan_status === 'TRIAL') && (
                        <span className="px-3 py-1 bg-blue-100 text-blue-800 text-xs font-bold rounded-full uppercase border border-blue-200">
                            Free Trial
                        </span>
                    )}
                </div>

                {planUsage ? (
                    <div className="space-y-5">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-gray-50 rounded-lg p-4 mb-2">
                            <div>
                                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Plan</p>
                                <p className="text-sm font-bold text-gray-900 mt-1">{planUsage.plan_name || '—'}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Payment Status</p>
                                <p className={`text-sm font-bold mt-1 ${planUsage.payment_status === 'paid' ? 'text-green-600' : 'text-yellow-600'}`}>
                                    {planUsage.payment_status ? planUsage.payment_status.toUpperCase() : '—'}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Renewal Date</p>
                                <p className="text-sm font-bold text-gray-900 mt-1">
                                    {planUsage.renewal_date
                                        ? formatDateOnly(planUsage.renewal_date)
                                        : '—'}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Trial Ends</p>
                                <p className="text-sm font-bold text-gray-900 mt-1">
                                    {planUsage.trial_ends_at
                                        ? formatDateOnly(planUsage.trial_ends_at)
                                        : '—'}
                                </p>
                            </div>
                        </div>

                        <UsageBar
                            label="Admins"
                            current={planUsage.current_admins}
                            max={planUsage.max_admins}
                            color="bg-indigo-500"
                        />

                        <UsageBar
                            label="Employees"
                            current={planUsage.current_employees}
                            max={planUsage.max_employees}
                            color="bg-green-500"
                        />

                        {planUsage.plan_status !== 'ACTIVE' && (
                            <div className="mt-4 p-3 bg-blue-50 border border-blue-100 rounded-lg flex items-center justify-between">
                                <p className="text-sm text-blue-800">
                                    Upgrade your plan to unlock admin and employee limits.
                                </p>
                                <button
                                    onClick={navigateToPlans}
                                    className="ml-4 px-4 py-1.5 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700 transition whitespace-nowrap"
                                >
                                    View Plans
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="text-center py-8 text-gray-400">
                        <p className="text-sm">Usage data unavailable.</p>
                    </div>
                )}
            </Card>
        </div>
    );
};

// =====================================================
// MAIN PAGE
// =====================================================

export default function AdminBillingHub() {
    const [activeTab, setActiveTab] = useState("plans");

    return (
        <div className="p-6 md:p-10 max-w-7xl mx-auto">
            <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Billing Hub</h1>
                    <p className="text-gray-500 mt-1">Manage your subscription and payment details</p>
                </div>

                {/* Launching Offer Banner */}
                {/* Launching Offer Banner */}
                <div className="bg-gradient-to-r from-red-50 to-orange-50 border border-red-100 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all duration-300 transform hover:-translate-y-1">
                    <div className="flex flex-col gap-2">
                        {/* Yearly Offer */}
                        <div>
                            <p className="text-xs text-gray-500 line-through mb-0.5">Actual price per user: ₹100</p>
                            <div className="flex items-center gap-2">
                                <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-0.5 rounded-full border border-red-200">Yearly</span>
                                <p className="text-sm font-bold text-gray-900">Launching Offer: <span className="text-red-600 font-black text-lg">85% OFF</span></p>
                            </div>
                        </div>

                        {/* Monthly Offer */}
                        <div className="border-t border-red-100 pt-2">
                            <p className="text-xs text-gray-500 line-through mb-0.5">Actual price per user: ₹100</p>
                            <div className="flex items-center gap-2">
                                <span className="bg-orange-100 text-orange-700 text-xs font-bold px-2 py-0.5 rounded-full border border-orange-200">Monthly</span>
                                <p className="text-sm font-bold text-gray-900">Launching Offer: <span className="text-orange-600 font-extrabold text-base">60% OFF</span></p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 mb-8 border-b border-gray-200 pb-1 overflow-x-auto">
                {[
                    { id: "plans", label: "Subscription Plans", icon: CreditCard },
                    { id: "history", label: "Payment History", icon: DollarSign },
                    { id: "renewals", label: "Renewals", icon: RefreshCw },
                ].map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-6 py-3 border-b-2 font-semibold transition-all whitespace-nowrap ${activeTab === tab.id
                            ? "border-primary-600 text-primary-900 bg-gray-50 rounded-t-lg"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                            }`}
                    >
                        <tab.icon size={18} />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className="min-h-[400px]">
                {activeTab === "plans" && <SubscriptionPlans />}
                {activeTab === "history" && <PaymentsHistory />}
                {activeTab === "renewals" && <RenewalsView navigateToPlans={() => setActiveTab("plans")} />}
            </div>
        </div>
    );
}
