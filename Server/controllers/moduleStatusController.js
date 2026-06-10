import pool from '../config/pgPool.js';
import { io } from '../server.js';

// =========================================
// HELPERS
// =========================================

export const notifyUser = async ({ userId, role, module }, ioInstance = null) => {
    try {
        console.log(`🔔 [NotifyUser] Triggered for user:${userId} role:${role} module:${module}`);
        console.log("NOTIFY TRIGGERED:", userId, module);
        const socketIo = ioInstance || io;

        // 1. Emit Socket (Online)
        if (socketIo) {
            socketIo.to(`user_${userId}_${role}`).emit('sidebar_update', {
                module,
                timestamp: Date.now(),
                has_unread: true
            });
        }

        // 2. Persist to DB (Offline Source of Truth)
        // UPSERT to ensure we don't have duplicates but always have the latest flag
        await pool.query(`
            INSERT INTO user_module_statuses (user_id, role, module, has_unread, "createdAt", "updatedAt")
            VALUES ($1, $2, $3, TRUE, NOW(), NOW())
            ON CONFLICT (user_id, role, module)
            DO UPDATE SET has_unread = TRUE, "updatedAt" = NOW()
        `, [userId, role, module]);

        console.log(`   -> [DB] Unread flag set to TRUE for ${module} (User: ${userId})`);

    } catch (error) {
        console.error(`❌ [NotifyUser] Error notifying user ${userId}:`, error);
    }
};

export const notifyCompanyAdmins = async (companyName, module, excludeUserId = null, ioInstance = null) => {
    try {
        const res = await pool.query("SELECT id FROM admins WHERE company_name = $1", [companyName]);
        for (const row of res.rows) {
            if (excludeUserId && String(row.id) === String(excludeUserId)) continue;
            // Admin role is 'admin'
            await notifyUser({ userId: row.id, role: 'admin', module }, ioInstance);
        }
    } catch (err) {
        console.error("notifyCompanyAdmins error:", err);
    }
};

export const notifyCompanyEmployees = async (companyName, module, excludeUserId = null, ioInstance = null) => {
    try {
        const res = await pool.query("SELECT employee_id FROM employees WHERE company_name = $1", [companyName]);
        for (const row of res.rows) {
            if (excludeUserId && String(row.employee_id) === String(excludeUserId)) continue;
            // Employee role is 'employee'
            await notifyUser({ userId: row.employee_id, role: 'employee', module }, ioInstance);
        }
    } catch (err) {
        console.error("notifyCompanyEmployees error:", err);
    }
};

// =========================================
// GET STATUS (Database Source of Truth - STRICTLY BY ID)
// =========================================

export const getStatus = async (req, res) => {
    try {
        // PER USER REQUIREMENT: "REMOVE role-based filtering completely."
        const { id, email } = req.user;
        const resultStatus = {};

        // 1. PRIMARY SOURCE: user_module_statuses
        // We query strictly by user_id and has_unread = true.
        // We ignore the role column in the WHERE clause as requested.
        const dbRes = await pool.query(`
            SELECT module 
            FROM user_module_statuses
            WHERE user_id = $1 
            AND has_unread = TRUE
        `, [id]);

        dbRes.rows.forEach(row => {
            // Return module name exactly as stored in DB
            // We TRUST user_module_statuses to be correct (e.g. 'chat', 'messages', 'tasks')
            resultStatus[row.module] = true;
        });

        // 2. FALLBACK/LEGACY SOURCE: notification_targets
        const notifRes = await pool.query(`
            SELECT notification_type 
            FROM notification_targets 
            WHERE employee_email = $1 
            AND is_read = FALSE
            GROUP BY notification_type
        `, [email]);

        notifRes.rows.forEach(row => {
            let moduleName = row.notification_type;

            // MAP Legacy Types to Module Names
            if (moduleName === 'message') moduleName = 'chat'; // Chat Controller uses 'message'
            if (moduleName === 'meeting') moduleName = 'meetings';
            if (moduleName === 'announcement') moduleName = 'announcements';
            if (moduleName === 'task') moduleName = 'tasks';
            if (moduleName === 'project') moduleName = 'projects';
            if (moduleName === 'eod') moduleName = 'eod';
            if (moduleName === 'leave') moduleName = 'leave';
            if (moduleName === 'document') moduleName = 'documents';
            if (moduleName === 'device') moduleName = 'devices';
            if (moduleName === 'billing') moduleName = 'billing';
            if (moduleName === 'help') moduleName = 'help';

            if (!resultStatus[moduleName]) {
                resultStatus[moduleName] = true;
            }
        });

        console.log(`✅ [GetStatus] Returning for ID ${id} (${email}):`, Object.keys(resultStatus));
        // Return simple boolean map: { tasks: true, chat: true }
        res.json(resultStatus);

    } catch (error) {
        console.error('Error fetching module status:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// =========================================
// MARK AS READ (Clear all flags)
// =========================================

export const markAsRead = async (req, res) => {
    try {
        const { module } = req.body;
        const { id, role, email, company_name } = req.user;

        if (!module) return res.status(400).json({ error: "Module required" });

        console.log(`🧹 [MarkAsRead] User:${id} Module:${module}`);

        // 1. Clear user_module_statuses (By ID and Role to be safe/precise, or just ID?)
        // If getting status ignores role, clearing should ideally clear ALL roles for that user/module?
        // But let's stick to current user context for safety.
        // Actually, if we ignore role in getStatus, we should probably be careful.
        // But usually a user is logged in as ONE role.
        await pool.query(`
             UPDATE user_module_statuses 
             SET has_unread = FALSE 
             WHERE user_id = $1 AND role = $2 AND module = $3
        `, [id, role, module]);


        // 2. Clear Notification Targets
        let types = [module];
        if (module === 'meetings') types = ['meeting'];
        if (module === 'announcements') types = ['announcement'];
        if (module === 'documents') types = ['document'];
        if (module === 'chat') types = ['message']; // Chat uses 'message'
        if (module === 'messages') types = ['message']; // Fallback if Messages uses 'message' too

        if (module === 'notifications') {
            types = ['task', 'project', 'eod', 'leave', 'announcement', 'meeting', 'message', 'document'];
        }

        await pool.query(`
            UPDATE notification_targets 
            SET is_read = TRUE 
            WHERE employee_email = $1 
            AND notification_type = ANY($2)
        `, [email, types]);


        // 3. Clear Specific Table Flags
        if (module === 'tasks') {
            if (role === 'admin') {
                await pool.query(`
                    UPDATE tasks SET unread_by_admin = FALSE 
                    WHERE unread_by_admin = TRUE 
                    AND employee_email IN (
                        SELECT email FROM employees WHERE company_name = $1
                        UNION SELECT email FROM admins WHERE company_name = $1
                    )
                `, [company_name]);
            } else {
                await pool.query(`
                    UPDATE tasks SET unread_by_employee = FALSE 
                    WHERE unread_by_employee = TRUE
                    AND (employee_email = $1 OR assigned_by = $1)
                `, [email]);
            }
        }

        if (module === 'projects') {
            if (role === 'admin') {
                await pool.query(`
                   UPDATE project_replies SET unread_by_admin = FALSE 
                   WHERE unread_by_admin = TRUE 
                   AND project_id IN (
                       SELECT id FROM projects WHERE created_by IN (
                           SELECT email FROM admins WHERE company_name=$1 UNION SELECT email FROM employees WHERE company_name=$1
                       )
                   )
                `, [company_name]);
            } else {
                await pool.query(`
                   UPDATE project_replies SET unread_by_employee = FALSE 
                   WHERE unread_by_employee = TRUE 
                   AND project_id IN (
                        SELECT project_id FROM project_members WHERE employee_email=$1 
                        UNION SELECT id FROM projects WHERE team_leader_email=$1
                   )
                `, [email]);
            }
        }

        if (module === 'chat') {
            await pool.query(`
                UPDATE messages 
                SET is_read = TRUE 
                WHERE recipient_id = $1 AND recipient_role = $2 AND is_read = FALSE
            `, [id, role]);
        }

        if (module === 'help') {
            if (role === 'admin') {
                await pool.query(`
                     UPDATE help_requests
                     SET unread_by_admin = FALSE
                     WHERE company_name = $1 AND unread_by_admin = TRUE
                 `, [company_name]);
            } else {
                await pool.query(`
                     UPDATE help_requests
                     SET unread_by_employee = FALSE
                     WHERE employee_id = $1 AND unread_by_employee = TRUE
                 `, [id]);
            }
        }

        res.json({ success: true });

    } catch (err) {
        console.error("MarkAsRead Error:", err);
        res.status(500).json({ error: "Server Error" });
    }
};

// =========================================
// NEW: PROFESSIONAL UNREAD SYSTEM (WhatsApp Style)
// =========================================

export const getUnreadModules = async (req, res) => {
    try {
        const { id } = req.user;
        console.log(`🔍 [GetUnread] Fetching for user: ${id}`);

        const result = await pool.query(`
            SELECT module 
            FROM user_module_statuses 
            WHERE user_id = $1 
            AND has_unread = TRUE
        `, [id]);

        const unreadModules = result.rows.map(row => row.module);
        console.log(`✅ [GetUnread] Found: ${JSON.stringify(unreadModules)}`);

        res.json({ unreadModules });

    } catch (error) {
        console.error('❌ [GetUnread] Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

export const markReadModule = async (req, res) => {
    try {
        const { module } = req.params;
        const { id } = req.user;

        if (!module) return res.status(400).json({ error: "Module required" });

        console.log(`🧹 [MarkReadModule] User:${id} Module:${module}`);

        await pool.query(`
            UPDATE user_module_statuses 
            SET has_unread = FALSE 
            WHERE user_id = $1 AND module = $2
        `, [id, module]);

        res.json({ success: true });

    } catch (error) {
        console.error('❌ [MarkReadModule] Error:', error);
        res.status(500).json({ error: 'Server error' });
    }
};
