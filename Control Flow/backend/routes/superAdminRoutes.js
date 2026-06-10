const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const crmPool = require('../config/crmDb');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const verifySuperAdmin = require('../middleware/authMiddleware');

// @route   POST /api/super-admin/create
// @desc    Create a new Super Admin
// @access  Protected (Super Admin only)
// @route   POST /api/super-admin/create
// @desc    Create a new Super Admin
// @access  Protected (Super Admin only)
router.post('/create', verifySuperAdmin, async (req, res) => {
    const { name, email, password } = req.body;

    // Simple validation
    if (!name || !email || !password) {
        return res.status(400).json({ message: 'Please provide all fields' });
    }

    try {
        // 1. Check if user already exists
        const userCheck = await pool.query('SELECT * FROM super_admin WHERE email = $1', [email]);
        if (userCheck.rows.length > 0) {
            return res.status(400).json({ message: 'Super Admin with this email already exists' });
        }

        // 2. Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // 3. Insert into database
        const newAdmin = await pool.query(
            'INSERT INTO super_admin (name, email, password) VALUES ($1, $2, $3) RETURNING id, name, email',
            [name, email, hashedPassword]
        );

        // 4. Send Welcome Email
        try {
            if (process.env.EMAIL_USER) {
                const transporter = nodemailer.createTransport({
                    host: process.env.SMTP_HOST,
                    port: process.env.SMTP_PORT,
                    secure: process.env.SMTP_SECURE === 'true',
                    auth: {
                        user: process.env.EMAIL_USER,
                        pass: process.env.EMAIL_PASS
                    }
                });

                const emailBody = `
Congratulations ${name},
You are now a Super Admin.

Mail ID: ${email}
Website Password: ${password}
`;

                await transporter.sendMail({
                    from: process.env.EMAIL_USER,
                    to: email,
                    subject: "Super Admin Account Created",
                    text: emailBody
                });
                console.log(`Welcome email sent to new Super Admin: ${email}`);
            } else {
                console.log("Skipping welcome email: EMAIL_USER not set.");
            }
        } catch (emailErr) {
            console.error("Failed to send welcome email:", emailErr);
            // Don't fail the request if email fails, just log it
        }

        res.status(201).json({
            message: 'Super Admin created successfully',
            user: newAdmin.rows[0],
        });

    } catch (err) {
        console.error('Error creating super admin:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// Mock OTP Store (In-Memory)
// In production, use Redis or a DB table
const otpStore = new Map();

// =======================
// SEND OTP
// =======================
// =======================
// SEND OTP
// =======================
router.post("/send-otp", verifySuperAdmin, async (req, res) => {
    const { email } = req.body;
    console.log(`[OTP DEBUG] Request received for: ${email}`);

    if (!email) return res.status(400).json({ message: "Email is required" });

    try {
        // 1. Verify user exists
        console.log("[OTP DEBUG] Checking DB for user...");
        const userCheck = await pool.query("SELECT * FROM super_admin WHERE email = $1", [email]);
        console.log(`[OTP DEBUG] User found: ${userCheck.rows.length > 0}`);

        if (userCheck.rows.length === 0) {
            return res.status(404).json({ message: "Super Admin email not found" });
        }

        const superAdminName = userCheck.rows[0].name;

        // 2. Generate OTP
        console.log("[OTP DEBUG] Generating OTP...");
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = Date.now() + 5 * 60 * 1000; // 5 mins

        // 3. Store OTP
        console.log("[OTP DEBUG] Storing OTP...");
        otpStore.set(email, { otp, expiresAt });

        // 4. Send Email

        // If no real creds, just log it for dev testing functionality
        if (!process.env.EMAIL_USER) {
            console.log(`[DEV MODE] Mock Sending Email to ${email}`);
            console.log(`[DEV MODE] OTP: ${otp}`);
            return res.json({ message: "OTP sent successfully (Check server logs for mock OTP)" });
        }

        console.log("[OTP DEBUG] Configuring Transporter...");
        // Set up Nodemailer transporter
        const transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: process.env.SMTP_PORT,
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            }
        });

        console.log("[OTP DEBUG] Sending real email...");

        // Formatted Email Body for Super Admin
        const emailBody = `
Name: ${superAdminName}
Role: Super Admin

Your OTP: **${otp}**

Valid for 5 minutes.
`;

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: "Super Admin Password Reset OTP",
            text: emailBody,
        });

        console.log("[OTP DEBUG] Email sent successfully.");
        res.json({ message: "OTP sent successfully" });

    } catch (err) {
        console.error("[OTP ERROR] Catch block hit:", err);
        res.status(500).json({ message: "Server error sending OTP", error: err.message });
    }
});

// =======================
// RESET PASSWORD
// =======================
router.post("/reset-password", verifySuperAdmin, async (req, res) => {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
        return res.status(400).json({ message: "All fields are required" });
    }

    try {
        // 1. Check OTP
        const storedData = otpStore.get(email);

        if (!storedData) {
            return res.status(400).json({ message: "OTP not requested or expired" });
        }

        if (Date.now() > storedData.expiresAt) {
            otpStore.delete(email);
            return res.status(400).json({ message: "OTP expired" });
        }

        if (storedData.otp !== otp) {
            return res.status(400).json({ message: "Invalid OTP" });
        }

        // 2. Hash New Password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        // 3. Update DB
        await pool.query("UPDATE super_admin SET password = $1 WHERE email = $2", [hashedPassword, email]);

        // 4. Clear OTP
        otpStore.delete(email);

        res.json({ message: "Password reset successfully" });

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error resetting password" });
    }
});

// =======================
// GET COMPANY LOGS (Paginated)
// =======================
router.get('/activities/company-logs', verifySuperAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 5;
        const offset = (page - 1) * limit;

        // 1. Get Totals
        const countQuery = `SELECT COUNT(*) FROM system_logs WHERE category = 'Company'`;
        const countRes = await pool.query(countQuery);
        const totalRecords = parseInt(countRes.rows[0].count);
        const totalPages = Math.ceil(totalRecords / limit);

        // 2. Get Data
        // Alias timestamp -> created_at for frontend compatibility
        const query = `
            SELECT 
                sl.id, 
                sl.category, 
                sl.action_type, 
                sl.description, 
                sl.actor, 
                sl.status, 
                sl.severity, 
                sl.timestamp as created_at,
                c.name as company_name,
                c.id as company_id,
                sa.name as admin_name
            FROM system_logs sl
            LEFT JOIN companies c ON sl.company_id = c.id
            LEFT JOIN super_admin sa ON sl.super_admin_id = sa.id
            WHERE sl.category = 'Company'
            ORDER BY sl.timestamp DESC
            LIMIT $1 OFFSET $2
        `;
        const result = await pool.query(query, [limit, offset]);

        const mappedLogs = result.rows.map(log => {
            let extractedCompany = log.company_name;
            if (!extractedCompany && log.description) {
                // Try to extract from common description patterns for legacy logs
                // Pattern 1: "Created new company: Name (Plan)"
                const createMatch = log.description.match(/Created new company: ([^(]+)/);
                if (createMatch) extractedCompany = createMatch[1].trim();

                // Pattern 2: "Updated company Name. Status..."
                if (!extractedCompany) {
                    const updateMatch = log.description.match(/Updated company ([^.]+)/);
                    if (updateMatch) extractedCompany = updateMatch[1].trim();
                }

                // Pattern 3: "Deleted company: Name (ID..."
                if (!extractedCompany) {
                    const deleteMatch = log.description.match(/Deleted company: ([^(]+)/);
                    if (deleteMatch) extractedCompany = deleteMatch[1].trim();
                }
            }

            // Determine Name (User Name) and Actor (Role)
            const userName = log.admin_name || (log.actor && log.actor !== 'Super Admin' ? log.actor : 'Super Admin'); // Fallback to Super Admin logic

            // If the log is associated with a Super Admin ID, OR the actor string says 'Super Admin', 
            // OR it's a legacy log where we assume it's a Super Admin action.
            const role = 'Super Admin';

            return {
                ...log,
                name: userName, // Actual Name (e.g., SATHISH M)
                actor: role,    // Role (e.g., Super Admin)
                metadata: {
                    company_name: extractedCompany || 'N/A',
                    company_id: log.company_id
                }
            };
        });

        res.json({
            data: mappedLogs,
            currentPage: page,
            totalPages: totalPages,
            totalRecords: totalRecords
        });
    } catch (err) {
        console.error('Error fetching company logs:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// =======================
// GET LOGIN HISTORY
// =======================
// =======================
// GET LOGIN HISTORY
// =======================
router.get('/activities/login-history', verifySuperAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 5;
        const offset = (page - 1) * limit;

        // 1. Get Totals
        const countQuery = `SELECT COUNT(*) FROM device_login_logs`;
        const countRes = await crmPool.query(countQuery);
        const totalRecords = parseInt(countRes.rows[0].count);
        const totalPages = Math.ceil(totalRecords / limit);

        // 2. Get Data
        const query = `
            SELECT 
                e.employee_name AS user_name, 
                l.reason, 
                l.fingerprint_attempt, 
                l.status, 
                l.created_at 
            FROM device_login_logs l
            LEFT JOIN employees e ON l.employee_id = e.employee_id
            ORDER BY l.created_at DESC
            LIMIT $1 OFFSET $2
        `;
        const result = await crmPool.query(query, [limit, offset]);

        res.json({
            data: result.rows,
            currentPage: page,
            totalPages: totalPages,
            totalRecords: totalRecords
        });
    } catch (err) {
        console.error('Error fetching login history:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
