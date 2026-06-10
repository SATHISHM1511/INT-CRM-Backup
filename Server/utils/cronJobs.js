// utils/cronJobs.js
import cron from "node-cron";
import pool from "../config/pgPool.js";

/**
 * startNotificationCron(app)
 * - app is express app with io set: app.set("io", io)
 */
export function startNotificationCron(app) {
  const io = app.get("io");

  // Every minute: check meetings starting in ~2 minutes
  cron.schedule("*/1 * * * *", async () => {
    try {
      const q = `
        SELECT m.id AS meeting_id, m.title, m.meeting_time, mp.employee_email, mp.employee_id
        FROM meetings m
        JOIN meeting_participants mp ON mp.meeting_id = m.id
        WHERE m.meeting_time BETWEEN NOW() + INTERVAL '2 minutes' AND NOW() + INTERVAL '3 minutes'
      `;
      const { rows } = await pool.query(q);
      for (const r of rows) {
        const message = `Reminder: "${r.title}" starts at ${new Date(r.meeting_time).toLocaleString()}`;
        // insert notification
        const ins = await pool.query(
          `INSERT INTO notifications (type, title, message, created_by, created_at)
           VALUES ($1,$2,$3,$4,NOW()) RETURNING id`,
          ["meeting_reminder", r.title, message, "system"]
        );
        // insert target
        await pool.query(
          `INSERT INTO notification_targets (notification_id, employee_email, employee_name, employee_id)
           VALUES ($1,$2,$3,$4)`,
          [ins.rows[0].id, r.employee_email, null, r.employee_id || null]
        );

        // emit via socket
        if (io) {
          if (r.employee_id) io.to(`emp_id_${r.employee_id}`).emit("notification", { title: r.title, message, type: "meeting_reminder" });
          io.to(`emp_email_${r.employee_email}`).emit("notification", { title: r.title, message, type: "meeting_reminder" });
        }
      }
    } catch (err) {
      console.error("Meeting reminder cron error:", err);
    }
  });

  // Daily at 09:00: check task deadlines 3 days away
  cron.schedule("0 9 * * *", async () => {
    try {
      const q = `
        SELECT t.id, t.title, t.deadline, t.assigned_to_email, t.assigned_to_id
        FROM tasks t
        WHERE t.deadline = (CURRENT_DATE + INTERVAL '3 days')::date
      `;
      const { rows } = await pool.query(q);
      for (const r of rows) {
        const message = `Task "${r.title}" is due in 3 days (${r.deadline}).`;
        const ins = await pool.query(
          `INSERT INTO notifications (type, title, message, created_by, created_at)
           VALUES ($1,$2,$3,$4,NOW()) RETURNING id`,
          ["task_reminder", r.title, message, "system"]
        );
        await pool.query(
          `INSERT INTO notification_targets (notification_id, employee_email, employee_name, employee_id)
           VALUES ($1,$2,$3,$4)`,
          [ins.rows[0].id, r.assigned_to_email, null, r.assigned_to_id || null]
        );

        if (app && app.get("io")) {
          if (r.assigned_to_id) app.get("io").to(`emp_id_${r.assigned_to_id}`).emit("notification", { title: r.title, message, type: "task_reminder" });
          app.get("io").to(`emp_email_${r.assigned_to_email}`).emit("notification", { title: r.title, message, type: "task_reminder" });
        }
      }
    } catch (err) {
      console.error("Task reminder cron error:", err);
    }
  });

  console.log("✅ Notification Cron started");
}
