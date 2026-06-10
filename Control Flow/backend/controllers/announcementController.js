const pool = require("../config/db");
const crmPool = require("../config/crmDb");
const { createLog } = require("./systemActivityController");
const jwt = require("jsonwebtoken");

const getAnnouncements = async (req, res) => {
    try {
        // CHANGED: Fetch from crmPool (Skandax_db) -> super_admin_announcements
        // Mapped to match frontend expectations
        const result = await crmPool.query(`
            SELECT 
                id,
                announcement_title as title,
                message as content,
                name,
                company_name,
                audience,
                status,
                priority,
                views,
                created_at as published_at,
                scheduled_at,
                'Info' as type
            FROM super_admin_announcements 
            ORDER BY created_at DESC
        `);
        res.json(result.rows);
    } catch (err) {
        console.error("Error fetching announcements:", err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Create (Now writes to super_admin_announcements to stay consistent)
const createAnnouncement = async (req, res) => {
    const { title, content, audience, type, priority, status, scheduled_at, published_at } = req.body;
    try {
        // NOTE: We are using 'Super Admin' as name and 'Skandax' as company_name for internal creations
        const result = await crmPool.query(
            `INSERT INTO super_admin_announcements 
            (announcement_title, message, audience, priority, status, scheduled_at, created_at, name, company_name) 
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'Super Admin', 'Skandax') 
            RETURNING *, announcement_title as title, message as content, created_at as published_at, 'Info' as type`,
            [
                title,
                content,
                audience || 'All',
                priority || 'Medium',
                status || 'Published',
                scheduled_at || null,
                published_at || (status === 'Active' ? new Date() : new Date())
            ]
        );

        const newAnnouncement = result.rows[0];

        const io = req.app.get("io");
        io.emit("announcement_added", newAnnouncement);

        // System Log
        await createLog({
            category: 'Announcement',
            action_type: 'Create Announcement',
            description: `Published: ${newAnnouncement.title}`,
            actor: 'Super Admin',
            status: 'Success',
            severity: 'Info'
        });

        res.status(201).json(newAnnouncement);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Update
const updateAnnouncement = async (req, res) => {
    const { id } = req.params;
    const { title, content, status, scheduled_at, published_at } = req.body;
    try {
        // Mapping columns for update
        const result = await crmPool.query(
            `UPDATE super_admin_announcements 
             SET announcement_title = COALESCE($1, announcement_title), 
                 message = COALESCE($2, message), 
                 status = COALESCE($3, status), 
                 scheduled_at = COALESCE($4, scheduled_at), 
                 created_at = COALESCE($5, created_at) 
             WHERE id = $6 
             RETURNING *, announcement_title as title, message as content, created_at as published_at, 'Info' as type`,
            [title, content, status, scheduled_at, published_at, id]
        );

        if (result.rows.length === 0) return res.status(404).json({ message: "Not found" });
        const updatedAnnouncement = result.rows[0];

        const io = req.app.get("io");
        io.emit("announcement_updated", updatedAnnouncement);

        // System Log
        await createLog({
            category: 'Announcement',
            action_type: 'Update Announcement',
            description: `Updated announcement: ${updatedAnnouncement.title}`,
            actor: 'Super Admin',
            status: 'Success',
            severity: 'Info'
        });

        res.json(updatedAnnouncement);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Increment Views
const incrementViews = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await crmPool.query(
            `UPDATE super_admin_announcements 
             SET views = views + 1 
             WHERE id = $1 
             RETURNING *, announcement_title as title, message as content, created_at as published_at, 'Info' as type`,
            [id]
        );
        if (result.rows.length === 0) return res.status(404).json({ message: "Not found" });
        const updatedAnnouncement = result.rows[0];

        const io = req.app.get("io");
        io.emit("announcement_updated", updatedAnnouncement); // Update UI in realtime

        res.json(updatedAnnouncement);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Delete
const deleteAnnouncement = async (req, res) => {
    const { id } = req.params;
    try {
        await crmPool.query("DELETE FROM super_admin_announcements WHERE id = $1", [id]);

        const io = req.app.get("io");
        io.emit("announcement_deleted", id);

        // System Log
        await createLog({
            category: 'Announcement',
            action_type: 'Delete Announcement',
            description: `Deleted announcement ID: ${id}`,
            actor: 'Super Admin',
            status: 'Success',
            severity: 'Medium'
        });

        res.json({ message: "Deleted" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Notify Super Admin (From Admin Panel)
const notifySuperAdmin = async (req, res) => {
    const { title, message, company_name, status, priority } = req.body;

    // Default values if not provided
    const audience = 'All';
    const type = 'Info';

    let name = "Unknown Admin";
    let adminId = null;

    // Extract Name & ID from Token
    try {
        const authHeader = req.headers.authorization;
        if (authHeader) {
            const token = authHeader.split(" ")[1];
            if (token) {
                const decoded = jwt.verify(token, process.env.JWT_SECRET);

                // Try to get name
                name = decoded.name || (decoded.user && decoded.user.name) || "Admin";

                // Try to get ID (check standard fields)
                adminId = decoded.id || (decoded.user && decoded.user.id) || null;
            }
        } else {
            return res.status(401).json({ message: "Unauthorized: No token provided" });
        }
    } catch (error) {
        console.error("Token verification failed:", error.message);
        return res.status(401).json({ message: "Unauthorized: Invalid token" });
    }

    try {
        // Insert into Skandax_db via crmPool
        const result = await crmPool.query(
            `INSERT INTO super_admin_announcements 
            (announcement_title, message, name, company_name, audience, status, priority, created_by_admin_id, created_at) 
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW()) 
            RETURNING *`,
            [
                title,
                message,
                name,
                company_name,
                audience,
                status,
                priority,
                adminId
            ]
        );

        const newAnnouncement = result.rows[0];

        // Map DB fields to FrontendUI expected fields for Socket Event
        const socketPayload = {
            id: newAnnouncement.id,
            title: newAnnouncement.announcement_title, // Map announcement_title -> title
            content: newAnnouncement.message,          // Map message -> content
            name: newAnnouncement.name,
            company_name: newAnnouncement.company_name,
            audience: newAnnouncement.audience,
            type: 'Info', // Hardcoded or retrieve if added to DB
            priority: newAnnouncement.priority,
            status: newAnnouncement.status,
            published_at: newAnnouncement.created_at,
            views: newAnnouncement.views || 0,
            audience_type: 'all', // For frontend compatibility
            audience_users: []
        };

        const io = req.app.get("io");
        io.emit("announcement_added", socketPayload);

        // System Log (Keep in Control Flow DB for now, or move to CRM? Stick to Control Flow logic as per file context)
        await createLog({
            category: 'Announcement',
            action_type: 'Notify Super Admin',
            description: `Admin ${name} (${company_name}) notified Super Admin: ${title}`,
            actor: 'Admin',
            status: 'Success',
            severity: 'Info'
        });

        res.status(201).json(socketPayload);
    } catch (err) {
        console.error("Error in notifySuperAdmin:", err);
        res.status(500).json({ message: "Server Error: " + err.message });
    }
};

module.exports = { getAnnouncements, createAnnouncement, updateAnnouncement, deleteAnnouncement, incrementViews, notifySuperAdmin };
