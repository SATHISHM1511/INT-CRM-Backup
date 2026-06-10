const crmPool = require("../config/crmDb");
const pool = require("../config/db"); // CF DB for lookup
const { createLog } = require("./systemActivityController");
const bcrypt = require("bcryptjs");
const nodemailer = require("nodemailer");

const fs = require('fs');
const path = require('path');

// Email Transporter (Reuse or create new)
// Trim values to avoid whitespace issues
const emailUser = process.env.EMAIL_USER ? process.env.EMAIL_USER.trim() : null;
const emailPass = process.env.EMAIL_PASS ? process.env.EMAIL_PASS.trim() : null;
const smtpHost = process.env.SMTP_HOST ? process.env.SMTP_HOST.trim() : 'smtp.gmail.com';
const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT.trim()) : 587;
// Force secure to true if port 465, otherwise assert 'true' string
const smtpSecure = smtpPort === 465 ? true : (process.env.SMTP_SECURE ? process.env.SMTP_SECURE.trim() === 'true' : false);

if (!emailUser || !emailPass) {
    console.error("❌ CRITICAL: EMAIL_USER or EMAIL_PASS is missing in environment variables. OTP emails will fail.");
} else {
    console.log(`✅ Email Transporter Configured:
        User: ${emailUser.substring(0, 3)}***@***
        Host: ${smtpHost}
        Port: ${smtpPort}
        Secure: ${smtpSecure}
    `);
}

const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    auth: {
        user: emailUser,
        pass: emailPass
    },
    tls: {
        // Do not fail on invalid certs
        rejectUnauthorized: false
    }
});

// Helper: Send Email (Returns promise, throws on error)
const sendEmail = async (to, subject, text) => {
    if (!emailUser || !emailPass) {
        console.error("Cannot send email: Credentials missing.");
        return false;
    }

    try {
        console.log(`Attempting to send email to ${to} via ${smtpHost}...`);
        const info = await transporter.sendMail({ from: emailUser, to, subject, text });
        console.log(`Email sent to ${to}: ${info.messageId}`);
        return true;
    } catch (err) {
        const errorLog = `
[${new Date().toISOString()}] Email Failed:
To: ${to}
Subject: ${subject}
Error: ${err.message}
Code: ${err.code}
Command: ${err.command}
Stack: ${err.stack}
--------------------------------------------------
`;
        fs.appendFileSync(path.join(__dirname, '../email_error.log'), errorLog);

        console.error("Email send error Details:", {
            code: err.code,
            response: err.response,
            command: err.command,
            message: err.message
        });
        return false;
    }
};

// Get All Users (Admins + Employees)
const getAllUsers = async (req, res) => {
    try {
        // 1. Fetch Companies map (email -> company name)
        const companiesRes = await pool.query("SELECT email, name FROM companies");
        const companyMap = {}; // admin_email -> company_name
        companiesRes.rows.forEach(c => {
            companyMap[c.email] = c.name;
        });

        // 2. Fetch Admins
        const adminsRes = await crmPool.query("SELECT id, name, email, created_at, company_name FROM admins");
        const admins = adminsRes.rows.map(a => ({
            id: `admin-${a.id}`,
            real_id: a.id,
            name: a.name,
            email: a.email,
            role: 'Admin',
            company: a.company_name || companyMap[a.email] || 'Unknown', // Prefer direct DB column
            status: 'Active', // Admins usually active
            lastLogin: a.created_at // placeholder
        }));

        // 3. Fetch Employees
        const employeesRes = await crmPool.query(`
            SELECT 
                e.employee_id, 
                e.employee_name, 
                e.email, 
                e.role, 
                e.status, 
                e.created_at,
                e.company_name,
                eo.company_name as onboard_company_name 
            FROM employees e
            LEFT JOIN employee_onboard eo ON e.employee_id = eo.employee_id
        `);

        const employees = employeesRes.rows.map(e => ({
            id: `emp-${e.employee_id}`,
            real_id: e.employee_id,
            name: e.employee_name,
            email: e.email,
            role: 'Employee',
            company: e.company_name || e.onboard_company_name || 'Unknown',
            status: e.status || 'Active',
            lastLogin: e.created_at
        }));

        // Unified list
        const allUsers = [...admins, ...employees];
        res.json(allUsers);

    } catch (err) {
        console.error("getAllUsers Error:", err.message);
        res.status(500).json({ message: "Server Error" });
    }
};

// Update User
const updateUser = async (req, res) => {
    const { id } = req.params; // e.g. "admin-1"
    const { name, email, status, company } = req.body;

    // Parse ID
    const [type, realId] = id.split('-');

    try {
        let oldEmail = '';

        if (type === 'admin') {
            // Get old email for company map update
            const oldUser = await crmPool.query("SELECT email FROM admins WHERE id = $1", [realId]);
            if (oldUser.rows.length > 0) oldEmail = oldUser.rows[0].email;

            // Update Admin Table
            await crmPool.query("UPDATE admins SET name = COALESCE($1, name), email = COALESCE($2, email) WHERE id = $3", [name, email, realId]);

            // Update CF Companies Table (Company Name & Email sync)
            if (company && company !== 'Unknown' && oldEmail) {
                // Determine target email (old or new)
                const targetEmail = oldEmail;
                // We update the company row identified by the OLD email, setting new Name and new Email if changed
                await pool.query("UPDATE companies SET name = COALESCE($1, name), email = COALESCE($2, email) WHERE email = $3", [company, email, targetEmail]);
            }

        } else if (type === 'emp') {
            // Update employees table (Added company_name)
            await crmPool.query(
                "UPDATE employees SET employee_name = COALESCE($1, employee_name), email = COALESCE($2, email), status = COALESCE($3, status), company_name = COALESCE($4, company_name) WHERE employee_id = $5",
                [name, email, status, company, realId]
            );

            // Update employee_onboard table (Sync company_name)
            // Ensure we update it to maintain consistency as per requirements
            if (company !== undefined) {
                await crmPool.query(
                    "UPDATE employee_onboard SET company_name = $1 WHERE employee_id = $2",
                    [company, realId]
                );
            }
        }

        const io = req.io;
        io.emit("user_updated", { id, name, email, status, company }); // Broadcast with company

        // System Log
        await createLog({
            category: 'User',
            action_type: 'Update User',
            description: `Updated user details for ID: ${id} (${email})`,
            actor: 'Super Admin',
            status: 'Success',
            severity: 'Medium'
        });

        res.json({ message: "User updated" });
    } catch (err) {
        console.error("Update User Error:", err);
        res.status(500).json({ message: "Server Error", error: err.message });
    }
};

const deleteUser = async (req, res) => {
    const { id } = req.params; // e.g. "admin-1"
    const [type, realId] = id.split('-');

    try {
        if (type === 'admin') {
            await crmPool.query("DELETE FROM admins WHERE id = $1", [realId]);
            // Optional: Delete from companies table? Taking conservative approach: Do NOT delete company account automatically.
        } else if (type === 'emp') {
            await crmPool.query("DELETE FROM employees WHERE employee_id = $1", [realId]);
        }

        const io = req.io;
        io.emit("user_deleted", id);

        // System Log
        await createLog({
            category: 'User',
            action_type: 'Delete User',
            description: `Deleted user ID: ${id}`,
            actor: 'Super Admin',
            status: 'Success',
            severity: 'High'
        });

        res.json({ message: "User deleted" });
    } catch (err) {
        console.error("Delete User Error:", err);
        res.status(500).json({ message: "Server Error", error: err.message });
    }
};

// --- PASSWORD RESET FLOW (SECURE: IN-MEMORY OTP) ---

// In-Memory OTP Store (Key: userId, Value: { otp, expiry })
const otpStore = new Map();

const sendOtp = async (req, res) => {
    const { userId } = req.body; // "admin-1"

    // Validate input
    if (!userId) return res.status(400).json({ message: "User ID is required" });

    const [type, realId] = userId.split('-');

    try {
        let email = '';
        let name = '';
        let roleName = '';

        if (type === 'admin') {
            const r = await crmPool.query("SELECT name, email FROM admins WHERE id = $1", [realId]);
            if (r.rows.length) {
                email = r.rows[0].email;
                name = r.rows[0].name;
                roleName = 'Admin';
            }
        } else if (type === 'emp') {
            const r = await crmPool.query("SELECT employee_name, email FROM employees WHERE employee_id = $1", [realId]);
            if (r.rows.length) {
                email = r.rows[0].email;
                name = r.rows[0].employee_name;
                roleName = 'Employee';
            }
        }

        if (!email) return res.status(404).json({ message: "User not found or no email configured" });

        // Generate OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiry = Date.now() + 10 * 60 * 1000; // 10 mins

        // Store OTP In-Memory FIRST
        otpStore.set(userId, { otp, expiry });

        // Email Content
        const subject = `${roleName} Password Reset OTP`;
        const text = `
Hello ${name},

Role: ${roleName}

Your OTP for password reset is: ${otp}

This OTP is valid for 10 minutes.
`;

        // Attempt to Send Email
        console.log(`Attempting to send OTP to ${email} for user ${userId}`);
        const emailSuccess = await sendEmail(email, subject, text);

        if (!emailSuccess) {
            // CRITICAL: Cleanup Memory if Email Fails
            otpStore.delete(userId);
            console.error(`Failed to send OTP email to ${email}. Cleaning up memory store.`);

            // Log Failure
            await createLog({
                category: 'User',
                action_type: 'Reset Password',
                description: `Failed to send OTP to ${email} (Email Service Error)`,
                actor: 'Super Admin',
                status: 'Failure'
            });

            return res.status(500).json({ message: "Failed to send OTP email. Please check server logs." });
        }

        // Only reach here if email succeeded
        await createLog({
            category: 'User',
            action_type: 'Reset Password',
            description: `OTP sent successfully to ${email}`,
            actor: 'Super Admin',
            status: 'Success'
        });

        res.json({ message: "OTP sent successfully", email, success: true });

    } catch (err) {
        console.error("Send OTP Controller Error:", err);
        // Ensure cleanup on crash
        otpStore.delete(userId);
        res.status(500).json({ message: "Server Error processing OTP request" });
    }
};

const verifyOtpAndReset = async (req, res) => {
    const { userId, otp, newPassword } = req.body;
    const [type, realId] = userId.split('-');

    try {
        // Retrieve OTP from In-Memory Store
        const storedData = otpStore.get(userId);

        if (!storedData) {
            return res.status(400).json({ message: "OTP Invalid or Expired (Request new OTP)" });
        }

        const { otp: validOtp, expiry: validExpiry } = storedData;

        if (validOtp !== otp) {
            return res.status(400).json({ message: "Invalid OTP" });
        }
        if (Date.now() > validExpiry) {
            otpStore.delete(userId); // Cleanup expired
            return res.status(400).json({ message: "OTP Expired" });
        }

        // Hash Password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        // Update Password ONLY (Do NOT touch OTP columns in DB)
        if (type === 'admin') {
            await crmPool.query("UPDATE admins SET password = $1 WHERE id = $2", [hashedPassword, realId]);
        } else {
            // Employee table usually uses 'website_pass' or 'company_email_password'. Assuming 'website_pass' for login.
            await crmPool.query("UPDATE employees SET website_pass = $1 WHERE employee_id = $2", [hashedPassword, realId]);
        }

        // Clear OTP from memory
        otpStore.delete(userId);

        await createLog({ category: 'User', action_type: 'Reset Password', description: `Password reset success for ID: ${userId}`, actor: 'Super Admin', status: 'Success' });

        res.json({ message: "Password reset successfully" });

    } catch (err) {
        console.error("Verify OTP Error:", err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Create New Admin (Skandax_db -> admins)
const createAdmin = async (req, res) => {
    const { name, email, password, companyName } = req.body;

    console.log("Create Admin Request Body:", req.body); // DEBUG LOG

    // Validate Input
    if (!name || !email || !password || !companyName) {
        console.log("Missing admin fields:", { name, email, password, companyName });
        return res.status(400).json({ message: "All fields are required (Name, Email, Password, Company Name)" });
    }

    try {
        // 1. Check if Admin already exists
        const userCheck = await crmPool.query("SELECT * FROM admins WHERE email = $1", [email]);
        if (userCheck.rows.length > 0) {
            return res.status(400).json({ message: "Admin with this email already exists" });
        }

        // 2. Hash Password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // 3. Insert into admins table
        const newAdminQuery = `
            INSERT INTO admins (name, email, password, company_name, created_at)
            VALUES ($1, $2, $3, $4, NOW())
            RETURNING id, name, email, company_name
        `;
        const newAdmin = await crmPool.query(newAdminQuery, [name, email, hashedPassword, companyName]);

        // 4. Send Welcome Email
        try {
            if (emailUser && emailPass) {
                const emailBody = `
Congratulations ${name},

Your Admin account has been successfully created.

Company Name: ${companyName}
Mail ID: ${email}
Website Password: ${password}

You can now log in and start using the system.
`;

                await transporter.sendMail({
                    from: emailUser,
                    to: email,
                    subject: "Admin Account Created", // Subject as requested
                    text: emailBody
                });
                console.log(`Welcome email sent to new Admin: ${email}`);
            } else {
                console.log("Skipping welcome email: Credentials missing.");
            }
        } catch (emailErr) {
            console.error("Failed to send welcome email:", emailErr);
            // Log but don't fail the request
        }

        // 5. Log Activity
        await createLog({
            category: 'User',
            action_type: 'Create User',
            description: `Created new Admin: ${name} (${email}) for company ${companyName}`,
            actor: 'Super Admin',
            status: 'Success',
            severity: 'Medium'
        });

        // Broadcast update
        const io = req.io;
        if (io) {
            io.emit("user_created", { type: 'admin', user: newAdmin.rows[0] });
        }

        res.status(201).json({
            message: "Admin created successfully",
            user: newAdmin.rows[0]
        });

    } catch (err) {
        console.error("Create Admin Error:", err);
        res.status(500).json({ message: "Server Error", error: err.message });
    }
};

module.exports = { getAllUsers, updateUser, deleteUser, sendOtp, verifyOtpAndReset, createAdmin };
