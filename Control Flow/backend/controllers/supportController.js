const pool = require("../config/db");
const { createLog } = require("./systemActivityController");

// Get Tickets
const getTickets = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM support_tickets ORDER BY updated_at DESC");
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ message: "Server Error" });
    }
};

// Create Ticket
const createTicket = async (req, res) => {
    const { subject, description, priority, company, user_email, status } = req.body;
    const ticketId = `TKT-${Math.floor(1000 + Math.random() * 9000)}`;

    try {
        const result = await pool.query(
            "INSERT INTO support_tickets (ticket_id, subject, description, priority, company, user_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *",
            [ticketId, subject, description, priority || 'Medium', company, user_email, status || 'Open']
        );

        const newTicket = result.rows[0];

        const io = req.app.get("io");
        io.emit("support_ticket_added", newTicket);

        // System Log
        await createLog({
            category: 'Support',
            action_type: 'Create Ticket',
            description: `Created ticket ${newTicket.ticket_id}: ${newTicket.subject}`,
            actor: company || 'System', // Often created by user
            status: 'Success',
            severity: 'Info'
        });

        res.status(201).json(newTicket);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Update Ticket
const updateTicket = async (req, res) => {
    const { id } = req.params; // Expect ticket_id (TKT-XXXX) from frontend usually
    const { status, priority, assigned_to, admin_remarks } = req.body;

    // Determine filter (ID vs ticket_id)
    const isIntId = !isNaN(id);
    const filterCol = isIntId ? 'id' : 'ticket_id';

    try {
        const query = `UPDATE support_tickets SET status = COALESCE($1, status), priority = COALESCE($2, priority), assigned_to = COALESCE($3, assigned_to), admin_remarks = COALESCE($4, admin_remarks), updated_at = NOW() WHERE ${filterCol} = $5 RETURNING *`;
        const result = await pool.query(query, [status, priority, assigned_to, admin_remarks, id]);

        if (result.rows.length > 0) {
            const updatedTicket = result.rows[0];
            const io = req.app.get("io");
            io.emit("support_ticket_updated", updatedTicket);

            // System Log
            await createLog({
                category: 'Support',
                action_type: 'Update Ticket',
                description: `Updated ticket ${updatedTicket.ticket_id} (Status: ${updatedTicket.status})`,
                actor: 'Super Admin',
                status: 'Success',
                severity: 'Info'
            });

            res.json(updatedTicket);
        } else {
            res.status(404).json({ message: "Ticket not found" });
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Get Messages
const getMessages = async (req, res) => {
    const { id } = req.params; // ticket_id
    try {
        const result = await pool.query("SELECT * FROM support_messages WHERE ticket_id = $1 ORDER BY created_at ASC", [id]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ message: "Server Error" });
    }
};

// Add Reply
const addReply = async (req, res) => {
    const { id } = req.params; // ticket_id
    const { sender, message } = req.body;
    try {
        const result = await pool.query(
            "INSERT INTO support_messages (ticket_id, sender, message) VALUES ($1, $2, $3) RETURNING *",
            [id, sender, message]
        );

        await pool.query("UPDATE support_tickets SET updated_at = NOW() WHERE ticket_id = $1", [id]);

        const io = req.app.get("io");
        // No specific event listended by frontend for messages yet, but good to have
        io.emit("ticket_reply", result.rows[0]);

        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Server Error" });
    }
};

module.exports = { getTickets, createTicket, updateTicket, getMessages, addReply };
