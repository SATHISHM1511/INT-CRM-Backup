// PAYMENT MODAL REPLACEMENT - COPY THIS INTO BillingHub.jsx

// ============================================================
// 1. REPLACE THE ENTIRE handleUpgrade FUNCTION (around line 221-271)
//    with this version:
// ============================================================

const loadCashfreeSDK = () => {
    return new Promise((resolve, reject) => {
        if (window.Cashfree) {
            resolve(window.Cashfree);
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
        script.async = true;
        script.onload = () => resolve(window.Cashfree);
        script.onerror = () => reject(new Error('Failed to load Cashfree SDK'));
        document.body.appendChild(script);
    });
};

const handleUpgrade = async (planId) => {
    try {
        setProcessing(planId);
        setPaymentModal({ isOpen: true, status: 'processing', data: null });

        console.log("Creating payment order for plan:", planId);

        const response = await api.post("/billing/create-order", {
            plan_id: planId,
            billing_cycle: billingCycle
        });

        console.log("Payment order response:", response.data);

        if (response.data.success && response.data.payment_session_id) {
            setPaymentModal({ isOpen: true, status: 'success', data: response.data });

            if (response.data.test_mode) {
                // TEST MODE: Auto-close and refresh
                setTimeout(() => {
                    setPaymentModal({ isOpen: false, status: null, data: null });
                    window.location.reload();
                }, 3000);
            } else {
                // PRODUCTION MODE: Load Cashfree SDK
                try {
                    const Cashfree = await loadCashfreeSDK();
                    const cashfree = Cashfree({ mode: "sandbox" });
                    setPaymentModal({ isOpen: false, status: null, data: null });

                    cashfree.checkout({
                        paymentSessionId: response.data.payment_session_id,
                        returnUrl: `http://localhost:5173/admin/billing?payment=success&order_id=${response.data.order_id}`
                    });
                } catch (sdkError) {
                    setPaymentModal({
                        isOpen: true,
                        status: 'error',
                        data: { message: 'Failed to load payment gateway', error: sdkError.message }
                    });
                }
            }
        } else {
            setPaymentModal({
                isOpen: true,
                status: 'error',
                data: { message: 'Failed to create payment order', error: response.data }
            });
        }
    } catch (err) {
        console.error("Error creating order:", err);
        setPaymentModal({
            isOpen: true,
            status: 'error',
            data: {
                message: err.response?.data?.message || "Payment initiation failed",
                error: err.response?.data?.error || err.message
            }
        });
    } finally {
        setProcessing(null);
    }
};

const closeModal = () => {
    setPaymentModal({ isOpen: false, status: null, data: null });
};

// ============================================================
// 2. The PaymentModal component is already added at the top
// 3. The payment modal state is already added to useState
// 4. The modal is already rendered in the JSX (line ~160)
// ============================================================

// RESULT:
// - NO browser alerts
// - Professional modal UI
// - Cashfree SDK integration
// - Auto-dismiss in test mode
// - Error handling with retry button
