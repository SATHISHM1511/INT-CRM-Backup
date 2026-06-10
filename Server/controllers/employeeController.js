import pgPool from "../config/pgPool.js";
const db = pgPool;

import bcrypt from "bcryptjs";
import sendMail from "../utils/sendMail.js";

// ---------------- EMPLOYEE LOGIN ----------------
export const employeeLogin = async (req, res) => {
  try {
    const { company_email, password } = req.body;

    const result = await db.query(
      "SELECT * FROM employees WHERE email = $1",
      [company_email]
    );

    if (result.rows.length === 0)
      return res.status(404).json({ message: "Employee not found" });

    const emp = result.rows[0];

    if (password !== emp.website_pass)
      return res.status(400).json({ message: "Invalid website password" });

    // Real-time Update (Attendance might change)
    const io = req.app.get("io");
    if (io) io.emit("dashboard-update", { type: "employee_login" });

    return res.json({
      message: "Employee login success",
      employee: emp
    });

  } catch (err) {
    console.log(err);
    return res.status(500).json({ message: "Server error" });
  }
};


// ---------------- UPDATE PASSWORD ----------------
export const updatePassword = async (req, res) => {
  try {
    const { email, password } = req.body;

    const hashed = await bcrypt.hash(password, 10);

    const result = await db.query(
      "UPDATE employees SET password = $1 WHERE email = $2",
      [hashed, email]
    );

    if (result.rowCount === 0)
      return res.status(404).json({ message: "Employee not found" });

    return res.json({ message: "Password updated successfully" });

  } catch (err) {
    console.log(err);
    return res.status(500).json({ message: "Server error" });
  }
};


// ---------------- EMPLOYEE ONBOARD ----------------
export const employeeOnboard = async (req, res) => {
  try {
    const { personal_email } = req.body;

    if (!personal_email)
      return res.status(400).json({ message: "Personal Email is required" });

    // Find employee by personal email and not onboarded
    const result = await db.query(
      "SELECT * FROM employees WHERE personal_email = $1 AND onboarded = false",
      [personal_email]
    );

    if (result.rows.length === 0)
      return res.status(404).json({
        message: "No employee found with this personal email or already onboarded"
      });

    const emp = result.rows[0];

    // Mark as onboarded
    await db.query(
      "UPDATE employees SET onboarded = true WHERE id = $1",
      [emp.id]
    );

    const msg = `
🎉 Congratulations ${emp.name}!

You are now officially onboarded.

👉 Company Email: ${emp.email}
👉 Company Gmail Password: ${emp.company_email_password}
👉 Website Login Password (6-digit): ${emp.website_pass}

Login Website: https://int.skandax.nexus/

Welcome to the team! 💼
`;

    await sendMail(personal_email, "Welcome Onboard!", msg);

    // Real-time Update
    const io = req.app.get("io");
    if (io) io.emit("dashboard-update", { type: "employee_onboarded" });

    return res.json({
      message: "Onboarding email sent successfully!",
      employee_name: emp.name,
      company_email: emp.email
    });

  } catch (err) {
    console.log(err);
    return res.status(500).json({ message: "Server error" });
  }
};

// ---------------- DASHBOARD STATS ----------------
export const getDashboardStats = async (req, res) => {
  console.log("Fetching Employee Dashboard Stats...");
  const response = {
    attendanceToday: { status: "Absent", punchIn: "-" },
    attendanceHistory: [],
    absenteesList: [],
    projectSummary: { total: 0, inProgress: 0, completed: 0 },
    recentTasks: [],
    recentTasks: [],
    recentAnnouncements: [],
    upcomingMeetings: [],
    recentMessages: []
  };

  try {
    const { employeeId } = req.query;

    if (!employeeId) {
      return res.status(400).json({ message: "Employee ID is required" });
    }

    // Get Employee Email first (AND CHECK COMPANY ISOLATION)
    let employeeEmail = null;
    try {
      const empRes = await db.query(
        `SELECT email FROM employees WHERE employee_id = $1 AND company_name = $2`,
        [employeeId, req.user.company_name || '']
      );

      if (empRes.rows.length === 0) {
        // If no employee found in this company, strictly return empty or error to prevent leakage
        console.warn(`Unauthorized Access Attempt or Invalid ID: Emp ${employeeId} not in company ${req.user.company_name}`);
        return res.status(403).json({ message: "Access Denied: Employee not found in your company" });
      }

      employeeEmail = empRes.rows[0].email;
    } catch (e) {
      console.error("Employee Email Fetch Error:", e);
      return res.status(500).json({ message: "Server error" });
    }

    // 1. ATTENDANCE (Same as before)
    try {
      const attendanceTodayRes = await db.query(`
        SELECT login_time, logout_time 
        FROM time_logs 
        WHERE employee_id = $1 AND login_time::date = CURRENT_DATE
        ORDER BY login_time DESC LIMIT 1
      `, [employeeId]);

      if (attendanceTodayRes.rows.length > 0) {
        const log = attendanceTodayRes.rows[0];
        response.attendanceToday.punchIn = new Date(log.login_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        response.attendanceToday.status = "Present";
      }

      const attendanceHistoryRes = await db.query(`
        SELECT login_time, logout_time, status 
        FROM time_logs 
        WHERE employee_id = $1 AND login_time::date = CURRENT_DATE
        ORDER BY login_time DESC 
      `, [employeeId]);

      response.attendanceHistory = attendanceHistoryRes.rows.map(r => {
        const loginDate = new Date(r.login_time);
        const logoutDate = r.logout_time ? new Date(r.logout_time) : null;

        const formatTime = (d) => d.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });

        const inTime = formatTime(loginDate);
        const outTime = logoutDate ? formatTime(logoutDate) : "Working";

        // Calculate Duration
        let durationStr = "";
        if (logoutDate) {
          const diffMs = logoutDate - loginDate;
          const hours = Math.floor(diffMs / (1000 * 60 * 60));
          const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

          if (hours > 0) durationStr = `${hours} hr ${mins} min`;
          else durationStr = `${mins} min`;
        } else {
          const diffMs = new Date() - loginDate;
          const hours = Math.floor(diffMs / (1000 * 60 * 60));
          const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
          if (hours > 0) durationStr = `${hours} hr ${mins} min`;
          else durationStr = `${mins} min`;
        }

        // Extract Reason
        let reason = "";
        let displayStatus = r.status || "Present";

        if (r.status && r.status.includes("|")) {
          const parts = r.status.split("|");
          // Status part is usually first, reason second
          // e.g. "On Time | Idle for 1 mins"
          if (parts.length > 1) {
            reason = parts[1].trim();
            // Clean up reason if needed (e.g. remove "Idle for" -> "Idle Time"?)
            // User requirement: "Idle for 1 mins" -> "Idle for 1 mins" is fine, or map it.
            // The AttendanceMonitor sends "Idle for X mins". 
            // User wants "Idle Time", "Morning Break".
            // I'll keep it as is, or maybe map simple keywords if I want to be fancy.
            // But the user said "e.g. Idle Time".
          }
        }

        return {
          label: loginDate.toLocaleDateString(),
          status: "Present", // Keep purely Present for coloring to match requirement or use logic. 
          // Actually, previous code hardcoded "Present". I'll stick to that to avoid breaking color logic.
          // Or if I want color based on "Late", I should check r.late_minutes?
          // Previous code: r.logout_time ? "Present" : "Working"
          // I will preserve that.

          displayStatus: r.logout_time ? "Present" : "Working", // Use this for UI Badge

          time: `${inTime} - ${outTime}`,
          duration: durationStr,
          reason: reason,
          inTime: inTime,
          outTime: outTime
        };
      });

      const absenteesRes = await db.query(`
        SELECT e.employee_name as name, COALESCE(ep.photo, ap.photo) as photo, 'Absent' as reason 
        FROM employees e
        LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
        LEFT JOIN admin_profiles ap ON LOWER(e.email) = LOWER(ap.email)
        WHERE e.company_name = $1 
        AND e.employee_id NOT IN (
          SELECT employee_id FROM time_logs 
          WHERE login_time::date = CURRENT_DATE 
          AND status NOT IN ('Leave', 'Absent')
        )
      `, [req.user.company_name || '']);
      response.absenteesList = absenteesRes.rows;
    } catch (e) {
      console.error("Attendance Query Error:", e);
    }

    // 2. TASKS (Assigned to this employee by email)
    // Using employee_email column in tasks table
    try {
      if (employeeEmail) {
        const recentTasksRes = await db.query(`
            SELECT title, created_at as date, status 
            FROM tasks 
            WHERE employee_email = $1 
            ORDER BY created_at DESC 
            LIMIT 5
          `, [employeeEmail]);
        response.recentTasks = recentTasksRes.rows;
      }
    } catch (e) {
      console.error("Tasks Query Error:", e);
    }

    // 3. PROJECTS (Employee Specific)
    // Join project_members OR check team_leader_email/id
    try {
      if (employeeEmail) {
        const projectStatsRes = await db.query(`
          SELECT 
            COUNT(DISTINCT p.id) as total,
            COUNT(DISTINCT CASE WHEN p.status = 'In Progress' THEN p.id END) as in_progress,
            COUNT(DISTINCT CASE WHEN p.status = 'Completed' THEN p.id END) as completed
          FROM projects p
          LEFT JOIN project_members pm ON p.id = pm.project_id
          WHERE pm.employee_email = $1 OR p.team_leader_email = $1
        `, [employeeEmail]);

        const projectStats = projectStatsRes.rows[0];
        response.projectSummary = {
          total: parseInt(projectStats.total || 0),
          inProgress: parseInt(projectStats.in_progress || 0),
          completed: parseInt(projectStats.completed || 0)
        };
      }
    } catch (e) {
      console.error("Projects Query Error:", e);
    }

    // 4. ANNOUNCEMENTS (Global)
    try {
      const announcementsRes = await db.query(`SELECT title, created_at as date FROM notifications WHERE type='announcement' ORDER BY created_at DESC LIMIT 3`);
      response.recentAnnouncements = announcementsRes.rows;
    } catch (e) {
      console.error("Announcements Query Error:", e);
    }

    // 5. MEETINGS (Employee Specific)
    try {
      if (employeeEmail) {
        const meetingsRes = await db.query(`
          SELECT m.title, m.meeting_time, m.created_by
          FROM meetings m
          JOIN meeting_participants mp ON m.id = mp.meeting_id
          WHERE mp.employee_email = $1 AND m.meeting_time >= NOW()
          ORDER BY m.meeting_time ASC 
          LIMIT 5
        `, [employeeEmail]);

        response.upcomingMeetings = meetingsRes.rows.map(m => ({
          title: m.title,
          date: m.meeting_time,
          time: new Date(m.meeting_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          created_by: m.created_by
        }));
      }
    } catch (e) {
      console.error("Meetings Query Error:", e);
    }

    // 6. RECENT MESSAGES (Notifications)
    try {
      if (employeeEmail) {
        const msgsRes = await db.query(`
            SELECT title, message, created_at, created_by_name, notification_type, project_id, chat_id, chat_type, redirect_url 
            FROM notification_targets 
            WHERE employee_email = $1 AND (notification_type IS NULL OR notification_type != 'meeting')
            ORDER BY created_at DESC 
            LIMIT 10
        `, [employeeEmail]);
        response.recentMessages = msgsRes.rows;
      }
    } catch (e) {
      console.error("Messages Query Error:", e);
    }

    // Debug Logs
    console.log("Employee Dashboard Stats Response:", JSON.stringify(response, null, 2));

    res.json(response);

  } catch (err) {
    console.error("Employee Dashboard Stats General Error:", err);
    res.status(500).json({ message: "Server error fetching dashboard stats" });
  }
};
