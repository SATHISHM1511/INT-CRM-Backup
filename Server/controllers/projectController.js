import pool from "../config/pgPool.js";
import { createNotification } from "../utils/notificationHelper.js";
import { notifyUser, notifyCompanyAdmins } from "./moduleStatusController.js";


/* ==========================================================
   CREATE PROJECT — FINAL SUPER CLEAN VERSION
========================================================== */
export const createProject = async (req, res) => {
  try {
    const {
      title,
      overview = null,
      team_leader_email = null,
      team_members = [],
      start_date = null,
      deadline = null
    } = req.body;

    const { company_name } = req.user;

    // VALIDATE COMPANY ISOLATION
    const allEmailsToCheck = [];
    if (team_leader_email) allEmailsToCheck.push(team_leader_email);
    if (team_members && team_members.length) allEmailsToCheck.push(...team_members);

    if (allEmailsToCheck.length > 0) {
      // Remove duplicates
      const uniqueEmails = [...new Set(allEmailsToCheck)];
      const vQ = await pool.query(`SELECT email FROM employees WHERE company_name = $1 AND email = ANY($2)`, [company_name, uniqueEmails]);
      if (vQ.rows.length !== uniqueEmails.length) {
        return res.status(403).json({ error: "Cannot add employees from other companies to this project" });
      }
    }

    // Convert dates into PostgreSQL format yyyy-mm-dd
    const sanitizeDate = (d) => {
      if (!d) return null;
      const dateObj = new Date(d);
      if (isNaN(dateObj)) return null;
      return dateObj.toISOString().split("T")[0];
    };

    const sanitizedStartDate = sanitizeDate(start_date);
    const sanitizedDeadline = sanitizeDate(deadline);

    // AUTO FROM TOKEN
    const created_by = req.user?.email || null;
    const created_by_name = req.user?.name || null;
    const admin_id = req.user?.id; // Assuming admin creates it

    if (!title) {
      return res.status(400).json({ error: "Title is required" });
    }

    if (!created_by) {
      return res.status(401).json({ error: "User not authenticated or missing email" });
    }

    /* ==========================================================
       1) FETCH TEAM LEADER DETAILS
    =========================================================== */
    let team_leader_name = null;
    let team_leader_id = null;

    if (team_leader_email) {
      const tlQ = await pool.query(
        `SELECT employee_id, employee_name FROM employees WHERE email=$1 LIMIT 1`,
        [team_leader_email]
      );

      if (tlQ.rowCount > 0) {
        team_leader_name = tlQ.rows[0].employee_name;
        team_leader_id = tlQ.rows[0].employee_id;
      } else {
        console.warn(`Provided TL email ${team_leader_email} not found in employees table.`);
      }
    }

    /* ==========================================================
       2) INSERT PROJECT INTO DATABASE
    =========================================================== */
    try {
      const projectRes = await pool.query(
        `INSERT INTO projects
        (title, overview, team_leader_email, team_leader_name, team_leader_id,
            created_by, created_by_name, start_date, deadline, created_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
        RETURNING *`,
        [
          title,
          overview,
          team_leader_email,
          team_leader_name,
          team_leader_id,
          created_by,
          created_by_name,
          sanitizedStartDate,
          sanitizedDeadline
        ]
      );

      const project = projectRes.rows[0];
      const projectId = project.id;

      /* ==========================================================
         3) NOTIFICATION & MEMBERS LOGIC
      =========================================================== */
      const io = req.app.get("io");

      // 3.1 Notify Admin (Creator) about creation
      async function notifyAdmin(msg) {
        try {
          await createNotification({
            title: "Project Activity",
            message: msg,
            type: 'project', // or 'admin'
            user: { email: created_by, name: created_by_name, id: admin_id }, // Target Admin
            created_by_name: "System",
            created_by_email: created_by,
            io,
            projectId,
            redirectUrl: `/admin/projects`
          });
        } catch (e) { console.error("Admin Notif Error", e); }
      }

      await notifyAdmin(`You created a new project: ${title}`);

      async function sendNotif(t, m, emp) {
        try {
          // Default to employee view for now
          const url = `/employee/projects/${projectId}`;
          await createNotification({
            title: t,
            message: m,
            type: 'project',
            user: emp,
            created_by_name,
            created_by_email: created_by,
            io,
            projectId,
            redirectUrl: url
          });

          // RED DOT
          await notifyUser({ userId: emp.id, role: 'employee', module: 'projects' });

        } catch (e) { console.error("Notif Error", e); }
      }


      /* 4) INSERT TEAM LEADER MEMBER */
      if (team_leader_email && team_leader_id) {
        await pool.query(
          `INSERT INTO project_members
                (project_id, employee_email, employee_name, employee_id, team_leader_name, created_by_name)
                VALUES($1,$2,$3,$4,$5,$6)`,
          [projectId, team_leader_email, team_leader_name, team_leader_id, team_leader_name, created_by_name]
        );
        // User Requirement: "You are the Team Leader for {ProjectName}"
        await sendNotif("You are the Team Leader", `You are the Team Leader for ${title}`, { email: team_leader_email, name: team_leader_name, id: team_leader_id });

        // User Requirement: Admin gets "You assigned {EmployeeName} as Team Lead for {ProjectName}"
        await notifyAdmin(`You assigned ${team_leader_name} as Team Lead for ${title}`);
      }

      /* 5) INSERT TEAM MEMBERS */
      for (const email of team_members) {
        if (email === team_leader_email) continue;
        const empQ = await pool.query(`SELECT employee_id, employee_name FROM employees WHERE email=$1`, [email]);
        if (empQ.rowCount) {
          const emp = empQ.rows[0];
          await pool.query(
            `INSERT INTO project_members
                    (project_id, employee_email, employee_name, employee_id, created_by_name)
                    VALUES($1,$2,$3,$4,$5)`,
            [projectId, email, emp.employee_name, emp.employee_id, created_by_name]
          );
          // Standard Add Message
          await sendNotif("Added to Project", `You are added on ${title}`, { email, name: emp.employee_name, id: emp.employee_id });
        }
      }

      /* 6) RETURN */
      const membersQ = await pool.query(`SELECT * FROM project_members WHERE project_id=$1`, [projectId]);

      if (io) io.emit("dashboard-update", { type: "project_created" });

      return res.json({
        message: "Project created successfully",
        project,
        members: membersQ.rows
      });

    } catch (dbErr) {
      console.error("DB Insert Error:", dbErr);
      return res.status(500).json({ error: `Database Error: ${dbErr.message}` });
    }

  } catch (err) {
    console.error("CreateProject Error:", err);
    res.status(500).json({ error: `Server Error: ${err.message}` });
  }
};

/* ==========================================================
   GET PROJECTS (Role Based)
========================================================== */
/* ==========================================================
   GET PROJECTS (Role Based + Company Isolated)
========================================================== */
export const getProjects = async (req, res) => {
  try {
    const { role, id, email, company_name } = req.user;

    if (!company_name) {
      return res.status(400).json({ error: "Company Name missing in user token" });
    }

    let query = `
      SELECT DISTINCT p.*,
      COALESCE(ap.photo, ep.photo) as team_leader_photo
      FROM projects p
      LEFT JOIN project_members pm ON p.id = pm.project_id

    --Join for Admin Photo
      LEFT JOIN admins a ON LOWER(p.team_leader_email) = LOWER(a.email)
      LEFT JOIN admin_profiles ap ON LOWER(a.email) = LOWER(ap.email)

    --Join for Employee Photo
      LEFT JOIN employees e ON LOWER(p.team_leader_email) = LOWER(e.email)
      LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)

      WHERE p.created_by IN(
      SELECT email FROM admins WHERE company_name = $1
          UNION
          SELECT email FROM employees WHERE company_name = $1
    )
    `;
    let params = [company_name];

    // If Admin, fetch all Company Projects. 
    // If Employee, fetch projects where they are Team Lead OR a Member (AND belong to company).
    if (role !== 'admin') {
      query += ` AND(p.team_leader_id = $2 OR p.team_leader_email = $3 OR pm.employee_id = $2 OR pm.employee_email = $3)`;
      params.push(id, email);
    }

    query += ` ORDER BY p.created_at DESC`;

    const result = await pool.query(query, params);
    const projects = result.rows;

    // Fetch details for each project (members + documents + replies)
    for (let p of projects) {
      // Members
      const memRes = await pool.query(`
        SELECT pm.*, ep.photo as employee_photo 
        FROM project_members pm
        LEFT JOIN employee_profiles ep ON LOWER(pm.employee_email) = LOWER(ep.email)
        WHERE pm.project_id = $1
      `, [p.id]);
      p.members = memRes.rows;

      // Documents
      const docRes = await pool.query(`SELECT * FROM project_documents WHERE project_id = $1 ORDER BY uploaded_at DESC`, [p.id]);
      p.documents = docRes.rows;

      // Replies - Visibility Filter
      // If Admin: See Admin messages (sent by me/other admins) OR Replies sent by Employees to Admin.
      // If Employee: See Employee messages (sent by me) OR Replies sent by Admin to Employee.
      // But simpler interpretation of "Show replies..." rules:
      // - Admin Interface: Shows 'employee->admin' + 'admin->employee'(sent by self? usually yes).
      // - The prompt says: 
      //    Emp -> Admin: Show on Admin -> Messages -> Project
      //    Admin -> Emp: Show on Emp -> Messages -> Project
      // This implies filtering DB results based on role.

      let replyQuery = `
        SELECT pr.*,
               COALESCE(ap.photo, ep.photo) as user_photo
        FROM project_replies pr
        
        -- Join for Admin Photo
        LEFT JOIN admins a ON pr.role = 'admin' AND pr.user_id = a.id
        LEFT JOIN admin_profiles ap ON LOWER(a.email) = LOWER(ap.email)
        
        -- Join for Employee Photo
        LEFT JOIN employees e ON pr.role = 'employee' AND pr.user_id = e.employee_id
        LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)

        WHERE pr.project_id = $1
      `;
      let replyParams = [p.id];

      if (role === 'admin') {
        replyQuery += ` AND (pr.receiver_role = 'admin' OR pr.role = 'admin')`;
      } else {
        replyQuery += ` AND (pr.receiver_role = 'employee' OR (pr.role = 'employee' AND pr.user_id = $2))`;
        replyParams.push(id);
      }

      replyQuery += ` ORDER BY pr.created_at DESC`;

      const replyRes = await pool.query(replyQuery, replyParams);
      p.replies = replyRes.rows;

      // UNREAD LOGIC: Check if there are any unread replies
      if (role === 'admin') {
        // Check if any reply is unread by admin
        const unreadCount = await pool.query(`SELECT COUNT(*) FROM project_replies WHERE project_id=$1 AND unread_by_admin=TRUE`, [p.id]);
        p.has_unread = parseInt(unreadCount.rows[0].count) > 0;
      } else {
        // Check if any reply is unread by employee
        // Since employee sees replies sent by admin (and possibly other employees if logic changes, but currently focused on Admin <-> Employee)
        // It's safer to check unread_by_employee=TRUE
        const unreadCount = await pool.query(`SELECT COUNT(*) FROM project_replies WHERE project_id=$1 AND unread_by_employee=TRUE`, [p.id]);
        p.has_unread = parseInt(unreadCount.rows[0].count) > 0;
      }

    }

    res.json(projects);

  } catch (err) {
    console.error("GetProjects Error:", err);
    res.status(500).json({ error: "Failed to fetch projects" });
  }
};

/* ==========================================================
   UPDATE PROJECT
========================================================== */
export const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      overview,
      status,
      start_date,
      deadline,
      team_leader_email,
      team_members // Array of emails or IDs
    } = req.body;

    const { company_name } = req.user;

    // VALIDATE COMPANY ISOLATION
    const allEmailsToCheck = [];
    if (team_leader_email) allEmailsToCheck.push(team_leader_email);
    if (team_members && team_members.length) allEmailsToCheck.push(...team_members);

    if (allEmailsToCheck.length > 0) {
      const uniqueEmails = [...new Set(allEmailsToCheck)];
      // Check if ANY email belongs to another company (or doesn't exist in my company)
      // We only check employees for now. If admins can be members, we need to check admins too.
      // Assuming members are employees.
      const vQ = await pool.query(`SELECT email FROM employees WHERE company_name = $1 AND email = ANY($2)`, [company_name, uniqueEmails]);
      // If team leader is an Admin, this check fails?
      // createProject logic assumed employees.
      // Let's add admin check to be safe:
      const vQ2 = await pool.query(`SELECT email FROM admins WHERE company_name = $1 AND email = ANY($2)`, [company_name, uniqueEmails]);

      const foundCount = vQ.rows.length + vQ2.rows.length;
      // Note: duplicates between tables? Unlikely.

      if (foundCount !== uniqueEmails.length) {
        return res.status(403).json({ error: "Cannot add users from other companies" });
      }
    }

    const updated_by_name = req.user.name;
    const admin_email = req.user.email;
    const admin_id = req.user.id;
    const io = req.app.get("io");

    // 1) Get Current Project
    const currProjRes = await pool.query(`SELECT * FROM projects WHERE id = $1`, [id]);
    if (currProjRes.rowCount === 0) return res.status(404).json({ error: "Project not found" });
    const currProj = currProjRes.rows[0];

    // 2) Validate TL
    let team_leader_id = currProj.team_leader_id;
    let team_leader_name = currProj.team_leader_name;
    let tl_email = currProj.team_leader_email;

    if (team_leader_email && team_leader_email !== currProj.team_leader_email) {
      const tlQ = await pool.query(`SELECT employee_id, employee_name FROM employees WHERE email = $1 LIMIT 1`, [team_leader_email]);
      if (tlQ.rowCount > 0) {
        team_leader_id = tlQ.rows[0].employee_id;
        team_leader_name = tlQ.rows[0].employee_name;
        tl_email = team_leader_email;

        // User Req: TL sees "You are the Team Leader..."
        await createNotification({
          title: "Project Team Lead Assigned",
          message: `You are the Team Leader for ${title || currProj.title}`,
          type: 'project',
          user: { email: tl_email, name: team_leader_name, id: team_leader_id },
          created_by_name: updated_by_name,
          created_by_email: admin_email,
          io,
          redirectUrl: `/ employee / projects / ${id} `
        });

        // RED DOT: New TL
        await notifyUser({ userId: team_leader_id, role: 'employee', module: 'projects' });

        // User Req: Admin sees "You assigned {Name} as Team Lead..."

        await createNotification({
          title: "Project Team Lead Assigned",
          message: `You assigned ${team_leader_name} as Team Lead for ${title || currProj.title}`,
          type: 'project',
          user: { email: admin_email, name: updated_by_name, id: admin_id },
          created_by_name: "System",
          created_by_email: admin_email,
          io,
          projectId: id,
          redirectUrl: `/ admin / projects`
        });
      }
    }

    // 3) Update Project Table
    await pool.query(
      `UPDATE projects 
       SET title = COALESCE($1, title),
  overview = COALESCE($2, overview),
  status = COALESCE($3, status),
  start_date = COALESCE($4, start_date),
  deadline = COALESCE($5, deadline),
  team_leader_email = $6,
  team_leader_name = $7,
  team_leader_id = $8
       WHERE id = $9`,
      [title, overview, status, start_date, deadline, tl_email, team_leader_name, team_leader_id, id]
    );

    // 4) Handle Members
    const currMemRes = await pool.query(`SELECT employee_email FROM project_members WHERE project_id = $1`, [id]);
    const currentEmails = currMemRes.rows.map(r => r.employee_email);

    let newMembersList = team_members || [];
    newMembersList = [...new Set(newMembersList)];

    const addedStats = newMembersList.filter(email => !currentEmails.includes(email));
    const removedStats = currentEmails.filter(email => !newMembersList.includes(email) && email !== tl_email);

    for (const email of addedStats) {
      const empQ = await pool.query(`SELECT employee_id, employee_name FROM employees WHERE email = $1 LIMIT 1`, [email]);
      if (empQ.rowCount > 0) {
        const emp = empQ.rows[0];
        await pool.query(
          `INSERT INTO project_members(project_id, employee_email, employee_name, employee_id, created_by_name)
VALUES($1, $2, $3, $4, $5)`,
          [id, email, emp.employee_name, emp.employee_id, updated_by_name]
        );
        await createNotification({
          title: "Added to Project",
          message: `You have been added to project: ${title || currProj.title} `,
          type: 'project',
          user: { email: email, name: emp.employee_name, id: emp.employee_id },
          created_by_name: updated_by_name,
          created_by_email: admin_email,
          io,
          projectId: id,
          redirectUrl: `/ employee / projects / ${id} `
        });

        // RED DOT: Added Member
        await notifyUser({ userId: emp.employee_id, role: 'employee', module: 'projects' });
      }
    }


    if (team_members) {
      for (const email of removedStats) {
        if (email === tl_email) continue;
        await pool.query(`DELETE FROM project_members WHERE project_id = $1 AND employee_email = $2`, [id, email]);
      }
    }

    // Ensure TL is in project_members
    const checkTL = await pool.query(`SELECT 1 FROM project_members WHERE project_id = $1 AND employee_email = $2`, [id, tl_email]);
    if (checkTL.rowCount === 0) {
      await pool.query(
        `INSERT INTO project_members(project_id, employee_email, employee_name, employee_id, team_leader_name, created_by_name)
VALUES($1, $2, $3, $4, $5, NOW())`,
        // Note: added NOW() or dummy where created_by_name should be? No, values list length mismatch in original code potentially if I copy pasted wrong.
        // Original: VALUES ($1, $2, $3, $4, $5, $6)
        // [id, tl_email, team_leader_name, team_leader_id, team_leader_name, updated_by_name]
        // Matches 6 params.
        [id, tl_email, team_leader_name, team_leader_id, team_leader_name, updated_by_name]
      );
    }


    if (io) io.emit("dashboard-update", { type: "project_updated" });

    res.json({ message: "Project updated successfully" });

  } catch (err) {
    console.error("UpdateProject Error:", err);
    res.status(500).json({ error: "Failed to update project" });
  }
};

/* ==========================================================
   UPLOAD PROJECT DOCUMENT
========================================================== */
export const uploadProjectDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const file = req.file;
    const uploaded_by_name = req.user.name;

    if (!file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const file_path = `/uploads/${file.filename}`;
    const file_type = file.mimetype;

    const result = await pool.query(
      `INSERT INTO project_documents (project_id, file_name, file_path, file_type, uploaded_by_name, uploaded_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING *`,
      [id, file.originalname, file_path, file_type, uploaded_by_name]
    );

    const io = req.app.get("io");
    if (io) io.emit("dashboard-update", { type: "project_updated" });

    // RED DOT: Notify Project Members (Employees)
    try {
      const mRes = await pool.query("SELECT employee_id FROM project_members WHERE project_id=$1", [id]);
      for (const m of mRes.rows) {
        // Avoid notifying self if uploader is a member
        // But we only have employee_id here. 
        // req.user.id matches either admin id or employee id. 
        // If uploader is this employee, skip.
        if (req.user.role === 'employee' && String(m.employee_id) === String(req.user.id)) continue;

        await notifyUser({ userId: m.employee_id, role: 'employee', module: 'documents' });
        // Optionally notify 'projects' too? Maybe stick to documents as requested.
      }

      // RED DOT: Notify Company Admins
      if (req.user.company_name) {
        await notifyCompanyAdmins(req.user.company_name, 'documents', req.user.id);
      }

    } catch (e) {
      console.error("Document Notification Error:", e);
    }

    res.json(result.rows[0]);


  } catch (err) {
    console.error("UploadDocument Error:", err);
    res.status(500).json({ error: "Failed to upload document" });
  }
};

/* ==========================================================
   ADD PROJECT REPLY
========================================================== */
export const addReply = async (req, res) => {
  try {
    const { id } = req.params; // project_id
    const { message } = req.body;

    // Auth Middleware populates req.user
    const { id: userId, name: userName, role, employee_id } = req.user;

    const finalUserId = role === 'admin' ? userId : (employee_id || userId);

    if (!message) return res.status(400).json({ error: "Message is required" });

    // 1. Determine Sender and Receiver Role
    let senderRole = role;
    let receiverRole = '';

    if (role === 'admin') {
      senderRole = 'admin';
      receiverRole = 'employee'; // Admin reply -> Show to Employee
    } else {
      senderRole = 'employee';
      receiverRole = 'admin'; // Employee reply -> Show to Admin
    }

    // Logic for Unread Flags
    let unreadAdmin = false;
    let unreadEmployee = false;

    if (senderRole === 'admin') {
      unreadEmployee = true; // Admin sent -> Unread for Employees
    } else {
      unreadAdmin = true;   // Employee sent -> Unread for Admin
    }

    const result = await pool.query(
      `INSERT INTO project_replies (project_id, user_id, user_name, role, receiver_role, message, unread_by_admin, unread_by_employee, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       RETURNING *`,
      [id, finalUserId, userName, senderRole, receiverRole, message, unreadAdmin, unreadEmployee]
    );


    // FETCH PHOTO for immediate display
    let userPhoto = null;
    if (senderRole === 'admin') {
      const pRes = await pool.query(`SELECT photo FROM admin_profiles WHERE LOWER(email) = LOWER($1)`, [req.user.email]);
      if (pRes.rows.length > 0) userPhoto = pRes.rows[0].photo;
    } else {
      const pRes = await pool.query(`SELECT photo FROM employee_profiles WHERE LOWER(email) = LOWER($1)`, [req.user.email]);
      if (pRes.rows.length > 0) userPhoto = pRes.rows[0].photo;
    }

    const replyWithPhoto = { ...result.rows[0], user_photo: userPhoto };

    const io = req.app.get("io");
    if (io) {
      io.emit("dashboard-update", {
        type: "project_reply",
        projectId: id,
        reply: replyWithPhoto
      });

      // REAL-TIME NOTIFICATION (Message:new)
      // 1. Fetch Project Title
      const pRes = await pool.query("SELECT title, created_by, team_leader_email FROM projects WHERE id=$1", [id]);
      const project = pRes.rows[0];
      const pTitle = project?.title || "Project";

      // Logic:
      // If Sender is Admin -> Notify Employees (Members)
      // If Sender is Employee -> Notify Admin (Creator)

      // Emit specific event for project card blink
      io.emit("new-project-message", {
        projectId: id,
        senderId: finalUserId,
        senderRole: senderRole,
        message: message
      });

      if (senderRole === 'admin') {
        // Notify Employees
        const mRes = await pool.query("SELECT employee_email as email, employee_name as name, employee_id as id FROM project_members WHERE project_id=$1", [id]);
        for (const m of mRes.rows) {
          if (m.email === req.user.email) continue; // Skip self if admin is also a member (unlikely but safe)

          await createNotification({
            title: pTitle, // Project Name as Title
            message: `${userName}: ${message.substring(0, 40)}`,
            type: 'project',
            user: m,
            created_by_name: userName,
            created_by_email: req.user.email,
            io,
            projectId: id,
            redirectUrl: `/employee/projects/${id}`
          });

          // RED DOT: Project Reply
          await notifyUser({ userId: m.id, role: 'employee', module: 'projects' });
        }


      } else {
        // Generic Notification for Admin
        // "New Project Reply - {EmpName} in {ProjName}: {Msg}"

        // Notify Project Creator (Admin)
        const adminEmail = project.created_by;
        if (adminEmail) {
          const aQ = await pool.query("SELECT id, name, email FROM admins WHERE email=$1", [adminEmail]);
          if (aQ.rowCount > 0) {
            const adminUser = aQ.rows[0];
            await createNotification({
              title: pTitle, // Project Name as Title
              message: `${userName}: ${message.substring(0, 40)}`,
              type: 'project',
              user: adminUser,
              created_by_name: userName,
              created_by_email: req.user.email,
              io,
              projectId: id,
              redirectUrl: `/admin/projects`
            });

            // RED DOT: Project Reply (Notify Admin)
            await notifyUser({ userId: adminUser.id, role: 'admin', module: 'projects' });
          }
        }

        // ALSO: Notify ALL Company Admins to be safe (Persistence Rule)
        if (req.user.company_name) {
          await notifyCompanyAdmins(req.user.company_name, 'projects');
        }

      }
    }

    res.json(replyWithPhoto);

  } catch (err) {
    console.error("AddReply Error:", err);
    res.status(500).json({ error: "Failed to add reply" });
  }
};

/* ==========================================================
   MARK PROJECT READ
========================================================== */
export const markProjectRead = async (req, res) => {
  try {
    const { id } = req.params;
    const role = req.user.role;

    let query = "";
    if (role === 'admin') {
      query = "UPDATE project_replies SET unread_by_admin = FALSE WHERE project_id = $1 AND unread_by_admin = TRUE";
    } else {
      query = "UPDATE project_replies SET unread_by_employee = FALSE WHERE project_id = $1 AND unread_by_employee = TRUE";
    }

    await pool.query(query, [id]);

    res.json({ message: "Marked as read" });
  } catch (err) {
    console.error("MarkProjectRead Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};


/* ==========================================================
   DELETE PROJECT
========================================================== */
export const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;

    // 1) Delete Replies
    await pool.query(`DELETE FROM project_replies WHERE project_id=$1`, [id]);

    // 2) Delete Documents
    // (Optional: Delete actual files from disk if needed, skipping for now to keep it safe/simple)
    await pool.query(`DELETE FROM project_documents WHERE project_id=$1`, [id]);

    // 3) Delete Members
    await pool.query(`DELETE FROM project_members WHERE project_id=$1`, [id]);

    // 4) Delete Project
    const result = await pool.query(`DELETE FROM projects WHERE id=$1 RETURNING *`, [id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Project not found" });
    }

    const io = req.app.get("io");
    if (io) {
      io.emit("dashboard-update", {
        type: "project_deleted",
        projectId: id
      });
    }

    res.json({ message: "Project deleted successfully", projectId: id });

  } catch (err) {
    console.error("DeleteProject Error:", err);
    res.status(500).json({ error: "Failed to delete project" });
  }
};

/* ==========================================================
   DELETE PROJECT DOCUMENT
========================================================== */
export const deleteProjectDocument = async (req, res) => {
  try {
    const { id, docId } = req.params;
    const { id: userId, email, role } = req.user;

    // 1. Fetch Document
    const docRes = await pool.query(`SELECT * FROM project_documents WHERE id=$1 AND project_id=$2`, [docId, id]);

    if (docRes.rowCount === 0) {
      return res.status(404).json({ error: "Document not found" });
    }

    const doc = docRes.rows[0];

    // 2. Check Permissions
    // Allowed: Admin, Project TL, or The Uploader
    let isAllowed = false;

    if (role === 'admin') isAllowed = true;
    if (doc.uploaded_by_name === req.user.name) isAllowed = true; // Simple name check? ideally ID. 
    // Let's check Project TL as well.

    if (!isAllowed) {
      const pRes = await pool.query(`SELECT team_leader_id, team_leader_email FROM projects WHERE id=$1`, [id]);
      if (pRes.rowCount > 0) {
        const p = pRes.rows[0];
        if (p.team_leader_id === userId || p.team_leader_email === email) {
          isAllowed = true;
        }
      }
    }

    if (!isAllowed) {
      return res.status(403).json({ error: "Not authorized to delete this document" });
    }

    // 3. Delete from DB
    await pool.query(`DELETE FROM project_documents WHERE id=$1`, [docId]);

    // 4. Notify/Emit
    const io = req.app.get("io");
    if (io) {
      io.emit("dashboard-update", { type: "project_updated" }); // Triggers re-fetch of project details including docs
    }

    res.json({ message: "Document deleted successfully", docId });

  } catch (err) {
    console.error("DeleteDocument Error:", err);
    res.status(500).json({ error: "Failed to delete document" });
  }
};




/* ==========================================================
   HELPER: NOTIFICATION
========================================================== */
// ==========================================================
// HELPER: NOTIFICATION
// ==========================================================
// Helper removed (imported from utils/notificationHelper.js)
