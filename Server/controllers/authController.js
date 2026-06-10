import pgPool from "../config/pgPool.js";
import cfPool from "../config/controlFlowDb.js";
import bcrypt from "bcryptjs";
import sendMail from "../utils/sendMail.js";
import generateOTP from "../utils/generateOTP.js";
import jwt from "jsonwebtoken";
import { createNotification } from "../utils/notificationHelper.js";

const db = pgPool;

import EmployeeDeviceBinding from "../models/EmployeeDeviceBinding.model.js";
import Device from "../models/Device.model.js";
import DeviceLoginLog from "../models/DeviceLoginLog.model.js";
import { generateDeviceHash } from "../utils/deviceFingerprint.js";

// =======================================================
// UNIVERSAL LOGIN (ADMIN + EMPLOYEE)
// =======================================================
export const universalLogin = async (req, res) => {
  try {
    const { email, password, rememberMe } = req.body;

    if (!email || !password)
      return res.status(400).json({ message: "Email & Password required" });

    let user = null;
    let role = null;
    let isMatch = false;

    // ==========================================
    // 1️⃣ IDENTIFY USER & VALIDATE PASSWORD
    // ==========================================

    // A) Check SUPER ADMIN (Control Flow) First
    // ==========================================
    const cfResult = await cfPool.query("SELECT * FROM super_admin WHERE email = $1", [email]);

    if (cfResult.rows.length > 0) {
      const superAdmin = cfResult.rows[0];
      isMatch = await bcrypt.compare(password, superAdmin.password);

      if (isMatch) {
        user = superAdmin;
        role = "super_admin";
      } else {
        return res.status(400).json({ message: "Invalid credentials" });
      }
    } else {
      // B) Check ADMINS Table (CRM)
      const adminResult = await db.query("SELECT * FROM admins WHERE email = $1", [email]);

      if (adminResult.rows.length > 0) {
        // ADMIN FLOW (Bcrypt)
        const admin = adminResult.rows[0];
        isMatch = await bcrypt.compare(password, admin.password);
        if (isMatch) {
          user = admin;
          role = "admin";
        } else {
          return res.status(400).json({ message: "Invalid password confirmation" });
        }
      } else {
        // B) Check EMPLOYEES Table (employee_onboard)
        const onboardResult = await db.query("SELECT * FROM employee_onboard WHERE email = $1", [email]);

        if (onboardResult.rows.length > 0) {
          // EMPLOYEE FLOW (Plain Text)
          const emp = onboardResult.rows[0];
          // Strict plain text comparison
          if (emp.website_pass === password) {
            // Check if exists in EMPLOYEES table (Source of Truth for company_name)
            const empRecord = await db.query("SELECT * FROM employees WHERE email = $1", [email]);

            if (empRecord.rows.length > 0) {
              user = empRecord.rows[0]; // Use this as it has company_name
              user = empRecord.rows[0]; // Use this as it has company_name
              // user.id assignment is now handled explicitly in Token Generation step
              user.name = user.employee_name; // Normalize Name for Frontend
            } else {
              user = emp; // Fallback (might miss company_name)
              // Sync to employees if missing
              await db.query(
                `INSERT INTO employees (employee_id, employee_name, email, role, created_at, updated_at)
                 VALUES ($1, $2, $3, 'employee', NOW(), NOW())`,
                [emp.id, emp.name, emp.email]
              );
            }

            role = "employee";
            isMatch = true;
          } else {
            return res.status(400).json({ message: "Invalid password confirmation" });
          }
        }
      }
    }

    if (!user || !isMatch) {
      return res.status(404).json({ message: "User not found or invalid credentials" });
    }

    // ==========================================
    // 1.5️⃣ DETERMINE STRICT USER ID
    // ==========================================
    let finalUserId;
    if (role === 'employee') {
      finalUserId = user.employee_id || user.id;
    } else {
      finalUserId = user.id;
    }

    if (!finalUserId) {
      console.error(`❌ CRITICAL LOGIN ERROR: No ID found for user ${user.email} (Role: ${role})`);
      return res.status(500).json({ message: "User Identity Verification Failed" });
    }
    console.log(`🔑 Login Identity Confirmed: ${user.email}, Role: ${role}, ID: ${finalUserId}`);

    // ==========================================
    // 2️⃣ DEVICE TRUST CHECK (CRITICAL)
    // ==========================================
    const clientFingerprint = req.headers["x-device-fingerprint"] || "";
    const currentHash = generateDeviceHash(req, clientFingerprint);

    console.log(`LOGIN ATTEMPT: User=${user.email}, Role=${role}, FP=${currentHash}`);

    // Check if THIS user has ANY active bound device
    const binding = await EmployeeDeviceBinding.findOne({
      where: { employee_id: finalUserId, active: true },
      include: [Device]
    });

    if (binding) {
      // A binding EXISTS. We MUST validate against it.
      const boundFingerprint = binding.Device ? binding.Device.fingerprint : null;

      if (boundFingerprint !== currentHash) {
        console.log(`❌ DEVICE BLOCK: Bound=${boundFingerprint} vs Current=${currentHash}`);

        await DeviceLoginLog.create({
          employee_id: finalUserId,
          status: "BLOCKED",
          reason: "Login Blocked: Device Mismatch",
          fingerprint_attempt: currentHash
        });

        return res.status(403).json({
          error: "Access Denied",
          message: "This CRM can be accessed only from your assigned company laptop. Please contact IT support."
        });
      }
    }

    // Pass -> Log Success
    if (binding) {
      await DeviceLoginLog.create({
        employee_id: finalUserId,
        device_id: binding.Device.id,
        status: "SUCCESS",
        reason: "Login (Trusted Device)",
        fingerprint_attempt: currentHash
      });
    }

    // ==========================================
    // 3️⃣ GENERATE TOKEN & RESPONSE
    // ==========================================
    // FETCH PHOTO (Admin or Employee) for immediate UI update
    let userPhoto = null;
    try {
      if (role === 'admin') {
        const pRes = await db.query("SELECT photo FROM admin_profiles WHERE LOWER(email) = LOWER($1)", [user.email]);
        if (pRes.rows.length > 0) userPhoto = pRes.rows[0].photo;
      } else if (role === 'employee') {
        const pRes = await db.query("SELECT photo FROM employee_profiles WHERE LOWER(email) = LOWER($1)", [user.email]);
        if (pRes.rows.length > 0) userPhoto = pRes.rows[0].photo;
      }
    } catch (e) {
      console.error("Photo Fetch Error in Login:", e);
    }



    const tokenExpiry = rememberMe ? "7d" : "2h";
    // ── Fetch trial/plan info for admin to embed in token ──
    let trialInfo = {};
    if (role === 'admin') {
      try {
        const trialRes = await db.query(
          `SELECT company_created_at, trial_ends_at, plan_status, max_admins, max_employees
           FROM admins WHERE id = $1`,
          [finalUserId]
        );
        if (trialRes.rows.length > 0) {
          const t = trialRes.rows[0];
          trialInfo = {
            company_created_at: t.company_created_at,
            trial_ends_at: t.trial_ends_at,
            plan_status: t.plan_status,
            max_admins: t.max_admins,
            max_employees: t.max_employees
          };
        }
      } catch (e) { console.error('Trial info fetch error:', e.message); }
    }

    // For employees, fetch company-level trial info via company_name
    if (role === 'employee') {
      try {
        const empTrialRes = await db.query(
          `SELECT company_created_at, trial_ends_at, plan_status
           FROM admins WHERE company_name = $1 ORDER BY created_at ASC LIMIT 1`,
          [user.company_name]
        );
        if (empTrialRes.rows.length > 0) {
          const t = empTrialRes.rows[0];
          trialInfo = {
            company_created_at: t.company_created_at,
            trial_ends_at: t.trial_ends_at,
            plan_status: t.plan_status
          };
        }
      } catch (e) { console.error('Employee trial info fetch error:', e.message); }
    }

    const tokenPayload = {
      id: finalUserId,
      name: user.name,
      email: user.email,
      role: role,
      company_name: user.company_name,
      photo: userPhoto, // Include photo in initial state
      ...trialInfo       // Embed trial/plan fields
    };

    const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, { expiresIn: tokenExpiry });

    // Notification (Fire & Forget)
    try {
      const io = req.app.get("io");
      createNotification({
        title: "Login Successful",
        message: `Welcome back, ${user.name}`,
        type: 'login',
        user: { id: user.id, name: user.name, email: user.email },
        created_by_name: "System",
        io
      });
    } catch (e) { console.error("Notif Error:", e.message); }

    return res.json({
      message: "Login success",
      role: role,
      token,
      user: tokenPayload
    });

  } catch (err) {
    console.error("LOGIN ERROR:", err);
    return res.status(500).json({ message: "Server error" });
  }
};

// =======================================================
// FORGOT PASSWORD
// =======================================================
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    console.log(`🔑 Forgot Password requested for: ${email}`);

    if (!email)
      return res.status(400).json({ message: "Email is required" });

    // 1. Check if ADMIN
    const adminResult = await db.query(
      "SELECT * FROM admins WHERE email = $1",
      [email]
    );

    if (adminResult.rows.length > 0) {
      console.log(`✅ User identified as ADMIN: ${email}`);
      const otp = generateOTP();
      global.resetOTP = { email, otp };

      // Send to Admin
      await sendMail(
        email,
        "Admin Password Reset OTP",
        `<h3>Your OTP is: <b>${otp}</b></h3>`,
        `Your OTP is: ${otp}`
      );
      console.log(`✅ OTP sent to Admin: ${email}`);

      return res.json({
        message: "OTP sent to admin email",
        role: "admin"
      });
    }

    // 2. Check if EMPLOYEE
    const empResult = await db.query(
      "SELECT * FROM employee_onboard WHERE email = $1",
      [email]
    );

    if (empResult.rows.length === 0) {
      console.log(`❌ User not found in Admins or Employee Onboard: ${email}`);
      return res.status(404).json({ message: "User not found" });
    }

    // 3. If Employee, send OTP to EMPLOYEE (Company Email)
    console.log(`✅ User identified as EMPLOYEE: ${email}`);

    // Original Logic sent to Admin. New Requirement: Send to Employee Company Email.
    // The 'email' variable holds the company email (user input).

    const otp = generateOTP();
    global.resetOTP = { email, otp };

    const empName = empResult.rows[0].name;

    console.log(`ℹ️ Sending Employee OTP to Company Email: ${email}`);

    await sendMail(
      email,
      "Employee Password Reset OTP",
      `
    <h3>Password Reset Request</h3>
    <p>Hi ${empName},</p>
    <p>Use the OTP below to reset your password:</p>
    <p><b>OTP:</b> <span style="font-size: 20px; color: blue;">${otp}</span></p>
    <p>If you did not request this, please ignore this email.</p>
    `,
      `Hi ${empName},\nYour Password Reset OTP is: ${otp}`
    );
    console.log(`✅ OTP sent to Employee (${email})`);


    return res.json({
      message: "OTP sent to your email",
      role: "employee"
    });

  } catch (err) {
    console.error("❌ FORGOT PASSWORD ERROR:", err);
    res.status(500).json({ message: "Server error processing request", error: err.message });
  }
};

// =======================================================
// RESET PASSWORD
// =======================================================
export const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword)
      return res.status(400).json({ message: "All fields required" });

    if (!global.resetOTP || global.resetOTP.email !== email)
      return res.status(400).json({ message: "OTP expired or invalid" });

    if (global.resetOTP.otp != otp)
      return res.status(400).json({ message: "Invalid OTP" });

    const hashed = await bcrypt.hash(newPassword, 10);

    const adminUpdate = await db.query(
      "UPDATE admins SET password = $1 WHERE email = $2",
      [hashed, email]
    );

    if (adminUpdate.rowCount > 0) {
      global.resetOTP = null;
      return res.json({ message: "Admin password updated successfully" });
    }

    const empUpdate = await db.query(
      "UPDATE employee_onboard SET website_pass = $1 WHERE email = $2",
      [newPassword, email]
    );

    if (empUpdate.rowCount > 0) {
      global.resetOTP = null;
      return res.json({ message: "Employee password updated successfully" });
    }

    return res.status(400).json({ message: "User not found" });

  } catch (err) {
    console.log("RESET ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// =======================================================
// REGISTER (Self-Onboard: New Admin)
// =======================================================
// =======================================================
// REGISTER (Self-Onboard: New Admin)
// =======================================================
export const register = async (req, res) => {
  try {
    const { name, email, company_name, password } = req.body;

    if (!name || !email || !company_name || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // 1. Hash Password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 2. Insert into Admins
    // We rely on DB unique constraint for email/company to throw 23505 if duplicates exist
    const newAdmin = await db.query(
      `INSERT INTO admins (name, email, company_name, password, role, created_at, updated_at,
                           company_created_at, trial_ends_at, plan_status)
       VALUES ($1, $2, $3, $4, 'admin', NOW(), NOW(),
               NOW(), NOW() + INTERVAL '15 days', 'TRIAL')
       RETURNING id, name, email`,
      [name, email, company_name, hashedPassword]
    );

    const admin = newAdmin.rows[0];

    // 3. Emit Socket Event
    try {
      const io = req.app.get("io");
      if (io) {
        io.emit("dashboard-update", { type: "admin_created" });
      }
    } catch (socketErr) {
      console.error("Socket Emit Error:", socketErr);
    }

    // 4. Send Welcome Email (Non-blocking)
    try {
      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px; background-color: #ffffff;">
          <div style="text-align: center; padding-bottom: 20px; border-bottom: 1px solid #eee;">
            <h1 style="color: #4F46E5; margin: 0;">🎉 Welcome Aboard!</h1>
            <p style="color: #666; font-size: 16px;">Your Admin Access is Ready</p>
          </div>
          
          <div style="padding: 20px 0;">
            <p style="font-size: 16px; color: #333;">Hello <strong>${name}</strong>,</p>
            <p style="font-size: 15px; color: #555; line-height: 1.6;">
              Welcome to <strong>${company_name}</strong>! We are excited to have you on board. Your admin account has been successfully created, giving you full access to manage your team and workspace.
            </p>
            
            <div style="background-color: #f9fafb; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4F46E5;">
               <p style="margin: 5px 0; font-size: 14px; color: #333;"><strong>👤 Name:</strong> ${name}</p>
               <p style="margin: 5px 0; font-size: 14px; color: #333;"><strong>🏢 Company:</strong> ${company_name}</p>
               <p style="margin: 5px 0; font-size: 14px; color: #333;"><strong>📧 Email:</strong> ${email}</p>
               <p style="margin: 5px 0; font-size: 14px; color: #333;"><strong>🔑 Password:</strong> ${password}</p>
            </div>
            
            <p style="font-size: 14px; color: #666;">You can now log in to your dashboard to start setting up your workspace.</p>
          </div>

          <div style="text-align: center; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="font-size: 12px; color: #999;">If you have any questions, feel free to contact support.</p>
            <p style="font-weight: bold; color: #4F46E5;">Best Regards, <br> The ${company_name} Team</p>
          </div>
        </div>
      `;

      const textContent = `
🎉 Welcome to ${company_name} - Admin Access

Hello ${name},

Your admin account for ${company_name} has been successfully created.

Here are your login details:
--------------------------------------------------
Name: ${name}
Company: ${company_name}
Email: ${email}
Password: ${password}
--------------------------------------------------

You can now log in to the portal.

Best Regards,
The ${company_name} Team
`;

      await sendMail(
        email,
        `🎉 Welcome to ${company_name} - Admin Access`,
        htmlContent,
        textContent
      );
      console.log(`✅ Welcome email sent to ${email}`);
    } catch (emailErr) {
      console.error("❌ Email Sending Failed (Non-blocking):", emailErr.message);
    }

    return res.status(201).json({
      message: "Admin created successfully",
      adminId: admin.id
    });

  } catch (err) {
    console.error("REGISTER ERROR:", err);
    // Handle unique constraint violations
    if (err.code === '23505') {
      return res.status(400).json({ message: "Admin already exists" });
    }
    return res.status(500).json({ message: "Database error" });
  }
};

