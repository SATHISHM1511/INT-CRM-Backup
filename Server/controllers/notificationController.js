// controllers/notificationController.js
import pool from "../config/pgPool.js";
import { createNotification } from "../utils/notificationHelper.js";

/**
 * GET /api/notifications?email=...
 */
export const getNotifications = async (req, res) => {
  try {
    // 1. Get User Info
    const user = req.user;
    if (!user) return res.status(401).json({ error: "User not authenticated" });

    const email = user.email;
    const role = user.role;
    const userId = user.id || user.employee_id; // Handle possible key diffs

    if (!email) return res.status(400).json({ error: "Email required" });

    let query = "";
    let params = [];

    // 2. Build Query - STRICT COMPANY ISOLATION
    const company_name = user.company_name;

    if (!company_name) {
      return res.json({ notifications: [] }); // Safety
    }

    const companyFilter = `
      AND n.created_by IN (
          SELECT email FROM admins WHERE company_name = $2
          UNION 
          SELECT email FROM employees WHERE company_name = $2
      )
    `;

    if (role === 'admin') {
      // ADMIN LOGIC:
      query = `
        SELECT
            n.id AS notification_id,
            NULL::integer AS target_id,
            'announcement' AS type,
            n.title,
            n.message AS description,
            n.message,
            false AS is_read,
            n.created_at AS timestamp,
            n.created_at,
            n.project_id,
            n.created_by_name AS sender,
            n.created_by_name,
            n.redirect_url,
            n.priority,
            n.audience_type,
            NULL::json as audience_users,
            CASE
                WHEN n.audience_type = 'private'
                THEN COALESCE(t.user_count, 0)
                ELSE NULL
            END AS target_count,
            NULL AS target_email,
            n.created_by AS sender_email
        FROM notifications n
        LEFT JOIN (
            SELECT
                notification_id,
                COUNT(*) AS user_count
            FROM notification_targets
            WHERE notification_type = 'announcement'
            GROUP BY notification_id
        ) t ON t.notification_id = n.id
        WHERE n.type = 'announcement'
        ${companyFilter}

        UNION ALL

        -- 2. TARGETED MESSAGES (For Me OR Company Monitoring)
        SELECT
            nt.notification_id AS notification_id,
            nt.id AS target_id,
            COALESCE(nt.notification_type, n.type) AS type,
            nt.title,
            nt.message AS description,
            nt.message,
            nt.is_read,
            nt.created_at AS timestamp,
            nt.created_at,
            n.project_id,
            COALESCE(nt.sender_name, nt.created_by_name) AS sender,
            nt.sender_name AS created_by_name,
            nt.redirect_url,
            'general' AS priority,
            'private' AS audience_type,
            NULL::json as audience_users,
            0 AS target_count,
            nt.employee_email AS target_email,
            n.created_by AS sender_email
        FROM notification_targets nt
        JOIN notifications n ON nt.notification_id = n.id
        WHERE nt.notification_type != 'announcement'
        AND (
            (nt.employee_id = $1 OR nt.employee_email = $3)
            OR
            (
                nt.notification_type != 'message'
                AND nt.employee_email IN (SELECT email FROM employees WHERE company_name = $2)
            )
        )

        UNION ALL

        -- 3. MY CREATED MEETINGS (Where no target exists for me, but I created it)
        SELECT
            n.id AS notification_id,
            NULL::integer AS target_id,
            n.type,
            n.title,
            n.message AS description,
            n.message,
            true AS is_read, -- Created by me, so read
            n.created_at AS timestamp,
            n.created_at,
            n.project_id,
            n.created_by_name AS sender,
            n.created_by_name,
            n.redirect_url,
            'general' AS priority,
            'private' AS audience_type,
            NULL::json as audience_users,
            0 AS target_count,
            NULL AS target_email,
            n.created_by AS sender_email
        FROM notifications n
        WHERE n.type = 'meeting' 
        AND n.created_by = $3
        ${companyFilter} -- Strict company check just in case

        ORDER BY timestamp DESC
        LIMIT 100
      `;
      params = [userId, company_name, email];

    } else {
      // EMPLOYEE LOGIC:
      // Updated to rely on notification_targets for Announcements (Public/Private), Tasks, etc.
      query = `
        SELECT
            nt.id AS id, -- Use target ID for marking read
            nt.notification_id,
            COALESCE(nt.notification_type, n.type) AS type,
            nt.title,
            nt.message AS description,
            nt.message,
            nt.is_read,
            nt.created_at AS timestamp,
            nt.created_at,
            nt.project_id,
            COALESCE(nt.sender_name, nt.created_by_name) AS sender,
            nt.sender_name AS created_by_name,
            nt.redirect_url,
            'general' AS priority,
            CASE 
                WHEN n.audience_type = 'all' THEN 'public'
                ELSE 'private'
            END AS audience_type,
            CASE 
                WHEN n.audience_type = 'all' THEN 'public'
                ELSE 'private'
            END AS visibility,
            nt.employee_email AS target_email,
            n.created_by AS sender_email,
            n.created_by_name as publishedBy
        FROM notification_targets nt
        JOIN notifications n ON nt.notification_id = n.id
        WHERE nt.employee_id = $1

        UNION ALL

        -- MY CREATED MEETINGS
        SELECT
            n.id AS id, -- Start with N ID (Virtual Target)
            n.id AS notification_id,
            n.type,
            n.title,
            n.message AS description,
            n.message,
            true AS is_read,
            n.created_at AS timestamp,
            n.created_at,
            n.project_id,
            n.created_by_name AS sender,
            n.created_by_name,
            n.redirect_url,
            'general' AS priority,
            'private' AS audience_type,
            'private' as visibility,
            NULL AS target_email,
            n.created_by AS sender_email,
            n.created_by_name as publishedBy
        FROM notifications n
        WHERE n.type = 'meeting'
        AND n.created_by = $3
        ${companyFilter}

        ORDER BY timestamp DESC
        LIMIT 100
      `;
      params = [userId, company_name, email];
    }

    const { rows } = await pool.query(query, params);
    res.json({ notifications: rows });

  } catch (err) {
    console.error("Get Notifications Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};



//Project notification creation

/**
 * POST /api/notifications
 * Create a new announcement and save to notifications table
 */
export const createAnnouncement = async (req, res) => {
  try {
    // 1. Read Payload Explicitly
    const {
      title,
      message,
      status,
      audience_type,
      audience_users
    } = req.body;

    const senderId = req.user.id;
    const senderName = req.user.name;
    const senderEmail = req.user.email;

    if (!title || !message) {
      return res.status(400).json({ error: "Title and message required" });
    }

    // 2. Validate input
    if (audience_type === 'private') {
      if (!Array.isArray(audience_users) || audience_users.length === 0) {
        return res.status(400).json({
          error: "Private announcement requires selected users"
        });
      }
    }

    const io = req.app.get("io");

    // 3. Insert BASE record into notifications
    const notifQ = await pool.query(
      `INSERT INTO notifications(
         type, title, message, priority, audience_type, 
         created_by, created_by_name, created_at, redirect_url
       )
       VALUES($1, $2, $3, $4, $5, $6, $7, NOW(), $8)
       RETURNING id, created_at`,
      [
        'announcement',
        title,
        message,
        status || 'general',
        audience_type || 'all',
        senderEmail,
        senderName,
        "/employee/announcements"
      ]
    );

    const notificationId = notifQ.rows[0].id;
    const createdAt = notifQ.rows[0].created_at;

    // 4. PRIVATE ONLY → Insert into notification_targets
    if (audience_type === 'private') {
      // Loop audience_users
      for (const user of audience_users) {
        // user: { id, name, role }
        let targetEmail = "";

        // Lookup Email for Delivery
        if (user.role === 'admin') {
          const uRes = await pool.query("SELECT email FROM admins WHERE id = $1", [user.id]);
          if (uRes.rows.length) targetEmail = uRes.rows[0].email;
        } else {
          const uRes = await pool.query("SELECT email FROM employees WHERE employee_id = $1", [user.id]);
          if (uRes.rows.length) targetEmail = uRes.rows[0].email;
        }

        if (targetEmail) {
          const redirect = user.role === 'admin' ? '/admin/announcements' : '/employee/announcements';

          await pool.query(
            `INSERT INTO notification_targets (
                  notification_id, 
                  sender_id, sender_name, 
                  employee_id, employee_name, employee_email,
                  is_read, notification_type, title, message, created_by_name, redirect_url
                )
                VALUES (
                  $1, $2, $3, $4, $5, $6, false, $7, $8, $9, $10, $11
                )`,
            [
              notificationId,
              senderId, senderName,
              user.id, user.name || 'User', targetEmail,
              'announcement', title, message, senderName, redirect
            ]
          );

          // Emit Socket Event
          if (io) {
            io.to(`emp_email_${targetEmail}`).emit("message:new", {
              id: notificationId,
              title,
              message,
              type: 'announcement',
              priority: status || 'general',
              redirect_url: redirect,
              created_at: createdAt,
              is_read: false
            });
          }
        }
      }
    } else {
      // Public (Company-Wide) Announcement
      // 1. Fetch ALL Company Users (Admins + Employees) excluding Sender
      const usersQuery = `
          SELECT id, email, name, 'admin' as role FROM admins WHERE company_name = $1 AND email != $2
          UNION ALL
          SELECT employee_id as id, email, employee_name as name, 'employee' as role FROM employees WHERE company_name = $1 AND email != $2
      `;
      const usersRes = await pool.query(usersQuery, [req.user.company_name, senderEmail]); // Use req.user.company_name
      const allUsers = usersRes.rows;

      // 2. Loop and Create Targets
      for (const user of allUsers) {
        const redirect = user.role === 'admin' ? '/admin/announcements' : '/employee/announcements';

        await pool.query(
          `INSERT INTO notification_targets (
                  notification_id, 
                  sender_id, sender_name, 
                  employee_id, employee_name, employee_email,
                  is_read, notification_type, title, message, created_by_name, redirect_url
              )
              VALUES (
                  $1, $2, $3, $4, $5, $6, false, $7, $8, $9, $10, $11
              )`,
          [
            notificationId,
            senderId, senderName,
            user.id, user.name || 'User', user.email,
            'announcement', title, message, senderName, redirect
          ]
        );

        // 3. Emit Socket Event to User
        if (io) {
          // Join room standard: emp_{email}
          io.to(`emp_${user.email}`).emit("message:new", {
            id: notificationId,
            title,
            message,
            type: 'announcement',
            priority: status || 'general',
            redirect_url: redirect,
            created_at: createdAt,
            is_read: false,
            publishedBy: senderName,
            audienceType: 'public'
          });
        }
      }

      if (io) {
        io.emit("dashboard-update", { type: "announcement_created" });
      }
    }

    res.json({
      message: "Announcement created successfully",
      notification: { id: notificationId, title, audience_type }
    });

  } catch (err) {
    console.error("Create Announcement Error:", err);
    res.status(500).json({ error: "Server error: " + err.message });
  }
};

export const markAsRead = async (req, res) => {
  try {
    const id = req.params.id;
    await pool.query(`UPDATE notification_targets SET is_read = TRUE WHERE id = $1`, [id]);
    res.json({ message: "Marked as read" });
  } catch (err) {
    console.error("Mark read error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * DELETE /api/notifications/:type/:id
 * Deletes a specific message/notification.
 * :type = 'notif' | 'eod'
 * :id   = numeric ID (nt.id for employee normal msgs, n.id for meetings/announcements)
 * Query param: ?targetId=<nt.id>  (admin uses this for targeted employee messages)
 * Company Isolation: STRICTLY enforced.
 */
export const deleteNotification = async (req, res) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { type, id } = req.params;
    // Frontend passes ?targetId=<nt.id> for admin targeted employee messages
    const targetId = req.query.targetId;
    const company_name = user.company_name;
    const userEmail = user.email;
    const userId = user.id || user.employee_id;
    const role = user.role;

    if (!company_name) {
      return res.status(400).json({ error: "Company context missing" });
    }

    // ── EOD DELETE ───────────────────────────────────────────────────────────
    if (type === 'eod') {
      const result = await pool.query(
        `DELETE FROM eod_reports WHERE id = $1 AND company_name = $2`,
        [id, company_name]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({ error: "EOD record not found or access denied" });
      }
      return res.json({ message: "EOD report deleted" });
    }

    // ── NOTIFICATION DELETE ──────────────────────────────────────────────────
    if (type === 'notif') {

      // ─── EMPLOYEE PATH ────────────────────────────────────────────────────
      // Employee GET returns:
      //   - notification_targets rows:  id = nt.id,  notification_id = nt.notification_id
      //   - self-created meetings:      id = n.id,   notification_id = n.id  (no nt row)
      if (role === 'employee') {

        // Step 1: Delete by nt.id scoped to this employee (covers all normal messages)
        const ntResult = await pool.query(
          `DELETE FROM notification_targets
           WHERE id = $1 AND employee_id = $2`,
          [id, userId]
        );
        if (ntResult.rowCount > 0) {
          return res.json({ message: "Notification deleted" });
        }

        // Step 2: Fallback for self-created meetings (id = n.id, no nt row exists)
        const meetingResult = await pool.query(
          `DELETE FROM notifications
           WHERE id = $1
             AND created_by = $2
             AND created_by IN (
               SELECT email FROM employees WHERE company_name = $3
             )`,
          [id, userEmail, company_name]
        );
        if (meetingResult.rowCount > 0) {
          return res.json({ message: "Notification deleted" });
        }

        console.warn(`[Delete Employee] id=${id} not found`);
        return res.status(404).json({ error: "Notification not found or access denied" });
      }

      // ─── ADMIN PATH ────────────────────────────────────────────────────────
      // Admin GET returns:
      //   - Announcements:          notification_id=n.id, target_id=NULL
      //   - Targeted msgs (emp):    notification_id=nt.notification_id, target_id=nt.id
      //   - My created meetings:    notification_id=n.id, target_id=NULL
      // Frontend sends: DELETE /api/notifications/notif/:deleteId?targetId=:targetId

      // Step 1: targetId provided → exact nt row delete (for targeted employee messages)
      // Company isolation via notifications.created_by — no employee_id check needed
      if (targetId) {
        const ntResult = await pool.query(
          `DELETE FROM notification_targets nt
           USING notifications n
           WHERE nt.notification_id = n.id
             AND nt.id = $1
             AND n.created_by IN (
               SELECT email FROM admins    WHERE company_name = $2
               UNION
               SELECT email FROM employees WHERE company_name = $2
             )`,
          [targetId, company_name]
        );
        if (ntResult.rowCount > 0) {
          return res.json({ message: "Notification deleted" });
        }
      }

      // Step 2: Admin is the direct target in notification_targets (msg sent to admin)
      const adminTargetResult = await pool.query(
        `DELETE FROM notification_targets
         WHERE notification_id = $1
           AND (employee_id = $2 OR employee_email = $3)`,
        [id, userId, userEmail]
      );
      if (adminTargetResult.rowCount > 0) {
        return res.json({ message: "Notification deleted" });
      }

      // Step 3: Delete from notifications (admin's own created announcement or meeting)
      const notifResult = await pool.query(
        `DELETE FROM notifications
         WHERE id = $1
           AND created_by = $2
           AND created_by IN (
             SELECT email FROM admins WHERE company_name = $3
           )`,
        [id, userEmail, company_name]
      );
      if (notifResult.rowCount > 0) {
        return res.json({ message: "Notification deleted" });
      }

      console.warn(`[Delete Admin] id=${id} targetId=${targetId} not found`);
      return res.status(404).json({ error: "Notification not found or access denied" });
    }

    return res.status(400).json({ error: "Invalid type. Use 'notif' or 'eod'." });

  } catch (err) {
    console.error("Delete Notification Error:", err);
    res.status(500).json({ error: "Server error: " + err.message });
  }
};
