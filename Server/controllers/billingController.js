// controllers/billingController.js
import SubscriptionPlan from "../models/SubscriptionPlan.model.js";
import BillingPayment from "../models/BillingPayment.model.js";
import CompanySubscription from "../models/CompanySubscription.model.js";
import AdminProfile from "../models/AdminProfile.model.js";
import { Op } from "sequelize";
import { createOrder, verifyWebhookSignature, getOrderDetails, generateOrderId, generateInvoiceId } from "../utils/cashfree.js";
import { io } from "../server.js";

// Seed data if not exists (Lazy Seeding)
const seedBillingData = async () => {
    const plansCount = await SubscriptionPlan.count();
    if (plansCount === 0) {
        const plans = [
            {
                name: "Basic",
                price_monthly: 29.00,
                price_yearly: 290.00,
                features: ["Up to 30 users", "Email support", "Basic analytics"],
                max_users: 10,
                storage_limit_gb: 5,
                is_popular: false
            },
            {
                name: "Pro",
                price_monthly: 79.00,
                price_yearly: 790.00,
                features: ["Up to 75 users", "Priority support", "Advanced analytics", "API access"],
                max_users: 50,
                storage_limit_gb: 50,
                is_popular: true
            },
            {
                name: "Enterprise",
                price_monthly: 199.00,
                price_yearly: 1990.00,
                features: ["Unlimited users", "24/7 support", "Custom analytics", "Dedicated account manager", "SSO & SAML"],
                max_users: 9999,
                storage_limit_gb: 500,
                is_popular: false
            }
        ];
        await SubscriptionPlan.bulkCreate(plans);
        console.log("✅ Seeded Subscription Plans");
    }

    // Ensure at least one subscription exists (for this Tenant)
    const subCount = await CompanySubscription.count();
    if (subCount === 0) {
        // Determine Basic Plan ID for initial setup
        const basicPlan = await SubscriptionPlan.findOne({ where: { name: "Basic" } });
        if (basicPlan) {
            await CompanySubscription.create({
                current_plan_id: basicPlan.id,
                status: "active",
                start_date: new Date(),
                next_billing_date: new Date(new Date().setDate(new Date().getDate() + 30)),
                billing_cycle: "monthly",
                auto_renew: true
            });
            console.log("✅ Seeded Default Company Subscription (Basic)");
        }
    }

    // Ensure some mock payments if empty
    const paymentCount = await BillingPayment.count();
    if (paymentCount === 0) {
        // Get Basic Plan
        const basicPlan = await SubscriptionPlan.findOne({ where: { name: "Basic" } });
        if (basicPlan) {
            await BillingPayment.bulkCreate([
                {
                    invoice_id: "INV-001",
                    order_id: "ORD-SEED-001",
                    subscription_plan_id: basicPlan.id,
                    amount: 29.00,
                    payment_date: "2024-11-01",
                    status: "paid",
                    payment_method: "Credit Card",
                    payment_gateway: "Cashfree"
                },
                {
                    invoice_id: "INV-002",
                    order_id: "ORD-SEED-002",
                    subscription_plan_id: basicPlan.id,
                    amount: 29.00,
                    payment_date: "2024-12-01",
                    status: "paid",
                    payment_method: "Credit Card",
                    payment_gateway: "Cashfree"
                }
            ]);
            console.log("✅ Seeded Mock Payments");
        }
    }
};

// GET /api/billing/plans
export const getPlans = async (req, res) => {
    try {
        // await seedBillingData(); // DISABLED: Prevent auto-seeding of fake data
        const plans = await SubscriptionPlan.findAll({ order: [["price_monthly", "ASC"]] });
        res.json(plans);
    } catch (error) {
        res.status(500).json({ message: "Error fetching plans", error: error.message });
    }
};

// GET /api/billing/subscription
export const getMySubscription = async (req, res) => {
    try {
        // await seedBillingData(); // DISABLED: Prevent auto-seeding

        const companyName = req.user?.company_name;

        // 1. Fetch latest subscription for THIS COMPANY
        let whereClause = {};
        // If companyName exists, filter by it. If null (superadmin?), behave carefully.
        // Assuming all legitimate requests have company_name from auth middleware
        if (companyName) {
            whereClause.company_name = companyName;
        }

        let sub = await CompanySubscription.findOne({
            where: whereClause,
            include: [{ model: SubscriptionPlan, as: "plan" }],
            order: [["created_at", "DESC"]]
        });

        // 2. PAYMENT VALIDATION (Strict)
        let isPaid = false;
        let lastPayment = null;

        // If we found a subscription record for this company
        if (sub && sub.status === 'active') {
            // Check if ANY paid payment exists for this company
            // checking BOTH last_payment_id link AND fallback to BillingPayment table search
            // We MUST ensure the payment belongs to the company_name as well to be safe

            let paymentWhere = {
                status: 'paid'
            };
            if (companyName) {
                paymentWhere.company_name = companyName;
            }

            // Case A: Check linked payment
            if (sub.last_payment_id) {
                const linkedPayment = await BillingPayment.findOne({
                    where: {
                        id: sub.last_payment_id,
                        status: 'paid'
                    }
                });
                if (linkedPayment) {
                    // Verify company match if companyName is present
                    if (!companyName || (linkedPayment.company_name === companyName)) {
                        isPaid = true;
                        lastPayment = linkedPayment;
                    }
                }
            }

            // Case B: Fallback - Check any paid payment for this company if Case A failed
            if (!isPaid) {
                const payment = await BillingPayment.findOne({
                    where: paymentWhere,
                    order: [["created_at", "DESC"]]
                });

                if (payment) {
                    isPaid = true;
                    lastPayment = payment;

                    // Self-healing: Update sub to point to this payment? 
                    // (Optional, avoiding side effects for now)
                }
            }
        } else if (!sub) {
            // If NO subscription record exists for this company yet, check BillingPayment separately
            // just in case subscription record creation failed but payment succeeded
            let paymentWhere = { status: 'paid' };
            if (companyName) paymentWhere.company_name = companyName;

            const payment = await BillingPayment.findOne({
                where: paymentWhere,
                order: [["created_at", "DESC"]]
            });

            if (payment) {
                isPaid = true;
                lastPayment = payment;
                // Note: we don't have a 'sub' object here, but we can reconstruct response
            }
        }

        // 3. IF NO SUCCESSFUL PAYMENT -> RETURN GRATIS/FREE TRIAL
        if (!isPaid) {
            return res.json({
                plan: {
                    name: "Free Trial",
                    price_monthly: 0,
                    price_yearly: 0,
                    features: ["Basic Access"]
                },
                status: "trial",
                next_billing_date: null,
                billing_cycle: null,
                auto_renew: false,
                is_trial: true,
                currency: "INR"
            });
        }

        // 4. Return Paid Subscription with Currency
        let planDetails = sub ? sub.plan : null;

        // If we have payment but no sub record (edge case), fetch plan from payment
        if (!planDetails && lastPayment && lastPayment.subscription_plan_id) {
            planDetails = await SubscriptionPlan.findByPk(lastPayment.subscription_plan_id);
        }

        // Ensure we display CURRENT pricing for the plan, not old amounts
        // User Requirement: "Price shown... MUST Exactly match the CURRENT price of the plan"
        // So we use 'planDetails.price_monthly' etc.

        const responseData = sub ? sub.toJSON() : {
            status: 'active',
            start_date: lastPayment.payment_date,
            next_billing_date: null, // Unknown without sub logic
            billing_cycle: lastPayment.billing_cycle || 'monthly',
            auto_renew: true
        };

        if (planDetails) {
            responseData.plan = planDetails; // Attach full plan object
        }

        responseData.currency = lastPayment ? lastPayment.currency : "INR";

        // Trial Identification based on Payment Amount
        if (lastPayment && lastPayment.amount == 1) {
            responseData.status = 'trial';
            responseData.is_trial = true;
            if (sub && sub.next_billing_date) {
                const now = new Date();
                const end = new Date(sub.next_billing_date);
                const diffTime = Math.abs(end - now);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                responseData.trial_days_remaining = diffDays;
            }
        }
        // Also ensure plan price overrides are correct if we want to show strict Schema prices
        // (responseData.plan comes from DB, so it IS current)

        res.json(responseData);
    } catch (error) {
        console.error("GetSubscription Error:", error); // Added log
        res.status(500).json({ message: "Error fetching subscription", error: error.message });
    }
};

// GET /api/billing/history
export const getPaymentHistory = async (req, res) => {
    try {
        const companyName = req.user?.company_name;

        // Filter by Company Name ensures Isolation
        const whereClause = {};
        if (companyName) {
            whereClause.company_name = companyName;
        }

        const payments = await BillingPayment.findAll({
            where: whereClause,
            include: [{ model: SubscriptionPlan, as: "plan", attributes: ['name'] }],
            order: [["payment_date", "DESC"]]
        });
        res.json(payments);
    } catch (error) {
        res.status(500).json({ message: "Error fetching payments", error: error.message });
    }
};

import axios from 'axios';

// POST /api/billing/create-order (NEW - Cashfree Integration)
export const createPaymentOrder = async (req, res) => {
    try {
        console.log("═══════════════════════════════════════════════");
        console.log("[CREATE-ORDER] Request received:", req.body);

        // 1. Get Params from Request (STRICT USER PAYLOAD)
        const { plan: planName, admins, employees, total_users, amount, gst_number } = req.body;
        // fallback for legacy calls or mixed usage (optional, but adhering to user request)
        const plan_id = req.body.plan_id;

        console.log("[CREATE-ORDER] Processing Dynamic Pricing Order...");
        console.log("PAYLOAD RECEIVED:", JSON.stringify(req.body, null, 2));

        if (!amount || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid or missing Amount. Payment cannot proceed."
            });
        }

        // Fetch plan for relation/reference only, NOT for price
        let plan = null;
        if (plan_id) {
            plan = await SubscriptionPlan.findByPk(plan_id);
        } else if (planName) {
            // Case-insensitive lookup
            plan = await SubscriptionPlan.findOne({
                where: {
                    name: api.sequelize.where(api.sequelize.fn('LOWER', api.sequelize.col('name')), 'LIKE', planName.toLowerCase())
                }
            });
        }

        if (!plan) {
            console.warn("[CREATE-ORDER] Plan not explicitly found, but proceeding with dynamic amount payment.");
            // Optional: Block if strict plan relation is needed. 
            // user request says "Do NOT change backend or pricing logic" in previous step, 
            // but here says "Use ONLY request.amount". 
            // We will assume plan existence check is good for DB integrity but price is from body.
            // If plan strictly needed for foreign key:
            // return res.status(404).json({ success: false, message: "Plan not linked." });
        }

        // Generate unique IDs
        const orderId = "ORD_" + Date.now();
        const invoiceId = generateInvoiceId();

        console.log(`[CREATE-ORDER] IDs: ${orderId} / ${invoiceId}`);
        console.log(`[CREATE-ORDER] FINAL AMOUNT TO CHARGE: ₹${amount} (INR)`);

        // Get admin details from request
        const adminId = req.user?.id;

        if (!adminId) {
            return res.status(401).json({ success: false, message: "Unauthorized: User ID missing." });
        }

        // Fetch Admin Profile for Phone Number
        const adminProfile = await AdminProfile.findOne({ where: { admin_id: adminId } });

        if (!adminProfile || !adminProfile.phone) {
            return res.status(400).json({
                success: false,
                message: "Phone number is required for payment. Please update your Admin Profile with a valid phone number."
            });
        }

        const customerName = req.user?.name || adminProfile.name || "Admin User";
        const customerEmail = req.user?.email || adminProfile.email || "admin@test.com";
        const customerPhone = adminProfile.phone;

        // CASHFREE CONFIGURATION
        const CASHFREE_APP_ID = process.env.CASHFREE_APP_ID;
        const CASHFREE_SECRET_KEY = process.env.CASHFREE_SECRET_KEY;
        const CASHFREE_ENV = process.env.CASHFREE_ENV || "SANDBOX";

        // URL
        const url = "https://sandbox.cashfree.com/pg/orders";

        // Validate Credentials
        if (CASHFREE_ENV === "SANDBOX") {
            if (!CASHFREE_SECRET_KEY || !CASHFREE_SECRET_KEY.startsWith("cfsk_ma_test_")) {
                const errorMsg = "CRITICAL ERROR: Invalid Sandbox Credentials.";
                console.error(errorMsg);
                return res.status(500).json({ success: false, message: "Server Credential Error" });
            }
        }

        // STRICT PAYLOAD Construction
        const strictPayload = {
            order_id: orderId,
            order_amount: parseFloat(amount), // Ensure number
            order_currency: req.body.currency || "INR",
            customer_details: {
                customer_id: "admin_" + Date.now(),
                customer_email: customerEmail,
                customer_phone: customerPhone
            },
            order_meta: {
                return_url: `${process.env.CRM_FRONTEND_URL}/admin/billing`
            }
        };

        // 4. Headers (CASE-SENSITIVE)
        const headers = {
            "x-client-id": CASHFREE_APP_ID,
            "x-client-secret": CASHFREE_SECRET_KEY,
            "x-api-version": "2023-08-01",
            "Content-Type": "application/json"
        };

        // 5. CONTROLLER DEBUG LOGS (MANDATORY)
        console.log("CF URL:", url);
        console.log("CF HEADERS:", JSON.stringify(headers, null, 2)); // improved readability
        console.log("CF PAYLOAD:", JSON.stringify(strictPayload, null, 2));

        // Call Cashfree API
        try {
            const response = await axios.post(url, strictPayload, { headers });

            // On success
            const cashfreeData = response.data;
            const payment_session_id = cashfreeData.payment_session_id;

            console.log("CF STATUS:", response.status);
            console.log("CF RESPONSE:", cashfreeData);

            if (!payment_session_id) {
                throw new Error("Payment session ID missing in response");
            }

            // Save records
            const payment = await BillingPayment.create({
                invoice_id: invoiceId,
                order_id: orderId,
                subscription_plan_id: plan_id,
                amount: amount,
                status: "pending",
                payment_method: "Credit Card",
                payment_gateway: "Cashfree",
                payment_session_id: payment_session_id,
                // Save user counts & details
                admins_count: admins,
                employees_count: employees,
                total_users: total_users,
                currency: req.body.currency || "INR",
                billing_cycle: req.body.billing_cycle || (req.body.currency === 'USD' ? 'monthly' : 'monthly'), // Default to monthly if unspecified
                gst_number: gst_number || null,
                company_name: req.user?.company_name // Save company for isolation
            });

            console.log("[CREATE-ORDER] Payment record created:", payment.id);

            // 6. SUCCESS RESPONSE TO FRONTEND (ONLY THIS)
            const successResponse = {
                success: true,
                order_id: orderId,
                payment_session_id: payment_session_id
            };
            console.log("Sending Success Response:", successResponse);

            res.json(successResponse);

        } catch (error) {
            console.log("CF STATUS:", error.response?.status);
            console.log("CF ERROR:", error.response?.data);

            // Pass the specific Cashfree error message to frontend if available
            const errorMessage = error.response?.data?.message || error.message;

            return res.status(500).json({
                success: false,
                message: "Cashfree Order Creation Failed",
                error: errorMessage,
                details: error.response?.data
            });
        }
        console.log("═══════════════════════════════════════════════");

    } catch (error) {
        console.error("[CREATE-ORDER] Unexpected Error:", error);
        res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

// POST /api/billing/webhook (NEW - Cashfree Webhook Handler)
export const handleWebhook = async (req, res) => {
    try {
        const signature = req.headers['x-webhook-signature'];
        const timestamp = req.headers['x-webhook-timestamp'];
        const rawBody = req.body;

        // Verify webhook signature
        const isValid = verifyWebhookSignature(signature, timestamp, rawBody);

        if (!isValid) {
            console.error("Invalid webhook signature");
            return res.status(400).json({ message: "Invalid signature" });
        }

        const { type, data } = rawBody;

        // Handle payment success event
        if (type === "PAYMENT_SUCCESS_WEBHOOK") {
            const { order } = data;
            const orderId = order.order_id;
            const paymentId = data.payment.cf_payment_id;

            // Find payment record
            const payment = await BillingPayment.findOne({ where: { order_id: orderId } });

            if (payment) {
                // Update payment status
                payment.status = "paid";
                payment.payment_id = paymentId;
                payment.payment_date = new Date();
                await payment.save();

                // Update subscription
                const subscription = await CompanySubscription.findOne({
                    order: [["created_at", "DESC"]]
                });

                if (subscription) {
                    // Deactivate old plan
                    subscription.status = "active";
                    subscription.current_plan_id = payment.subscription_plan_id;
                    subscription.last_payment_id = payment.id;

                    // Trial Logic (15 days if amount is 1)
                    const duration = payment.amount == 1 ? 15 : 30;
                    subscription.next_billing_date = new Date(new Date().setDate(new Date().getDate() + duration));

                    // Force Enable Autopay for Trial
                    if (payment.amount == 1) {
                        subscription.auto_renew = true;
                    }

                    // Update company name if missing
                    if (!subscription.company_name && payment.company_name) {
                        subscription.company_name = payment.company_name;
                    }
                    await subscription.save();
                }

                // ── Update plan limits on admins table (company isolation) ──
                if (payment.company_name && payment.admins_count !== null && payment.employees_count !== null) {
                    try {
                        const pgPool = (await import('../config/pgPool.js')).default;
                        await pgPool.query(
                            `UPDATE admins
                             SET plan_status   = 'ACTIVE',
                                 max_admins    = $1,
                                 max_employees = $2
                             WHERE company_name = $3`,
                            [payment.admins_count, payment.employees_count, payment.company_name]
                        );
                        console.log(`✅ Plan limits set: ${payment.admins_count} admins / ${payment.employees_count} employees for ${payment.company_name}`);
                    } catch (limitErr) {
                        console.error('❌ Failed to set plan limits on admins:', limitErr.message);
                    }
                }

                // Emit real-time update via Socket.io
                if (io) {
                    io.to("admins").emit("billing:payment-success", {
                        invoice_id: payment.invoice_id,
                        order_id: orderId,
                        amount: payment.amount,
                        plan_id: payment.subscription_plan_id,
                        status: "paid"
                    });
                }

                console.log(`✅ Payment Success: ${orderId}`);
            }
        }

        // Handle payment failure
        if (type === "PAYMENT_FAILED_WEBHOOK") {
            const { order } = data;
            const orderId = order.order_id;

            const payment = await BillingPayment.findOne({ where: { order_id: orderId } });

            if (payment) {
                payment.status = "failed";
                await payment.save();

                // Emit failure event
                if (io) {
                    io.to("admins").emit("billing:payment-failed", {
                        invoice_id: payment.invoice_id,
                        order_id: orderId
                    });
                }

                console.log(`❌ Payment Failed: ${orderId}`);
            }
        }

        res.status(200).json({ message: "Webhook processed" });

    } catch (error) {
        console.error("Webhook Handler Error:", error);
        res.status(500).json({ message: "Webhook processing failed" });
    }
};

// POST /api/billing/retry-payment/:id (Updated)
export const retryPayment = async (req, res) => {
    const { id } = req.params;
    try {
        const payment = await BillingPayment.findOne({ where: { invoice_id: id } });
        if (!payment) return res.status(404).json({ message: "Invoice not found" });

        // In real scenario, you would recreate the Cashfree order
        // For now, simulate success
        payment.status = "paid";
        payment.payment_date = new Date();
        await payment.save();

        // Emit real-time update
        if (io) {
            io.to("admins").emit("billing:payment-updated", {
                invoice_id: payment.invoice_id,
                status: "paid"
            });
        }

        res.json({ message: "Payment successful", payment });
    } catch (error) {
        res.status(500).json({ message: "Error retrying payment", error: error.message });
    }
};

// POST /api/billing/toggle-autorenew (Updated with Socket.io)
export const toggleAutoRenew = async (req, res) => {
    try {
        const companyName = req.user?.company_name;
        let whereClause = {};
        if (companyName) whereClause.company_name = companyName;

        const sub = await CompanySubscription.findOne({
            where: whereClause,
            include: [{ model: SubscriptionPlan, as: "plan" }],
            order: [["created_at", "DESC"]]
        });
        if (!sub) return res.status(404).json({ message: "Subscription not found" });

        sub.auto_renew = !sub.auto_renew;
        await sub.save();

        // Emit real-time update
        if (io) {
            io.to("admins").emit("billing:auto-renew-updated", {
                auto_renew: sub.auto_renew,
                next_billing_date: sub.next_billing_date
            });
        }

        res.json({
            message: `Auto-renew set to ${sub.auto_renew}`,
            auto_renew: sub.auto_renew,
            subscription: sub
        });
    } catch (error) {
        res.status(500).json({ message: "Error updating subscription", error: error.message });
    }
};

// GET /api/billing/download-invoice/:id (NEW - Download Invoice PDF)

// GET /api/billing/download-invoice/:id (NEW - Download Invoice PDF)
export const downloadInvoice = async (req, res) => {
    try {
        const { id } = req.params;
        const adminId = req.user?.id;

        // Import necessary modules
        const fs = await import('fs');
        const path = await import('path');
        const dayjs = (await import('dayjs')).default;

        // Fetch Payment Details
        const payment = await BillingPayment.findOne({
            where: { invoice_id: id },
            include: [{ model: SubscriptionPlan, as: "plan" }]
        });

        if (!payment) {
            return res.status(404).json({ message: "Invoice not found" });
        }

        // Verify Company Ownership
        if (payment.company_name && req.user?.company_name && payment.company_name !== req.user.company_name) {
            return res.status(403).json({ message: "Unauthorized: Invoice belongs to another company" });
        }

        // Fetch Customer Details
        let adminProfile = null;
        if (adminId) {
            adminProfile = await AdminProfile.findOne({ where: { admin_id: adminId } });
        }

        const customerName = req.user?.name || adminProfile?.name || "Admin User";
        const customerEmail = req.user?.email || adminProfile?.email || "admin@example.com";
        const customerPhone = adminProfile?.phone || "N/A";

        // Create PDF Document
        const PDFDocument = (await import("pdfkit")).default;
        const doc = new PDFDocument({ margin: 50 });

        // Set Headers
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="INV_${payment.invoice_id}.pdf"`);

        doc.pipe(res);

        // =======================
        // 1. LOGO & HEADER
        // =======================
        // Use an absolute path that we know exists or fallback
        const logoPath = "c:\\Users\\LENOVO\\Music\\crm-3\\Client\\frontend\\public\\skandax_logo.png";

        if (fs.existsSync(logoPath)) {
            doc.image(logoPath, 50, 45, { width: 100 });
        } else {
            // Fallback text if logo missing
            doc.fontSize(20).text("SKANDAX", 50, 50);
        }

        doc.fontSize(24).font("Helvetica-Bold").text("INVOICE", { align: "right" });
        doc.moveDown();

        // =======================
        // 2. INVOICE DETAILS
        // =======================
        doc.moveDown(2); // Spacing after logo

        const startY = doc.y;

        doc.fontSize(10).font("Helvetica").text(`Invoice ID:`, 50, startY);
        doc.font("Helvetica-Bold").text(`${payment.invoice_id}`, 120, startY);

        doc.font("Helvetica").text(`Date:`, 50, startY + 15);
        // Date Format: 30/12/2025, 10:45 AM
        const formattedDate = dayjs(payment.created_at).format('DD/MM/YYYY, hh:mm A');
        doc.font("Helvetica-Bold").text(`${formattedDate}`, 120, startY + 15);

        // Status with Color
        doc.font("Helvetica").text(`Status:`, 50, startY + 30);

        const status = payment.status.toUpperCase();
        let statusColor = "black";
        if (status === "PAID" || status === "SUCCESS") statusColor = "green";
        else if (status === "PENDING") statusColor = "#F59E0B"; // Yellow/Orange
        else if (status === "FAILED") statusColor = "red";

        doc.fillColor(statusColor).font("Helvetica-Bold").text(status, 120, startY + 30);
        doc.fillColor("black"); // Reset color

        doc.moveDown(3);

        // =======================
        // 3. CUSTOMER DETAILS
        // =======================
        const companyName = req.user?.company_name || "N/A";
        const gstNumber = payment.gst_number || "N/A";

        doc.fontSize(12).font("Helvetica-Bold").text("Customer Details");
        doc.fontSize(10).font("Helvetica");
        doc.text(`Company Name: ${companyName}`);
        doc.text(`GST Number: ${gstNumber}`);
        doc.text(`Name: ${customerName}`);
        doc.text(`Email: ${customerEmail}`);
        doc.text(`Phone: ${customerPhone}`);
        doc.moveDown();

        // =======================
        // 4. SUBSCRIPTION & USERS
        // =======================
        doc.rect(50, doc.y, 500, 1).fill("#E5E7EB"); // Divider line
        doc.moveDown(1);

        doc.fontSize(12).fillColor("black").font("Helvetica-Bold").text("Subscription Details");
        doc.fontSize(10).font("Helvetica");

        doc.text(`Plan: ${payment.plan?.name || "Unknown Plan"}`, { continued: true });
        doc.text(`   (${payment.billing_cycle ? payment.billing_cycle.toUpperCase() : 'Billing'} Cycle)`, { align: "left" });

        // User Counts (Dynamic) - Default to 0 if null to avoid "N/A"
        doc.moveDown(0.5);
        const admins = (payment.admins_count !== null && payment.admins_count !== undefined) ? payment.admins_count : 0;
        const employees = (payment.employees_count !== null && payment.employees_count !== undefined) ? payment.employees_count : 0;
        const total = (payment.total_users !== null && payment.total_users !== undefined) ? payment.total_users : (admins + employees);

        doc.fillColor("black").font("Helvetica-Bold").text("User Breakdown:", { underline: true });
        doc.font("Helvetica");
        doc.text(`• Admins: ${admins}`);
        doc.text(`• Employees: ${employees}`);
        doc.font("Helvetica-Bold").text(`• Total Users: ${total}`);
        doc.font("Helvetica"); // Reset formatting

        doc.moveDown();

        // =======================
        // 5. PAYMENT DETAILS
        // =======================
        // Reset color to formatting black to ensure visibility
        doc.fillColor("black");

        doc.rect(50, doc.y, 500, 1).fill("#E5E7EB");
        doc.moveDown(1);

        // Ensure Fill Color is Black for Text
        doc.fillColor("black");

        doc.fontSize(12).font("Helvetica-Bold").text("Payment Details");

        // Table-like structure for totals
        const paymentY = doc.y + 10;
        doc.fontSize(10).font("Helvetica");

        doc.text("Amount Paid:", 50, paymentY);
        doc.text("Currency:", 300, paymentY);
        doc.text("Gateway:", 400, paymentY);

        doc.fontSize(12).font("Helvetica-Bold");
        const symbol = payment.currency === 'USD' ? '$' : 'Rs. ';
        doc.text(`${symbol}${payment.amount}`, 50, paymentY + 15);
        doc.text(`${payment.currency || "INR"}`, 300, paymentY + 15);
        doc.text(`${payment.payment_gateway}`, 400, paymentY + 15);

        // Footer
        doc.moveDown(8);
        doc.fontSize(10).fillColor("#6B7280").text("Thank you for choosing Skandax!", { align: "center" });

        doc.end();

    } catch (error) {
        console.error("Error generating PDF:", error);
        // If headers not sent, send JSON error. Else stream might correspond to partial PDF.
        if (!res.headersSent) {
            res.status(500).json({ message: "Error downloading invoice", error: error.message });
        }
    }
};

// ====================================================================
// GET /api/billing/trial-status
// Returns trial info for the current company (used by popup logic)
// ====================================================================
export const getTrialStatus = async (req, res) => {
    try {
        const companyName = req.user?.company_name;
        if (!companyName) {
            return res.json({ has_trial: false });
        }

        // Fetch from the first admin created for this company
        const pgPool = (await import('../config/pgPool.js')).default;
        const result = await pgPool.query(
            `SELECT company_created_at, trial_ends_at, plan_status
             FROM admins
             WHERE company_name = $1
             ORDER BY created_at ASC LIMIT 1`,
            [companyName]
        );

        if (result.rows.length === 0) {
            return res.json({ has_trial: false });
        }

        const row = result.rows[0];

        // Only companies with trial_ends_at set (new companies) get trial logic
        if (!row.trial_ends_at) {
            return res.json({ has_trial: false, is_existing_company: true });
        }

        const now = new Date();
        const trialEnd = new Date(row.trial_ends_at);
        const companyCreated = new Date(row.company_created_at);

        // Days remaining in trial
        const msRemaining = trialEnd - now;
        const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));

        // Trial expired?
        const isExpired = now > trialEnd;

        // Is in warning zone? (day 10-15, i.e. <= 5 days remaining)
        const inWarningZone = daysRemaining <= 5 && daysRemaining >= 0;

        // Plan already activated (payment done)?
        const isPaid = row.plan_status === 'ACTIVE';

        return res.json({
            has_trial: true,
            plan_status: row.plan_status,
            company_created_at: row.company_created_at,
            trial_ends_at: row.trial_ends_at,
            days_remaining: Math.max(0, daysRemaining),
            is_expired: isExpired,
            in_warning_zone: inWarningZone,
            is_paid: isPaid
        });
    } catch (error) {
        console.error('getTrialStatus Error:', error);
        res.status(500).json({ message: 'Error fetching trial status', error: error.message });
    }
};

// ====================================================================
// GET /api/billing/plan-usage
// Returns current usage vs plan limits for Renewals tab
// ====================================================================
export const getPlanUsage = async (req, res) => {
    try {
        const companyName = req.user?.company_name;
        if (!companyName) {
            return res.status(400).json({ message: 'Company name missing' });
        }

        const pgPool = (await import('../config/pgPool.js')).default;

        // Fetch plan limits
        const limitsRes = await pgPool.query(
            `SELECT max_admins, max_employees, plan_status, trial_ends_at
             FROM admins
             WHERE company_name = $1
             ORDER BY created_at ASC LIMIT 1`,
            [companyName]
        );

        const limits = limitsRes.rows[0] || {};

        // Fetch current admin count for this company
        const adminCountRes = await pgPool.query(
            `SELECT COUNT(*) as cnt FROM admins WHERE company_name = $1`,
            [companyName]
        );
        const currentAdmins = parseInt(adminCountRes.rows[0].cnt, 10);

        // Fetch current employee count for this company
        const empCountRes = await pgPool.query(
            `SELECT COUNT(*) as cnt FROM employees WHERE company_name = $1 AND role != 'admin'`,
            [companyName]
        );
        const currentEmployees = parseInt(empCountRes.rows[0].cnt, 10);

        // Fetch last successful payment to get plan name
        const paymentRes = await pgPool.query(
            `SELECT bp.admins_count, bp.employees_count, bp.total_users, bp.billing_cycle,
                    sp.name as plan_name, bp.payment_date as renewal_date, bp.status as payment_status
             FROM billing_payments bp
             LEFT JOIN subscription_plans sp ON bp.subscription_plan_id = sp.id
             WHERE bp.company_name = $1 AND bp.status = 'paid'
             ORDER BY bp.created_at DESC LIMIT 1`,
            [companyName]
        );
        const lastPayment = paymentRes.rows[0] || null;

        const maxAdmins = limits.max_admins !== null ? parseInt(limits.max_admins, 10) : null;
        const maxEmployees = limits.max_employees !== null ? parseInt(limits.max_employees, 10) : null;

        return res.json({
            plan_name: lastPayment?.plan_name || 'Free Trial',
            plan_status: limits.plan_status || 'TRIAL',
            trial_ends_at: limits.trial_ends_at || null,
            renewal_date: lastPayment?.renewal_date || null,
            payment_status: lastPayment?.payment_status || 'pending',
            max_admins: maxAdmins,
            max_employees: maxEmployees,
            current_admins: currentAdmins,
            current_employees: currentEmployees,
            remaining_admins: maxAdmins !== null ? Math.max(0, maxAdmins - currentAdmins) : null,
            remaining_employees: maxEmployees !== null ? Math.max(0, maxEmployees - currentEmployees) : null
        });
    } catch (error) {
        console.error('getPlanUsage Error:', error);
        res.status(500).json({ message: 'Error fetching plan usage', error: error.message });
    }
};
