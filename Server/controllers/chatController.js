import pool from "../config/pgPool.js";
import { notifyUser } from "./moduleStatusController.js";


// =======================================================
// GET ALL USERS (Admins + Employees)
// =======================================================
// =======================================================
// GET ALL USERS (Admins + Employees) - COMPANY ISOLATED
// =======================================================
export const getAllUsers = async (req, res) => {
    try {
        const currentUserId = req.user.id;
        const currentUserRole = req.user.role;
        const { company_name, email: currentUserEmail } = req.user;

        if (!company_name) {
            return res.json([]);
        }

        // Fetch Users (Admins + Employees) with last_message_at and unread_count
        // Using subqueries for clarity, though joins might be slightly faster
        const query = `
            WITH combined_users AS (
                SELECT a.id, a.name, a.email, 'admin' as role, ap.photo, a.company_name
                FROM admins a
                LEFT JOIN admin_profiles ap ON LOWER(a.email) = LOWER(ap.email)
                WHERE a.company_name = $1
                UNION ALL
                SELECT e.employee_id as id, e.employee_name as name, e.email, 'employee' as role, ep.photo, e.company_name
                FROM employees e
                LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
                WHERE e.company_name = $1
            )
            SELECT u.*,
                (SELECT MAX(created_at) FROM messages m 
                 WHERE (m.sender_id = $2 AND m.sender_role = $3 AND m.recipient_id = u.id AND m.recipient_role = u.role)
                    OR (m.sender_id = u.id AND m.sender_role = u.role AND m.recipient_id = $2 AND m.recipient_role = $3)
                ) as last_message_at,
                (SELECT COUNT(*) FROM notification_targets nt 
                 WHERE nt.chat_id = u.id AND nt.chat_type = 'private' AND nt.employee_email = $4 AND nt.is_read = false
                ) as unread_count
            FROM combined_users u
            WHERE NOT (u.id = $2 AND u.role = $3)
            ORDER BY last_message_at DESC NULLS LAST, u.name ASC
        `;

        const result = await pool.query(query, [company_name, currentUserId, currentUserRole, currentUserEmail]);
        res.json(result.rows);
    } catch (err) {
        console.error("Error fetching users:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// =======================================================
// GET MESSAGES (Private or Group)
// =======================================================
export const getMessages = async (req, res) => {
    try {
        const { targetId, type, targetRole } = req.query; // type: 'private' | 'group'
        const currentUserId = req.user.id;
        const currentUserRole = req.user.role;

        let query = "";
        let params = [];

        // ATTENDANCE MESSAGES (ADMIN ONLY)
        if (type === 'attendance') {
            if (currentUserRole !== 'admin') {
                return res.status(403).json({ message: "Unauthorized" });
            }
            query = `
                SELECT m.*, 
                       e.employee_name as sender_name 
                FROM messages m
                LEFT JOIN employees e ON m.sender_id = e.employee_id AND m.sender_role = 'employee'
                WHERE m.type = 'attendance' AND m.visible_to = 'admin'
                ORDER BY m.created_at DESC
            `;
            // No params needed unless paginating, but use empty array
            const result = await pool.query(query);
            return res.json(result.rows);
        }

        if (type === "group") {
            // Verify Membership
            const memberCheck = await pool.query(
                "SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2",
                [targetId, currentUserId]
            );

            if (memberCheck.rows.length === 0) {
                return res.status(403).json({ message: "Not a member of this group" });
            }

            query = `
        SELECT m.*, 
               CASE 
                 WHEN m.sender_role = 'admin' THEN a.name 
                 ELSE e.employee_name 
               END as sender_name
        FROM messages m
        LEFT JOIN admins a ON m.sender_id = a.id AND m.sender_role = 'admin'
        LEFT JOIN employees e ON m.sender_id = e.employee_id AND m.sender_role = 'employee'
        WHERE m.group_id = $1
        ORDER BY m.created_at ASC
      `;
            params = [targetId];
        } else {
            // Private Chat
            query = `
        SELECT m.*, 
               CASE 
                 WHEN m.sender_role = 'admin' THEN a.name 
                 ELSE e.employee_name 
               END as sender_name
        FROM messages m
        LEFT JOIN admins a ON m.sender_id = a.id AND m.sender_role = 'admin'
        LEFT JOIN employees e ON m.sender_id = e.employee_id AND m.sender_role = 'employee'
        WHERE 
          (m.sender_id = $1 AND m.sender_role = $2 AND m.recipient_id = $3 AND m.recipient_role = $4)
          OR 
          (m.sender_id = $3 AND m.sender_role = $4 AND m.recipient_id = $1 AND m.recipient_role = $2)
        ORDER BY m.created_at ASC
      `;
            params = [currentUserId, currentUserRole, targetId, targetRole];
        }

        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        console.error("Error fetching messages:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// =======================================================
// SEND MESSAGE
// =======================================================
export const sendMessage = async (req, res) => {
    try {
        const { content, targetId, type, targetRole } = req.body;
        const senderId = req.user.id;
        const senderRole = req.user.role;

        let file_url = req.body.file_url; // Fallback if sent as string (unlikely now)
        if (req.file) {
            // Construct URL: process.env.CRM_BACKEND_URL/uploads/filename
            // Note: In production, use env var for base URL
            file_url = `/uploads/${req.file.filename}`;
        }

        let result;
        if (type === "group") {
            // Verify Membership
            const memberCheck = await pool.query(
                "SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2",
                [targetId, senderId]
            );

            if (memberCheck.rows.length === 0) {
                return res.status(403).json({ message: "Not a member of this group" });
            }

            let fileName = null;
            if (req.file) fileName = req.file.originalname;

            result = await pool.query(
                `INSERT INTO messages (sender_id, sender_role, group_id, content, file_url, file_name) 
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
                [senderId, senderRole, targetId, content, file_url, fileName]
            );
        } else {
            // PRIVATE CHAT VALIDATION (Company Isolation)
            const { company_name } = req.user;
            let isValidRecipient = false;

            if (targetRole === 'admin') {
                const adminRes = await pool.query("SELECT company_name FROM admins WHERE id = $1", [targetId]);
                if (adminRes.rows.length > 0 && adminRes.rows[0].company_name === company_name) {
                    isValidRecipient = true;
                }
            } else {
                const empRes = await pool.query("SELECT company_name FROM employees WHERE employee_id = $1", [targetId]);
                if (empRes.rows.length > 0 && empRes.rows[0].company_name === company_name) {
                    isValidRecipient = true;
                }
            }

            if (!isValidRecipient) {
                return res.status(403).json({ message: "Cannot message users from outside your company" });
            }

            let fileName = null;
            if (req.file) fileName = req.file.originalname;

            result = await pool.query(
                `INSERT INTO messages (sender_id, sender_role, recipient_id, recipient_role, content, file_url, file_name) 
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
                [senderId, senderRole, targetId, targetRole, content, file_url, fileName]
            );
        }

        const savedMsg = result.rows[0];
        res.json(savedMsg);

        // =================================================
        // REAL-TIME SOCKET EMISSION (Sync)
        // =================================================
        const io = req.app.get("io");
        const senderName = req.user.name || "User";

        console.log("DEBUG: Sending Message via Socket");
        console.log("DEBUG: savedMsg.file_name:", savedMsg.file_name);
        console.log("DEBUG: req.file:", req.file ? req.file.originalname : "No File");

        const finalFileName = savedMsg.file_name || (req.file ? req.file.originalname : "Attachment");

        // Construct message object matching frontend expectations
        const socketMsg = {
            id: savedMsg.id,
            tempId: req.body.tempId || null, // Pass tempId back to frontend
            text: savedMsg.content,
            senderId: savedMsg.sender_id,
            senderRole: savedMsg.sender_role,
            senderName: senderName,
            time: new Date(savedMsg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            file: savedMsg.file_url ? {
                name: finalFileName,
                url: savedMsg.file_url
            } : null,
            type: type,
            targetId: type === 'group' ? parseInt(targetId) : savedMsg.recipient_id,
            // Additional fields for robustness
            file_name: finalFileName, // Explicit top-level field just in case
            content: savedMsg.content,
            group_id: savedMsg.group_id,
            recipient_id: savedMsg.recipient_id
        };

        if (io) {
            // STRICT REQUIREMENT: Emit ONLY to company room
            const { company_name } = req.user;
            if (company_name) {
                // Unified emit for both Private and Group chats
                io.to(`company_${company_name}`).emit("new_message", socketMsg);
                console.log(`Message emitted to company_${company_name}`);
            } else {
                console.error("❌ No company_name found for user, cannot emit message!");
            }
        }

        // =================================================
        // NOTIFICATIONS
        // =================================================
        // =================================================
        // NOTIFICATIONS
        // =================================================
        let notifTitle = senderName; // Default for Private Chat

        let recipients = [];
        let groupName = "Group Chat";

        if (type === "group") {
            // Fetch Group Name
            const gRes = await pool.query("SELECT name FROM chat_groups WHERE id=$1", [targetId]);
            if (gRes.rows.length > 0) {
                groupName = gRes.rows[0].name;
            }
            notifTitle = groupName; // Title for Group Chat

            // Fetch group members (Admins + Employees) excluding sender
            const mems = await pool.query(
                `SELECT 
             u.id, u.name, u.email, 'admin' as role 
           FROM group_members gm 
           JOIN admins u ON gm.user_id = u.id AND gm.user_role='admin'
           WHERE gm.group_id=$1 AND gm.user_id!=$2
           UNION ALL
           SELECT 
             u.employee_id as id, u.employee_name as name, u.email, 'employee' as role 
           FROM group_members gm 
           JOIN employees u ON gm.user_id = u.employee_id AND gm.user_role='employee'
           WHERE gm.group_id=$1 AND gm.user_id!=$2`,
                [targetId, senderId]
            );
            recipients = mems.rows;
        } else {
            // Private
            // Title is already senderName
            if (targetRole === 'admin') {
                const r = await pool.query("SELECT id, name, email FROM admins WHERE id=$1", [targetId]);
                if (r.rows.length > 0) recipients.push({ ...r.rows[0], role: 'admin' });
            } else {
                const r = await pool.query("SELECT employee_id as id, employee_name as name, email FROM employees WHERE employee_id=$1", [targetId]);
                if (r.rows.length > 0) recipients.push({ ...r.rows[0], role: 'employee' });
            }
        }

        const preview = content ? (content.length > 40 ? content.substring(0, 40) + "..." : content) : "Sent a file";
        const notifBody = type === 'group' ? `${senderName}: ${preview}` : preview;

        // Send Notifications
        try {
            if (recipients && recipients.length > 0) {
                // deep linking context
                const notificationId = type === 'group' ? targetId : senderId;
                await sendChatNotifications(io, notifTitle, notifBody, recipients, senderName, type, notificationId);
            }
        } catch (notifErr) {
            console.error("CRITICAL Chat Notification Error:", notifErr);
        }
    } catch (err) {
        console.error("Error sending message:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// =======================================================
// CREATE GROUP
// =======================================================
export const createGroup = async (req, res) => {
    try {
        const { name, members } = req.body; // members = [{id, role}]
        const creatorId = req.user.id;

        const { company_name } = req.user;

        // VALIDATE MEMBERS for Company Isolation
        for (const member of members) {
            let isValid = false;
            if (member.role === 'admin') {
                const aRes = await pool.query("SELECT company_name FROM admins WHERE id=$1", [member.id]);
                if (aRes.rows.length && aRes.rows[0].company_name === company_name) isValid = true;
            } else {
                const eRes = await pool.query("SELECT company_name FROM employees WHERE employee_id=$1", [member.id]);
                if (eRes.rows.length && eRes.rows[0].company_name === company_name) isValid = true;
            }

            if (!isValid) {
                return res.status(403).json({ message: "Cannot include members from other companies" });
            }
        }

        // Create Group
        const groupResult = await pool.query(
            "INSERT INTO chat_groups (name, creator_id) VALUES ($1, $2) RETURNING *",
            [name, creatorId]
        );
        const group = groupResult.rows[0];

        // Add Creator
        await pool.query(
            "INSERT INTO group_members (group_id, user_id, user_role) VALUES ($1, $2, $3)",
            [group.id, creatorId, req.user.role]
        );

        // Add Members
        for (const member of members) {
            await pool.query(
                "INSERT INTO group_members (group_id, user_id, user_role) VALUES ($1, $2, $3)",
                [group.id, member.id, member.role]
            );
        }

        // Return full group with members
        const fullGroup = {
            ...group,
            members: [
                { id: creatorId, role: req.user.role, name: req.user.name || "You" }, // Add creator manually or fetch
                ...members
            ]
        };

        // Better: Fetch full members to get names correctly
        const membersResult = await pool.query(
            `SELECT u.id, u.name, gm.user_role as role, ap.photo
             FROM group_members gm
             LEFT JOIN admins u ON gm.user_id = u.id AND gm.user_role = 'admin'
             LEFT JOIN admin_profiles ap ON LOWER(u.email) = LOWER(ap.email)
             WHERE gm.group_id = $1 AND gm.user_role = 'admin'
             UNION ALL
             SELECT u.employee_id as id, u.employee_name as name, gm.user_role as role, ep.photo
             FROM group_members gm
             LEFT JOIN employees u ON gm.user_id = u.employee_id AND gm.user_role = 'employee'
             LEFT JOIN employee_profiles ep ON LOWER(u.email) = LOWER(ep.email)
             WHERE gm.group_id = $1 AND gm.user_role = 'employee'`,
            [group.id]
        );

        fullGroup.members = membersResult.rows;

        // RED DOT: Notify Added Members
        for (const m of fullGroup.members) {
            if (String(m.id) !== String(creatorId)) { // Don't notify creator (though they are in the list)
                await notifyUser({ userId: m.id, role: m.role, module: 'chat' });
            }
        }

        res.json(fullGroup);

    } catch (err) {
        console.error("Error creating group:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// =======================================================
// GET MY GROUPS
// =======================================================
export const getMyGroups = async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;
        const { email: currentUserEmail } = req.user;

        // Fetch groups where user is a member with unread count and latest message time
        const result = await pool.query(
            `SELECT g.*,
                (SELECT MAX(created_at) FROM messages m WHERE m.group_id = g.id) as last_message_at,
                (SELECT COUNT(*) FROM notification_targets nt 
                 WHERE nt.chat_id = g.id AND nt.chat_type = 'group' AND nt.employee_email = $1 AND nt.is_read = false
                ) as unread_count
             FROM chat_groups g
             JOIN group_members gm ON g.id = gm.group_id
             WHERE gm.user_id = $2 AND gm.user_role = $3
             ORDER BY last_message_at DESC NULLS LAST, g.name ASC`,
            [currentUserEmail, userId, userRole]
        );

        const groups = result.rows;

        // Fetch members for each group
        for (let group of groups) {
            const membersResult = await pool.query(
                `SELECT u.id, u.name, gm.user_role as role, ap.photo
                 FROM group_members gm
                 LEFT JOIN admins u ON gm.user_id = u.id AND gm.user_role = 'admin'
                 LEFT JOIN admin_profiles ap ON LOWER(u.email) = LOWER(ap.email)
                 WHERE gm.group_id = $1 AND gm.user_role = 'admin'
                 UNION ALL
                 SELECT u.employee_id as id, u.employee_name as name, gm.user_role as role, ep.photo
                 FROM group_members gm
                 LEFT JOIN employees u ON gm.user_id = u.employee_id AND gm.user_role = 'employee'
                 LEFT JOIN employee_profiles ep ON LOWER(u.email) = LOWER(ep.email)
                 WHERE gm.group_id = $1 AND gm.user_role = 'employee'`,
                [group.id]
            );
            group.members = membersResult.rows;
            group.type = 'group'; // Ensure type is set
        }

        res.json(groups);
    } catch (err) {
        console.error("Error fetching groups:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// =======================================================
// MARK CHAT AS READ
// =======================================================
export const markChatAsRead = async (req, res) => {
    try {
        const { targetId, type } = req.body;
        const { email: currentUserEmail, id: currentUserId } = req.user;

        if (!targetId || !type) {
            return res.status(400).json({ message: "targetId and type required" });
        }

        await pool.query(
            `UPDATE notification_targets 
             SET is_read = true 
             WHERE employee_email = $1 AND chat_id = $2 AND chat_type = $3 AND is_read = false`,
            [currentUserEmail, targetId, type]
        );

        // Check if any unread chat messages remain for this user
        const unreadCountRes = await pool.query(
            `SELECT COUNT(*) FROM notification_targets 
             WHERE employee_email = $1 AND notification_type = 'message' AND is_read = false`,
            [currentUserEmail]
        );

        if (parseInt(unreadCountRes.rows[0].count) === 0) {
            await pool.query(
                `UPDATE user_module_statuses 
                 SET has_unread = false 
                 WHERE user_id = $1 AND module = 'chat'`,
                [currentUserId]
            );
        }

        res.json({ success: true });
    } catch (err) {
        console.error("Error marking chat as read:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// =======================================================
// ADD MEMBER TO GROUP
// =======================================================
export const addGroupMembers = async (req, res) => {
    try {
        const { groupId, members } = req.body; // members = [{ userId, userRole }]
        const requesterId = req.user.id;

        // Verify Requester is Creator
        const groupCheck = await pool.query(
            "SELECT creator_id FROM chat_groups WHERE id = $1",
            [groupId]
        );

        if (groupCheck.rows.length === 0) {
            return res.status(404).json({ message: "Group not found" });
        }

        if (groupCheck.rows[0].creator_id !== requesterId) {
            return res.status(403).json({ message: "Only the group creator can add members" });
        }

        const addedMembers = [];
        const { company_name } = req.user;

        for (const member of members) {
            const { userId, userRole } = member;

            // VALIDATE MEMBER COMPANY
            let isValid = false;
            if (userRole === 'admin') {
                const aRes = await pool.query("SELECT company_name FROM admins WHERE id=$1", [userId]);
                if (aRes.rows.length && aRes.rows[0].company_name === company_name) isValid = true;
            } else {
                const eRes = await pool.query("SELECT company_name FROM employees WHERE employee_id=$1", [userId]);
                if (eRes.rows.length && eRes.rows[0].company_name === company_name) isValid = true;
            }
            if (!isValid) {
                return res.status(403).json({ message: "Cannot add members from other companies" });
            }

            // Check if user is already a member
            const memberCheck = await pool.query(
                "SELECT * FROM group_members WHERE group_id = $1 AND user_id = $2",
                [groupId, userId]
            );

            if (memberCheck.rows.length > 0) {
                continue; // Skip if already a member
            }

            // Add Member
            await pool.query(
                "INSERT INTO group_members (group_id, user_id, user_role) VALUES ($1, $2, $3)",
                [groupId, userId, userRole]
            );

            // Fetch added member details
            let memberDetails;
            if (userRole === 'admin') {
                const adminRes = await pool.query(`
                    SELECT a.id, a.name, 'admin' as role, ap.photo 
                    FROM admins a
                    LEFT JOIN admin_profiles ap ON LOWER(a.email) = LOWER(ap.email)
                    WHERE a.id = $1
                `, [userId]);
                memberDetails = adminRes.rows[0];
            } else {
                const empRes = await pool.query(`
                    SELECT e.employee_id as id, e.employee_name as name, 'employee' as role, ep.photo 
                    FROM employees e
                    LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
                    WHERE e.employee_id = $1
                `, [userId]);
                memberDetails = empRes.rows[0];
            }
            addedMembers.push(memberDetails);
        }

        res.json(addedMembers);
    } catch (err) {
        console.error("Error adding group members:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// =======================================================
// LEAVE GROUP
// =======================================================
export const leaveGroup = async (req, res) => {
    try {
        const { groupId } = req.body;
        const userId = req.user.id;

        // Check if user is a member
        const memberCheck = await pool.query(
            "SELECT * FROM group_members WHERE group_id = $1 AND user_id = $2",
            [groupId, userId]
        );

        if (memberCheck.rows.length === 0) {
            return res.status(404).json({ message: "Not a member of this group" });
        }

        // Remove Member
        await pool.query(
            "DELETE FROM group_members WHERE group_id = $1 AND user_id = $2",
            [groupId, userId]
        );

        res.json({ message: "Left group successfully" });
    } catch (err) {
        console.error("Error leaving group:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// =======================================================
// REMOVE MEMBER (Creator Only)
// =======================================================
export const removeGroupMember = async (req, res) => {
    try {
        const { groupId, userId } = req.body;
        const requesterId = req.user.id;

        // Verify Requester is Creator
        const groupCheck = await pool.query(
            "SELECT creator_id FROM chat_groups WHERE id = $1",
            [groupId]
        );

        if (groupCheck.rows.length === 0) {
            return res.status(404).json({ message: "Group not found" });
        }

        if (groupCheck.rows[0].creator_id !== requesterId) {
            return res.status(403).json({ message: "Only the group creator can remove members" });
        }

        // Remove Member
        await pool.query(
            "DELETE FROM group_members WHERE group_id = $1 AND user_id = $2",
            [groupId, userId]
        );

        res.json({ message: "Member removed successfully" });
    } catch (err) {
        console.error("Error removing group member:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// =======================================================
// DELETE GROUP (Creator Only)
// =======================================================
export const deleteGroup = async (req, res) => {
    try {
        const { groupId } = req.params;
        const requesterId = req.user.id;

        // Verify Requester is Creator
        const groupCheck = await pool.query(
            "SELECT creator_id FROM chat_groups WHERE id = $1",
            [groupId]
        );

        if (groupCheck.rows.length === 0) {
            return res.status(404).json({ message: "Group not found" });
        }

        if (groupCheck.rows[0].creator_id !== requesterId) {
            return res.status(403).json({ message: "Only the group creator can delete the group" });
        }

        // Delete Group (Cascading delete should handle members and messages if configured, 
        // but we'll manually delete to be safe and ensure order)
        await pool.query("DELETE FROM messages WHERE group_id = $1", [groupId]);
        await pool.query("DELETE FROM group_members WHERE group_id = $1", [groupId]);
        await pool.query("DELETE FROM chat_groups WHERE id = $1", [groupId]);

        res.json({ message: "Group deleted successfully" });
    } catch (err) {
        console.error("Error deleting group:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// =======================================================
// HELPER: Send Chat Notifications
// =======================================================
async function sendChatNotifications(io, title, message, recipients, created_by_name, chatType, chatId) {
    try {
        // 1. Create Notification Record
        // Generic: Default to employee/chat as it's most common, or null.
        const notifQ = await pool.query(
            `INSERT INTO notifications(type, title, message, created_by, created_at, chat_id, chat_type, redirect_url)
       VALUES('message', $1, $2, $3, NOW(), $4, $5, $6)
       RETURNING id, created_at`,
            [title, message, created_by_name, chatId, chatType, '/employee/chat']
        );
        const notifData = notifQ.rows[0];

        // 2. Insert Targets & Emit
        for (const r of recipients) {
            // Determine Redirect URL based on Role
            const baseUrl = r.role === 'admin' ? '/admin/chat' : '/employee/chat';
            const targetUrl = `${baseUrl}?chatId=${chatId}&type=${chatType}`;

            await pool.query(
                `INSERT INTO notification_targets
         (notification_id, employee_email, employee_name, employee_id, is_read, notification_type, title, message, created_by_name, chat_id, chat_type, redirect_url)
         VALUES($1, $2, $3, $4, false, 'message', $5, $6, $7, $8, $9, $10)`,
                [
                    notifData.id,
                    r.email,
                    r.name,
                    r.id,
                    title,
                    message,
                    created_by_name,
                    chatId,
                    chatType,
                    targetUrl
                ]
            );

            if (io) {
                const payload = {
                    id: notifData.id,
                    title,
                    message,
                    created_by_name,
                    created_at: notifData.created_at,
                    type: 'message',
                    chat_type: chatType,
                    chat_id: chatId,
                    redirect_url: targetUrl,
                    is_read: false
                };

                // Emit to Email Room (Works for both Admin and Employee)
                io.to(`emp_${r.email}`).emit("message:new", payload);

                // Emit to ID Room (Optional)
                if (r.role === 'employee') {
                    io.to(`emp_${r.id}`).emit("message:new", payload);
                }
            }

            // RED DOT: Notify Recipient UNCONDITIONALLY
            await notifyUser({ userId: r.id, role: r.role, module: 'chat' });
        }
    } catch (e) {
        console.error("Chat Notification Error:", e);
    }
}
