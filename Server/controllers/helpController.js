
import HelpRequest from "../models/HelpRequest.model.js";
import HelpRequestReply from "../models/HelpRequestReply.model.js";
import Employee from "../models/employee.model.js";
import { notifyUser, notifyCompanyAdmins, notifyCompanyEmployees } from "./moduleStatusController.js";


export const createRequest = async (req, res) => {
    try {
        const { category, subject, message, companyName, email: bodyEmail, priority = "Medium" } = req.body;

        // DUAL FLOW: AUTHENTICATED vs PUBLIC
        const user = req.user || {};
        const userId = user.id;
        const role = user.role; // "admin" or "employee"

        const finalEmail = user.email || bodyEmail;
        const finalCompanyName = user.company_name || companyName;

        if (!category || !subject || !message) {
            return res.status(400).json({ message: "All fields are required" });
        }

        // Try to get name from token first, else fetch
        let employeeName = user.name;

        if (!employeeName && role === "employee" && userId) {
            const emp = await Employee.findByPk(userId);
            if (emp) employeeName = emp.employee_name;
        }

        const data = {
            category,
            subject,
            message,
            attachmentPath: req.file ? `/uploads/help/${req.file.filename}` : null,
            status: "Pending",
            employee_name: employeeName || (req.body.name || "User"), // Fallback for public
            email: finalEmail, // 🔥 ADDED: Auto-detected email
            company_name: finalCompanyName,
            priority
        };

        if (role === "admin" || role === "Admin") {
            data.admin_id = userId;
            data.unread_by_employee = true; // If created by admin, employee hasn't read it yet (arguably)
        } else if (userId) {
            // Assume employee or authenticated user
            data.employee_id = userId;
            data.unread_by_admin = true; // Employee created -> Admin unread
        }

        data.last_message_at = new Date();

        const newRequest = await HelpRequest.create(data);

        // Fetch full details for real-time update WITH user_photo
        const sql = `
            SELECT DISTINCT h.*,
                   COALESCE(ap.photo, ep.photo) AS user_photo
            FROM help_requests h
            LEFT JOIN admins a ON LOWER(h.email) = LOWER(a.email)
            LEFT JOIN admin_profiles ap ON LOWER(a.email) = LOWER(ap.email)
            LEFT JOIN employees e ON LOWER(h.email) = LOWER(e.email)
            LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
            WHERE h.id = :id
        `;

        const [fullRequest] = await HelpRequest.sequelize.query(sql, {
            replacements: { id: newRequest.id },
            type: QueryTypes.SELECT
        });

        if (fullRequest) {
            fullRequest.HelpRequestReplies = []; // Init empty replies structure

            // Real-time update to Admins
            const io = req.app.get("io");
            if (io) {
                if (data.company_name) {
                    io.to(`company_${data.company_name}`).emit("new-help-request", fullRequest);
                }
                io.emit("super-admin-new-ticket", fullRequest);
            }
        }

        // RED DOT
        if (data.company_name && userId) {
            await notifyCompanyAdmins(data.company_name, 'help', userId);
        } else if (data.company_name) {
            // Public flow handling
        }

        res.status(201).json({ message: "Help request submitted successfully", request: fullRequest || newRequest });
    } catch (error) {
        console.error("Create Help Request Error:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

export const createLoginRequest = async (req, res) => {
    try {
        const { name, email, issueType, reason, companyName, priority = "Medium" } = req.body;

        if (!name || !email || !issueType || !reason) {
            return res.status(400).json({ message: "All fields are required" });
        }

        const newRequest = await HelpRequest.create({
            category: issueType,
            subject: `Login Help: ${issueType}`,
            message: reason,
            employee_name: name,
            email: email,
            company_name: companyName,
            priority,
            source: "login_page",
            status: "Pending",
            last_message_at: new Date(),
            unread_by_admin: true
        });

        // Real-time update to Admins
        const io = req.app.get("io");
        if (io) {
            if (newRequest.company_name) {
                io.to(`company_${newRequest.company_name}`).emit("new-help-request", newRequest);
            }
            io.emit("super-admin-new-ticket", newRequest);
        }

        res.status(201).json({ message: "Request received. Our support team will contact you shortly." });

    } catch (error) {
        console.error("Login Help Request Error:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

import { QueryTypes } from "sequelize";

export const getAllRequests = async (req, res) => {
    try {
        const { role, company_name, id } = req.user;

        let sql = `
            SELECT DISTINCT h.*,
                   COALESCE(ap.photo, ep.photo) AS user_photo
            FROM help_requests h

            -- Join for Admin
            LEFT JOIN admins a 
                   ON LOWER(h.email) = LOWER(a.email)
            LEFT JOIN admin_profiles ap 
                   ON LOWER(a.email) = LOWER(ap.email)

            -- Join for Employee
            LEFT JOIN employees e 
                   ON LOWER(h.email) = LOWER(e.email)
            LEFT JOIN employee_profiles ep 
                   ON LOWER(e.email) = LOWER(ep.email)

            WHERE h.company_name = :company_name
        `;

        const replacements = { company_name };

        // If user is an employee, restrict to their own requests
        if (role !== "admin" && role !== "Admin") {
            sql += ` AND h.employee_id = :employee_id`;
            replacements.employee_id = id;
        }

        sql += ` ORDER BY h."updatedAt" DESC`;

        const requests = await HelpRequest.sequelize.query(sql, {
            replacements,
            type: QueryTypes.SELECT
        });

        // Manually fetch replies to maintain structure
        if (requests.length > 0) {
            const requestIds = requests.map(r => r.id);
            const replies = await HelpRequestReply.findAll({
                where: { request_id: requestIds },
                order: [["createdAt", "ASC"]]
            });

            // Attach replies to requests
            // Group replies by request_id for efficiency
            const repliesMap = {};

            // Fetch emails for these replies manually since we can't join easily in the loop
            const senderIdsAdmin = [...new Set(replies.filter(r => r.sender_role === 'admin').map(r => r.sender_id))];
            const senderIdsEmployee = [...new Set(replies.filter(r => r.sender_role === 'employee').map(r => r.sender_id))];

            const adminEmails = {};
            const employeeEmails = {};

            if (senderIdsAdmin.length > 0) {
                const admins = await HelpRequest.sequelize.query(`SELECT id, email FROM admins WHERE id IN (:ids)`, {
                    replacements: { ids: senderIdsAdmin },
                    type: QueryTypes.SELECT
                });
                admins.forEach(a => adminEmails[a.id] = a.email);
            }

            if (senderIdsEmployee.length > 0) {
                const employees = await HelpRequest.sequelize.query(`SELECT employee_id, email FROM employees WHERE employee_id IN (:ids)`, {
                    replacements: { ids: senderIdsEmployee },
                    type: QueryTypes.SELECT
                });
                employees.forEach(e => employeeEmails[e.employee_id] = e.email);
            }

            replies.forEach(reply => {
                const replyData = reply.toJSON();
                replyData.sender_email = reply.sender_role === 'admin' ? adminEmails[reply.sender_id] : employeeEmails[reply.sender_id];

                if (!repliesMap[reply.request_id]) repliesMap[reply.request_id] = [];
                repliesMap[reply.request_id].push(replyData);
            });

            requests.forEach(req => {
                req.HelpRequestReplies = repliesMap[req.id] || [];
            });
        } else {
            // Ensure empty array structure if no requests
            requests.forEach(req => {
                req.HelpRequestReplies = [];
            });
        }

        res.status(200).json(requests);
    } catch (error) {
        console.error("Get Help Requests Error:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

export const addReply = async (req, res) => {
    try {
        const { id } = req.params; // request_id
        const { message } = req.body;
        const { id: userId, role, name, company_name } = req.user;

        if (!message) {
            return res.status(400).json({ message: "Message is required" });
        }

        const request = await HelpRequest.findByPk(id);
        if (!request) {
            return res.status(404).json({ message: "Request not found" });
        }

        // Access Control
        if (role === "employee" && request.employee_id !== userId) {
            return res.status(403).json({ message: "Forbidden: You can only reply to your own requests" });
        }
        if ((role === "admin" || role === "Admin") && request.company_name !== company_name) {
            return res.status(403).json({ message: "Forbidden: You can only reply to your company's requests" });
        }

        let senderRole = "employee";
        if (role === "admin" || role === "Admin") senderRole = "admin";

        // Note: For typical Employee/Admin flow. Super Admin logic is slightly different but could reuse this if valid token provided.

        const newReply = await HelpRequestReply.create({
            request_id: id,
            sender_id: userId,
            sender_role: senderRole,
            sender_name: name || "Unknown",
            message
        });

        // Update Request with new metadata
        request.last_message_at = new Date();
        request.updatedAt = new Date(); // Explicitly update to ensure order change
        if (senderRole === 'admin') {
            request.unread_by_employee = true;
            request.unread_by_admin = false; // Admin replied, so they read it
        } else {
            request.unread_by_admin = true;
            request.unread_by_employee = false; // Employee replied, so they read it
        }
        await request.save();



        // Real-time updates
        const replyWithEmail = {
            ...newReply.toJSON(),
            sender_email: req.user.email
        };

        const io = req.app.get("io");
        if (io) {
            const replyData = {
                ...replyWithEmail,
                requestUpdatedAt: request.updatedAt
            };
            // Emit to company room (admin)
            if (request.company_name) {
                io.to(`company_${request.company_name}`).emit("help-request-reply", replyData);
            }
            // Emit to specific employee (if they are online)
            if (request.employee_id) {
                io.to(`emp_${request.employee_id}`).emit("help-request-reply", replyData);
                // Also user room
                io.to(`user_${request.employee_id}_employee`).emit("help-request-reply", replyData);
            }
            // Emit to super admin (via global room or specific logic)
            io.emit("super-admin-reply", newReply);
        }

        // RED DOT
        const ioInstance = req.app.get("io");
        if (senderRole === 'admin') {
            // Admin replied -> Notify Employee
            if (request.employee_id) {
                await notifyUser({ userId: request.employee_id, role: 'employee', module: 'help' }, ioInstance);
            }
        } else {
            // Employee replied -> Notify Company Admins
            if (request.company_name) {
                // Ensure we trigger for ALL admins of that company, or specific admin if prefered.
                // Using notifyCompanyAdmins helper which loops internally
                await notifyCompanyAdmins(request.company_name, 'help');
            }
        }


        res.status(201).json({ ...newReply.toJSON(), requestUpdatedAt: request.updatedAt });
    } catch (error) {
        console.error("Add Reply Error:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

// ==========================================
// SUPER ADMIN CONTROLLERS
// ==========================================

export const getSuperAdminTickets = async (req, res) => {
    try {
        const tickets = await HelpRequest.findAll({
            include: [
                {
                    model: HelpRequestReply,
                    required: false
                }
            ],
            order: [["createdAt", "DESC"], [HelpRequestReply, "createdAt", "ASC"]]
        });
        res.status(200).json(tickets);
    } catch (error) {
        console.error("Super Admin Tickets Error:", error);
        res.status(500).json({ message: "Server Error" });
    }
};

export const updateTicketStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, admin_remarks } = req.body;

        const ticket = await HelpRequest.findByPk(id);
        if (!ticket) return res.status(404).json({ message: "Ticket not found" });

        if (status) {
            ticket.status = status;
            await ticket.save();
        }

        // Convert Admin Remarks to a Reply from Super Admin
        if (admin_remarks) {
            const reply = await HelpRequestReply.create({
                request_id: ticket.id,
                sender_id: 0, // 0 for Super Admin System
                sender_role: "super_admin",
                sender_name: "Super Admin",
                message: admin_remarks
            });

            // Real-time updates
            const io = req.app.get("io");
            if (io) {
                // Emit to company room (admin)
                if (ticket.company_name) {
                    io.to(`company_${ticket.company_name}`).emit("help-request-reply", reply);
                }
                // Emit to specific employee
                if (ticket.employee_id) {
                    io.to(`emp_${ticket.employee_id}`).emit("help-request-reply", reply);
                    io.to(`user_${ticket.employee_id}_employee`).emit("help-request-reply", reply);
                }
                // Emit to super admin (for self-update if needed)
                io.emit("super-admin-reply", reply);
            }
        }

        res.status(200).json(ticket);
    } catch (error) {
        console.error("Update Ticket Error:", error);
        res.status(500).json({ message: "Server Error" });
    }
};

export const markAsRead = async (req, res) => {
    try {
        const { id } = req.params;
        const { role, company_name } = req.user;

        const request = await HelpRequest.findOne({
            where: { id, company_name }
        });
        if (!request) {
            return res.status(404).json({ message: "Request not found" });
        }

        if (role === "admin" || role === "Admin") {
            request.unread_by_admin = false;
        } else {
            request.unread_by_employee = false;
        }

        await request.save();
        res.status(200).json({ message: "Marked as read", request });
    } catch (error) {
        console.error("Mark Read Error:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

export const deleteRequest = async (req, res) => {
    try {
        const { id } = req.params;
        const { company_name, role } = req.user;

        if (role !== "admin" && role !== "Admin") {
            return res.status(403).json({ message: "Forbidden: Only admins can delete requests" });
        }

        const request = await HelpRequest.findOne({
            where: {
                id,
                company_name
            }
        });

        if (!request) {
            return res.status(404).json({ message: "Request not found" });
        }

        // Delete all associated replies first if needed, 
        // but if associations are set to CASCADE, Sequelize handles it.
        // Assuming cascade or manual cleanup.
        await HelpRequestReply.destroy({ where: { request_id: id } });
        await request.destroy();

        const io = req.app.get("io");
        if (io && company_name) {
            io.to(`company_${company_name}`).emit("help-deleted", { id });
        }

        res.status(200).json({ message: "Request deleted successfully" });
    } catch (error) {
        console.error("Delete Help Request Error:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

export const updatePriority = async (req, res) => {
    try {
        const { id } = req.params;
        const { priority } = req.body;
        const { company_name } = req.user;

        if (!priority) {
            return res.status(400).json({ message: "Priority is required" });
        }

        const request = await HelpRequest.findOne({
            where: { id, company_name }
        });

        if (!request) {
            return res.status(404).json({ message: "Request not found or unauthorized" });
        }

        request.priority = priority;
        request.updatedAt = new Date(); // Explicitly update to ensure order change

        // Set unread flags to trigger blinking highlight for the other user
        // This persists even if the other user opens the page later
        if (req.user.role === "admin" || req.user.role === "Admin") {
            request.unread_by_employee = true;
            request.unread_by_admin = false; // Admin who updated it has "read" it

            // Persist sidebar red dot for the employee who created the request
            await notifyUser({ userId: request.employee_id, role: 'employee', module: 'help' });
        } else {
            request.unread_by_admin = true;
            request.unread_by_employee = false; // Employee who updated it has "read" it

            // Persist sidebar red dot for all company admins
            await notifyCompanyAdmins(request.company_name, 'help');
        }

        await request.save();

        const io = req.app.get("io");
        if (io) {
            io.to(`company_${request.company_name}`).emit("help_priority_updated", {
                requestId: id,
                updatedBy: req.user.email,
                company_name,
                priority,
                updatedAt: request.updatedAt
            });
            // (notifyUser and notifyCompanyAdmins already emit 'sidebar_update')
        }

        res.status(200).json({ message: "Priority updated successfully", request });
    } catch (error) {
        console.error("Update Priority Error:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};
