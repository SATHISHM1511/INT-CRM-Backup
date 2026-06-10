import pool from "../config/pgPool.js";
import { createNotification } from "../utils/notificationHelper.js";
import { notifyUser, notifyCompanyAdmins } from "./moduleStatusController.js";
import fs from "fs";

/**
 * POST /api/eod
 * Submit a new EOD report (Text based - Legacy/Existing functionality kept)
 */
export const createEOD = async (req, res) => {
    try {
        const { work, startTime, endTime, status } = req.body;
        const employeeEmail = req.user.email;
        const employeeName = req.user.name || req.user.fullName || "Unknown";

        if (!work) {
            return res.status(400).json({ error: "Work details are required" });
        }

        const query = `
      INSERT INTO eod_reports (employee_email, employee_name, work_description, start_time, end_time, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
      RETURNING *;
    `;
        const values = [employeeEmail, employeeName, work, startTime, endTime, status];
        const result = await pool.query(query, values);

        const io = req.app.get("io");

        // Notify Admins about EOD text report
        const adminQ = await pool.query("SELECT id, name, email FROM admins");
        for (const admin of adminQ.rows) {
            await createNotification({
                title: "New EOD Report",
                message: `${employeeName} submitted EOD: ${status}`,
                type: 'eod',
                user: { id: admin.id, name: admin.name, email: admin.email },
                created_by_name: employeeName,
                io,
                redirectUrl: "/admin/eod"
            });
        }

        // RED DOT: Notify Company Admins
        const userCompany = req.user.company_name;
        const userId = req.user.id;
        if (userCompany) {
            await notifyCompanyAdmins(userCompany, 'eod', userId);
        }

        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error("Create EOD Error:", err);
        res.status(500).json({ error: "Server error: " + err.message });
    }
};

/**
 * GET /api/eod
 * Get EOD reports (Legacy) - Company Isolated
 */
export const getEODs = async (req, res) => {
    try {
        const employeeEmail = req.user.email;
        const isAdmin = req.user.role === 'admin';
        const companyName = req.user.company_name;

        let query;
        let values = [];

        if (isAdmin) {
            // Admin: Fetch all reports for employees in the SAME company
            query = `
                SELECT r.*, COALESCE(ep.photo, ap.photo) as employee_photo
                FROM eod_reports r
                JOIN employees e ON r.employee_email = e.email
                LEFT JOIN employee_profiles ep ON LOWER(r.employee_email) = LOWER(ep.email)
                LEFT JOIN admin_profiles ap ON LOWER(r.employee_email) = LOWER(ap.email)
                WHERE e.company_name = $1
                ORDER BY r.created_at DESC
            `;
            values = [companyName];
        } else {
            // Employee: Fetch only own reports
            query = `SELECT * FROM eod_reports WHERE employee_email = $1 ORDER BY created_at DESC`;
            values = [employeeEmail];
        }

        const result = await pool.query(query, values);
        res.json(result.rows);
    } catch (err) {
        console.error("Get EODs Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};


/**
 * PATCH /api/eod/:id/status
 * Update EOD Status (Employee)
 */
export const updateEODStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, work } = req.body;
        const employeeEmail = req.user.email;

        // Verify ownership OR Admin
        let checkQuery = "SELECT * FROM eod_reports WHERE id = $1";
        let checkParams = [id];

        // If not admin, enforce ownership
        if (req.user.role !== 'admin') {
            checkQuery += " AND employee_email = $2";
            checkParams.push(employeeEmail);
        }

        const check = await pool.query(checkQuery, checkParams);

        if (check.rows.length === 0) {
            return res.status(404).json({ error: "Report not found or unauthorized" });
        }

        const report = check.rows[0];

        // Update with RETURNING * so frontend gets the updated row
        const query = `
            UPDATE eod_reports 
            SET status = COALESCE($1, status), 
                work_description = COALESCE($2, work_description) 
            WHERE id = $3 
            RETURNING *
        `;
        const result = await pool.query(query, [status || null, work || null, id]);

        res.json(result.rows[0]);

        // RED DOT: Notify Employee if Rejected
        if (status === 'Rejected') {
            try {
                const empRes = await pool.query("SELECT employee_id FROM employees WHERE email = $1", [report.employee_email]);
                if (empRes.rows.length > 0) {
                    const empId = empRes.rows[0].employee_id;

                    // 1. Socket Notif (Immediate)
                    await notifyUser({ userId: empId, role: 'employee', module: 'eod' });

                    // 2. Persistent Notif (Offline Sync)
                    const io = req.app.get("io");
                    await createNotification({
                        title: "EOD Rejected",
                        message: `Your EOD report submitted on ${new Date(report.created_at).toLocaleDateString()} was rejected`,
                        type: 'eod',
                        user: { id: empId, email: report.employee_email, name: report.employee_name || "Employee" },
                        created_by_name: req.user.name || "Admin",
                        io,
                        redirectUrl: "/employee/eod"
                    });
                }
            } catch (e) { console.error("EOD Notify Error", e); }
        }

    } catch (err) {
        console.error("Update EOD Status Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

/**
 * DELETE /api/eod/:id
 * Delete EOD report
 */
export const deleteEOD = async (req, res) => {
    try {
        const { id } = req.params;
        const employeeEmail = req.user.email;

        // Verify ownership OR Admin
        let checkQuery = "SELECT * FROM eod_reports WHERE id = $1";
        let checkParams = [id];

        // If not admin, enforce ownership (Only employees can delete their OWN records)
        if (req.user.role !== 'admin') {
            checkQuery += " AND employee_email = $2";
            checkParams.push(employeeEmail);
        }

        const check = await pool.query(checkQuery, checkParams);

        if (check.rows.length === 0) {
            return res.status(404).json({ error: "Report not found or unauthorized" });
        }

        await pool.query("DELETE FROM eod_reports WHERE id = $1", [id]);

        res.json({ message: "EOD report deleted successfully" });
    } catch (err) {
        console.error("Delete EOD Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

// ==========================================
// NEW: EOD MONITORING CONTROLLERS
// ==========================================

export const getAdminEODStats = async (req, res) => {
    try {
        const { date } = req.query;
        const companyName = req.user.company_name;

        let targetDate = date;
        if (!targetDate) {
            targetDate = new Date().toISOString().split('T')[0];
        }

        // Summary Stats (Filtered by Company)
        const statsQuery = `
            SELECT
              COUNT(ss.*)                     AS expected,
              COUNT(ss.*) FILTER (WHERE ss.status = 'captured') AS captured,
              COUNT(ss.*) FILTER (WHERE ss.status = 'missed')   AS missed,
              ROUND(
                (COUNT(ss.*) FILTER (WHERE ss.status = 'captured') * 100.0)
                / NULLIF(COUNT(ss.*), 0), 2
              ) AS compliance
            FROM screenshot_schedules ss
            JOIN employees e ON ss.employee_id = e.employee_id
            WHERE DATE(ss.scheduled_time) = $1 AND e.company_name = $2
        `;
        const statsRes = await pool.query(statsQuery, [targetDate, companyName]);

        // Employee-wise Breakdown (Filtered by Company)
        const empQuery = `
            SELECT 
                e.employee_id,
                e.employee_name,
                COALESCE(ep.photo, ap.photo) AS photo,
                COUNT(ss.*) FILTER (WHERE ss.status='captured') AS captured,
                COUNT(ss.*) FILTER (WHERE ss.status='missed')   AS missed,
                COALESCE(
                    JSON_AGG(
                        JSON_BUILD_OBJECT('id', ss.id, 'image_url', ss.image_url, 'captured_at', ss.captured_at)
                    ) FILTER (WHERE ss.status = 'captured'), '[]'
                ) AS captured_screenshots
            FROM screenshot_schedules ss
            JOIN employees e ON ss.employee_id = e.employee_id
            LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
            LEFT JOIN admin_profiles ap ON LOWER(e.email) = LOWER(ap.email)
            WHERE DATE(ss.scheduled_time) = $1 AND e.company_name = $2
            GROUP BY e.employee_id, e.employee_name, ep.photo, ap.photo
        `;
        const empRes = await pool.query(empQuery, [targetDate, companyName]);

        res.json({
            date: targetDate,
            stats: statsRes.rows[0],
            employees: empRes.rows
        });

    } catch (err) {
        console.error("Get Admin EOD Stats Error:", err);
        res.status(500).json({ error: "Server error", details: err.message });
    }
};

export const getMySchedule = async (req, res) => {
    try {
        const employeeId = req.user.id || req.user.employee_id; // Use ID, not email

        const query = `
            SELECT * FROM screenshot_schedules 
            WHERE employee_id = $1 AND DATE(scheduled_time) = CURRENT_DATE
            ORDER BY scheduled_time ASC
        `;
        const result = await pool.query(query, [employeeId]);
        res.json(result.rows);

    } catch (err) {
        console.error("Get My Schedule Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

export const uploadScreenshot = async (req, res) => {
    try {
        const employeeId = req.user.id || req.user.employee_id;
        const file = req.file;
        const { scheduleId } = req.body;

        if (!file) return res.status(400).json({ error: "No file uploaded" });
        if (!scheduleId) return res.status(400).json({ error: "Schedule ID required" });

        // Generate file URL (Assuming static serve setup)
        const fileUrl = `/uploads/${file.filename}`;

        // Update Status
        const updateQuery = `
            UPDATE screenshot_schedules
            SET status = 'captured', image_url = $1, captured_at = NOW()
            WHERE id = $2 AND employee_id = $3
            RETURNING *
        `;
        const result = await pool.query(updateQuery, [fileUrl, scheduleId, employeeId]);

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Schedule not found or authorized" });
        }

        // Socket Emit as requested
        const io = req.app.get("io");
        if (io) {
            io.to("admins").emit("screenshot:captured", {
                employeeId: employeeId,
                scheduleId: scheduleId,
                imageUrl: fileUrl,
                capturedAt: new Date()
            });
        }

        res.json({ message: "Screenshot uploaded successfully", data: result.rows[0] });

    } catch (err) {
        console.error("Upload Screenshot Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

export const deleteScreenshot = async (req, res) => {
    try {
        const { id } = req.params;
        const isAdmin = req.user.role === 'admin';

        if (!isAdmin) {
            return res.status(403).json({ error: "Unauthorized: only admins can delete screenshots" });
        }

        // 1. Get the record to find the file path
        const check = await pool.query("SELECT image_url FROM screenshot_schedules WHERE id = $1", [id]);
        if (check.rows.length === 0) {
            return res.status(404).json({ error: "Screenshot not found" });
        }

        const imageUrl = check.rows[0].image_url;

        // 2. Hard Delete from Database
        await pool.query("DELETE FROM screenshot_schedules WHERE id = $1", [id]);

        // 3. Delete File from Disk
        if (imageUrl && imageUrl.startsWith('/uploads/')) {
            const filePath = `.${imageUrl}`; // Relative to Server root
            if (fs.existsSync(filePath)) {
                try {
                    fs.unlinkSync(filePath);
                } catch (e) {
                    console.error("Failed to delete file:", e);
                }
            }
        }

        res.json({ message: "Screenshot deleted successfully" });

    } catch (err) {
        console.error("Delete Screenshot Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

export const getEodEmailSetting = async (req, res) => {
    try {
        const adminId = req.user.id;

        const result = await pool.query(
            "SELECT crm_email_enabled FROM admins WHERE id = $1",
            [adminId]
        );

        if (result.rows.length === 0) {
            return res.json({ crm_email_enabled: false });
        }

        res.json({ crm_email_enabled: result.rows[0].crm_email_enabled || false });
    } catch (err) {
        console.error("Get EOD Email Setting Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

export const toggleEodEmailSetting = async (req, res) => {
    try {
        const { enabled } = req.body;
        const adminId = req.user.id;

        const result = await pool.query(
            "UPDATE admins SET crm_email_enabled = $1 WHERE id = $2 RETURNING crm_email_enabled",
            [enabled, adminId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Admin setting not found or updated" });
        }

        res.json({ crm_email_enabled: result.rows[0].crm_email_enabled });
    } catch (err) {
        console.error("Toggle EOD Email Setting Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

