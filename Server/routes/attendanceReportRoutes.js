import express from "express";
import { authMiddleware } from "../middleware/auth.js";
import pgPool from "../config/pgPool.js";

const router = express.Router();

/**
 * Parses a "HH:MM:SS" or numeric hours value into total seconds.
 */
function parseHoursToSeconds(val) {
  if (!val && val !== 0) return 0;
  if (typeof val === "number") return val * 3600;
  const parts = String(val).split(":");
  if (parts.length === 3) {
    return parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseFloat(parts[2]);
  }
  return parseFloat(val) * 3600;
}

/**
 * Format seconds to "HH:MM:SS"
 */
function formatSeconds(secs) {
  const s = Math.max(0, Math.round(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

/**
 * Returns true if the given date string (YYYY-MM-DD) is a Sunday.
 */
function isSunday(dateStr) {
  return new Date(dateStr + "T00:00:00").getDay() === 0;
}

/**
 * Compute a summary from an array of attendance rows for a given set of working days.
 * workingDays: array of date strings (YYYY-MM-DD) in the range (excludes Sundays & holidays)
 */
function computeSummary(rows, workingDays) {
  const dateMap = {};
  rows.forEach((row) => {
    const d = row.date_str;
    if (!dateMap[d]) {
      dateMap[d] = { totalSeconds: 0, workType: row.work_type || "", isLeave: false, isCompOff: false };
    }
    const secs = parseHoursToSeconds(row.total_hours);
    dateMap[d].totalSeconds += secs;
    if (row.work_type) dateMap[d].workType = row.work_type;
  });

  let fullDays = 0;
  let halfDays = 0;
  let leaveCount = 0;
  let compOffCount = 0;
  let totalWorkedSeconds = 0;

  workingDays.forEach((dateStr) => {
    const entry = dateMap[dateStr];
    if (!entry) {
      // No record = absent/leave (already in leaves or just absent)
      leaveCount++;
      return;
    }
    const wt = (entry.workType || "").toLowerCase();
    totalWorkedSeconds += entry.totalSeconds;

    if (wt.includes("comp off") || wt.includes("comp-off")) {
      compOffCount++;
    } else if (wt.includes("half day") || wt.includes("half-day")) {
      halfDays++;
    } else if (
      wt.includes("leave") ||
      wt.includes("absent") ||
      wt.includes("not clock") ||
      wt.includes("not login")
    ) {
      leaveCount++;
    } else if (entry.totalSeconds >= 8 * 3600) {
      fullDays++;
    } else if (entry.totalSeconds >= 4 * 3600) {
      halfDays++;
    } else if (entry.totalSeconds > 0) {
      // < 4 hours worked but logged
      leaveCount++;
    } else {
      leaveCount++;
    }
  });

  const totalWorkingDays = workingDays.length;
  const expectedSeconds = totalWorkingDays * 8 * 3600;

  return {
    totalWorkingDays,
    fullDays,
    halfDays,
    leaveCount,
    compOffCount,
    totalWorkedSeconds,
    expectedSeconds,
    totalWorkingHours: formatSeconds(totalWorkedSeconds),
    belowExpected: totalWorkedSeconds < expectedSeconds,
  };
}

/**
 * GET /api/attendance-report/summary
 * Query params:
 *   - user_id: employee ID (admin must own same company)
 *   - type: "weekly" | "monthly" | "yearly"
 *   - week_start: YYYY-MM-DD (Monday) [weekly]
 *   - week_end:   YYYY-MM-DD (Sunday) [weekly]
 *   - month:      YYYY-MM  [monthly]
 *   - year:       YYYY     [yearly]
 */
router.get("/summary", authMiddleware, async (req, res) => {
  try {
    const currentUser = req.user;
    if (!currentUser) return res.status(401).json({ error: "Unauthorized" });

    const isAdmin = currentUser.role && currentUser.role.toLowerCase() === "admin";
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const { user_id, type, week_start, week_end, month, year } = req.query;
    if (!user_id) return res.status(400).json({ error: "user_id is required" });

    // ── COMPANY ISOLATION ──────────────────────────────────────────────────────
    // A row in the Attendance History table can be EITHER:
    //   1. An Employee  → employee_id is from the `employees` table
    //   2. An Admin     → their clock-in creates a shadow record in `employees`,
    //                     but they also exist in the `admins` table.
    //
    // Strategy:
    //   a) Try `employees` table first (handles both real employees AND admin shadows).
    //   b) If not found there, try `admins` table (in case the shadow was never created
    //      but the admin's company still needs to be verified).
    //   Either way, ensure the company matches.

    let targetUser = null;
    let resolvedEmployeeId = user_id; // the employee_id used in time_logs
    let targetRole = "employee";

    // Step 1 – try employees table (works for employees AND admin shadow records)
    const empCheck = await pgPool.query(
      `SELECT employee_id, employee_name, company_name, role
       FROM employees
       WHERE employee_id = $1 AND company_name = $2`,
      [user_id, currentUser.company_name]
    );

    if (empCheck.rows.length > 0) {
      targetUser = empCheck.rows[0];
      resolvedEmployeeId = targetUser.employee_id;
      targetRole = targetUser.role;
    } else {
      // Step 2 – try admins table (admin_id may differ from shadow employee_id)
      const adminCheck = await pgPool.query(
        `SELECT id, name, company_name, role
         FROM admins
         WHERE id = $1 AND company_name = $2`,
        [user_id, currentUser.company_name]
      );

      if (adminCheck.rows.length > 0) {
        const admin = adminCheck.rows[0];
        targetRole = "admin";

        // Look up their shadow employee record so we can query time_logs correctly
        const shadowCheck = await pgPool.query(
          `SELECT employee_id, employee_name, company_name, role
           FROM employees
           WHERE email = (SELECT email FROM admins WHERE id = $1)
           LIMIT 1`,
          [user_id]
        );

        if (shadowCheck.rows.length > 0) {
          targetUser = shadowCheck.rows[0];
          resolvedEmployeeId = targetUser.employee_id;
        } else {
          // No shadow – use admin id directly; time_logs stores admin clocks under admin id too
          targetUser = {
            employee_id: admin.id,
            employee_name: admin.name,
            company_name: admin.company_name,
            role: "admin",
          };
          resolvedEmployeeId = admin.id;
        }
      }
    }

    if (!targetUser) {
      return res.status(403).json({ error: "Access denied: user not in your company" });
    }

    // ── DATE RANGE ─────────────────────────────────────────────────────────────
    let startDate, endDate;

    if (type === "weekly") {
      if (!week_start || !week_end) return res.status(400).json({ error: "week_start and week_end required" });
      startDate = week_start;
      endDate = week_end;
    } else if (type === "monthly") {
      if (!month) return res.status(400).json({ error: "month (YYYY-MM) required" });
      const [y, m] = month.split("-");
      const lastDay = new Date(parseInt(y), parseInt(m), 0);
      startDate = `${y}-${m.padStart(2, "0")}-01`;
      endDate = lastDay.toISOString().split("T")[0];
    } else if (type === "yearly") {
      if (!year) return res.status(400).json({ error: "year required" });
      startDate = `${year}-01-01`;
      endDate = `${year}-12-31`;
    } else {
      return res.status(400).json({ error: "type must be weekly, monthly, or yearly" });
    }

    // ── HOLIDAYS in range (company-level isolation) ────────────────────────────
    const holidayRes = await pgPool.query(
      `SELECT to_char(date, 'YYYY-MM-DD') as date_str
       FROM holidays
       WHERE date BETWEEN $1 AND $2
         AND (type = 'national' OR company_name = $3)`,
      [startDate, endDate, currentUser.company_name]
    );
    const holidaySet = new Set(holidayRes.rows.map((h) => h.date_str));

    // ── BUILD WORKING DAYS LIST (Mon–Sat, excluding Sun & holidays) ────────────
    const workingDays = [];
    let cur = new Date(startDate + "T00:00:00");
    const endD = new Date(endDate + "T00:00:00");

    while (cur <= endD) {
      const ds = cur.toISOString().split("T")[0];
      const day = cur.getDay();
      if (day !== 0 && !holidaySet.has(ds)) {
        workingDays.push(ds);
      }
      cur.setDate(cur.getDate() + 1);
    }

    // ── FETCH TIME LOGS ────────────────────────────────────────────────────────
    // time_logs.employee_id stores the shadow employee_id for admins too.
    // We query by resolvedEmployeeId (which is the shadow id if admin, or real id if employee).
    const logRes = await pgPool.query(
      `SELECT
         TO_CHAR(t.login_time, 'YYYY-MM-DD') as date_str,
         t.total_hours,
         t.work_type,
         t.status
       FROM time_logs t
       WHERE t.employee_id = $1
         AND DATE(t.login_time) BETWEEN $2 AND $3
       ORDER BY t.login_time ASC`,
      [resolvedEmployeeId, startDate, endDate]
    );

    // ── FETCH APPROVED LEAVES ──────────────────────────────────────────────────
    // Leaves are stored with either employee_id OR admin_id depending on the role.
    const leaveRes = await pgPool.query(
      `SELECT
         TO_CHAR(l.leave_date, 'YYYY-MM-DD') as date_str,
         l.leave_type,
         l.reason
       FROM employee_leaves l
       WHERE (l.employee_id = $1 OR l.admin_id = $5)
         AND l.status = 'APPROVED'
         AND l.company_name = $2
         AND l.leave_date BETWEEN $3 AND $4`,
      [resolvedEmployeeId, currentUser.company_name, startDate, endDate, String(user_id)]
    );

    // Merge leaves into rows
    const allRows = [...logRes.rows];
    leaveRes.rows.forEach((lv) => {
      const existing = allRows.find((r) => r.date_str === lv.date_str);
      if (existing) {
        if (!existing.work_type || existing.work_type === "") {
          existing.work_type = lv.leave_type;
        }
      } else {
        allRows.push({ date_str: lv.date_str, total_hours: 0, work_type: lv.leave_type, status: "Approved Leave" });
      }
    });

    // ── COMPUTE SUMMARY ────────────────────────────────────────────────────────
    const summary = computeSummary(allRows, workingDays);

    return res.json({
      user: {
        id: resolvedEmployeeId,
        name: targetUser.employee_name,
        role: targetRole,
        company_name: targetUser.company_name,
      },
      type,
      startDate,
      endDate,
      ...summary,
    });
  } catch (err) {
    console.error("Attendance Report Error:", err);
    return res.status(500).json({ error: err.message });
  }
});

export default router;

