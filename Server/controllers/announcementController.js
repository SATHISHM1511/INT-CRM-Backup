import pool from "../config/pgPool.js";
import sendMail from "../utils/sendMail.js";
import { notifyUser } from "./moduleStatusController.js";


// =============================
// CREATE ANNOUNCEMENT
// =============================
export const createAnnouncement = async (req, res) => {
  try {
    // 1. Read Payload Explicitly
    const {
      title,
      message,
      status, // mapped to status/priority
      audience_type,
      audience_users
    } = req.body;

    const senderId = req.user.id;
    const senderName = req.user.name;
    const senderEmail = req.user.email;
    const company_name = req.user.company_name; // From Auth Token

    if (!title || !message) {
      return res.status(400).json({ error: "Title and message required" });
    }

    if (!company_name) {
      return res.status(400).json({ error: "Company context missing for user" });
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

        // Lookup Email for Delivery - STRICTLY WITHIN COMPANY
        if (user.role === 'admin') {
          const uRes = await pool.query(
            "SELECT email FROM admins WHERE id = $1 AND company_name = $2",
            [user.id, company_name]
          );
          if (uRes.rows.length) targetEmail = uRes.rows[0].email;
        } else {
          // Employee table uses employee_id (integer)
          const uRes = await pool.query(
            "SELECT email FROM employees WHERE employee_id = $1 AND company_name = $2",
            [user.id, company_name]
          );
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

          // Emit Socket Event (Targeted to User)
          if (io) {
            // Check Server/server.js: users join `emp_{email}`
            io.to(`emp_${targetEmail}`).emit("message:new", {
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

          // RED DOT
          await notifyUser({ userId: user.id, role: user.role || (user.employee_id ? 'employee' : 'admin'), module: 'announcements' });

        } else {

          // Skip if user not found in company (Prevent Leakage)
          console.warn(`[Security] Skipped announcement target user ${user.id} not found in company ${company_name}`);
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
      const usersRes = await pool.query(usersQuery, [company_name, senderEmail]);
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
            publishedBy: senderName,      // Extra UI field
            audienceType: 'public'        // Extra UI field
          });
        }

        // RED DOT
        await notifyUser({ userId: user.id, role: user.role, module: 'announcements' });
      }


      // 4. Optional: Still emit dashboard-update for real-time list refresh (if needed)
      if (io) {
        io.to(`company_${company_name}`).emit("dashboard-update", { type: "announcement_created" });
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

// =============================
// GET ANNOUNCEMENTS
// =============================
export const getAnnouncements = async (req, res) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ error: "User not authenticated" });

    const email = user.email;
    const role = user.role;
    // user.id from token is the ID (whether admin id or employee_id).
    const userId = user.id;

    // 4. Company Isolation Logic
    // We must join with Admins/Employees table to check company_name of the CREATOR.
    // Announcements created by someone in the user's company should be visible.

    // Check if company_name exists on user
    const company_name = user.company_name;
    console.log(`[getAnnouncements] User: ${user.email}, Role: ${role}, Company: ${company_name}`);

    if (!company_name) return res.json([]);

    // Subquery or Join filter
    // Note: n.created_by is an EMAIL.
    const companyFilter = `
      AND n.created_by IN (
         SELECT email FROM admins WHERE company_name = $1
         UNION
         SELECT email FROM employees WHERE company_name = $1
      )
    `;

    let query = "";
    let params = [];

    if (role === 'admin') {
      // ADMIN VIEW: 
      // All announcements created by THIS company's admins/employees.
      query = `
        SELECT 
          n.id, 
          n.title, 
          n.message, 
          n.priority, 
          n.created_by, -- Email for edit permission check
          n.created_by_name,
          n.audience_type,
          n.created_at,
          COALESCE(
            (
              SELECT json_agg(json_build_object('id', nt.employee_id, 'name', nt.employee_name))
              FROM notification_targets nt
              WHERE nt.notification_id = n.id
            ),
            '[]'::json
          ) as audience_users
        FROM notifications n
        WHERE n.type = 'announcement'
        ${companyFilter}
        ORDER BY n.created_at DESC
      `;
      params = [company_name];

    } else {
      // EMPLOYEE VIEW (STRICT):
      query = `
        SELECT DISTINCT
            n.id,
            n.title,
            n.message,
            n.created_by_name,
            n.created_at,
            n.audience_type,
            n.priority,
            n.audience_users
        FROM notifications n
        LEFT JOIN notification_targets nt
               ON nt.notification_id = n.id
        WHERE
            n.type = 'announcement'
            AND (
                n.audience_type = 'all'
                OR
                (
                    n.audience_type = 'private'
                    AND nt.employee_id = $2
                )
            )
            ${companyFilter}
        ORDER BY n.created_at DESC;
      `;
      params = [company_name, userId];
    }

    const { rows } = await pool.query(query, params);

    // Transform rows to match frontend expectation if needed
    // Frontend expects: title, message, priority(mapped to status), created_by_name
    // The query aliases handle most of this.

    res.json(rows);

  } catch (err) {
    console.error("Get Announcements Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

// =============================
// UPDATE ANNOUNCEMENT
// =============================
export const updateAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, message } = req.body;
    const userEmail = req.user.email; // Creator (Admin)

    if (!title || !message) {
      return res.status(400).json({ error: "Title and message are required" });
    }

    // 1. Verify Ownership & Update
    // Only update if created_by matches the logged-in admin's email
    // Also ensure type is announcement
    const updateQuery = `
      UPDATE notifications
      SET title = $1, message = $2, created_at = NOW()
      WHERE id = $3 AND type = 'announcement' AND created_by = $4
      RETURNING *;
    `;

    const result = await pool.query(updateQuery, [title, message, id, userEmail]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Announcement not found or you don't have permission to edit it." });
    }

    // 2. Update all targets (reflect change for recipients)
    await pool.query(
      `UPDATE notification_targets SET title = $1, message = $2 WHERE notification_id = $3`,
      [title, message, id]
    );

    const updated = result.rows[0];

    // 3. Emit Update Event
    const io = req.app.get("io");
    if (io) {
      io.emit("dashboard-update", { type: "announcement_created" }); // Triggers refetch on clients
    }

    res.json({ message: "Announcement updated successfully", announcement: updated });

  } catch (err) {
    console.error("Update Announcement Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

// =============================
// NOTIFY SUPER ADMIN
// =============================
export const notifySuperAdmin = async (req, res) => {
  try {
    const { title, message, company_name, status, priority, audience, scheduled_at } = req.body;

    // Auto-fill from logged-in user (req.user is set by authMiddleware)
    const name = req.user.name || "Admin";
    const adminId = req.user.id; // Assuming authMiddleware populates this

    // Validation
    if (!title || !message || !company_name) {
      return res.status(400).json({ error: "Title, message, and company name are required" });
    }

    const query = `
            INSERT INTO super_admin_announcements 
            (announcement_title, message, name, company_name, audience, status, priority, created_by_admin_id, created_at, scheduled_at, views)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9, 0)
            RETURNING *;
        `;

    const values = [
      title,
      message,
      name,
      company_name,
      audience || 'ALL',
      status || 'Active',
      priority || 'Info',
      adminId,
      (status?.toLowerCase() === 'scheduled' && scheduled_at) ? scheduled_at : null
    ];

    const result = await pool.query(query, values);
    const newAnnouncement = result.rows[0];

    // Real-time sync
    const io = req.app.get("io");
    if (io) {
      io.emit("super-admin-announcement-created", newAnnouncement);
    }

    res.status(201).json(newAnnouncement);

  } catch (err) {
    console.error("Notify Super Admin Error:", err);
    // Ensure error is returned as JSON to avoid 500 html pages if possible, though status is 500
    res.status(500).json({ error: "Server error: " + err.message });
  }
};
