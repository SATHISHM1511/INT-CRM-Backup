// Simple test endpoint to debug help requests
import express from 'express';
const router = express.Router();
import HelpRequest from '../models/HelpRequest.model.js';
import { QueryTypes } from 'sequelize';

router.get('/debug-help', async (req, res) => {
    try {
        console.log("\n🔍 ========== HELP DEBUG ENDPOINT ==========");

        // Get user info from token
        const user = req.user;
        console.log("User Info:", {
            id: user?.id,
            role: user?.role,
            company_name: user?.company_name,
            email: user?.email
        });

        // Check total help requests
        const totalCount = await HelpRequest.count();
        console.log(`\nTotal help requests in DB: ${totalCount}`);

        // Get all help requests (no filter)
        const allRequests = await HelpRequest.findAll({
            attributes: ['id', 'employee_name', 'email', 'company_name', 'subject', 'employee_id', 'admin_id'],
            limit: 10,
            order: [['createdAt', 'DESC']]
        });

        console.log(`\nAll Requests (first 10):`);
        allRequests.forEach((req, idx) => {
            console.log(`  ${idx + 1}. ID:${req.id} | Company:"${req.company_name}" | Name:${req.employee_name} | EmpID:${req.employee_id}`);
        });

        // Get requests filtered by user's company
        const filteredRequests = await HelpRequest.findAll({
            where: { company_name: user.company_name },
            attributes: ['id', 'employee_name', 'email', 'company_name', 'subject', 'employee_id', 'admin_id'],
            limit: 10,
            order: [['createdAt', 'DESC']]
        });

        console.log(`\nFiltered by company "${user.company_name}": ${filteredRequests.length} requests`);
        filteredRequests.forEach((req, idx) => {
            console.log(`  ${idx + 1}. ID:${req.id} | Name:${req.employee_name} | EmpID:${req.employee_id}`);
        });

        // Try the actual SQL query from getAllRequests
        const sql = `
            SELECT DISTINCT h.*,
                   COALESCE(ap.photo, ep.photo) AS user_photo
            FROM help_requests h
            LEFT JOIN admins a ON LOWER(h.email) = LOWER(a.email)
            LEFT JOIN admin_profiles ap ON LOWER(a.email) = LOWER(ap.email)
            LEFT JOIN employees e ON LOWER(h.email) = LOWER(e.email)
            LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
            WHERE h.company_name = :company_name
            ORDER BY COALESCE(h."last_message_at", h."createdAt") DESC
        `;

        const sqlResults = await HelpRequest.sequelize.query(sql, {
            replacements: { company_name: user.company_name },
            type: QueryTypes.SELECT
        });

        console.log(`\nSQL Query Results: ${sqlResults.length} requests`);

        res.json({
            success: true,
            user: {
                id: user.id,
                role: user.role,
                company_name: user.company_name
            },
            stats: {
                total: totalCount,
                allRequestsSample: allRequests.length,
                filteredByCompany: filteredRequests.length,
                sqlQueryResults: sqlResults.length
            },
            allRequests: allRequests.map(r => ({
                id: r.id,
                company_name: r.company_name,
                employee_name: r.employee_name,
                subject: r.subject
            })),
            filteredRequests: filteredRequests.map(r => ({
                id: r.id,
                company_name: r.company_name,
                employee_name: r.employee_name,
                subject: r.subject
            })),
            sqlResults: sqlResults.map(r => ({
                id: r.id,
                company_name: r.company_name,
                employee_name: r.employee_name,
                subject: r.subject
            }))
        });

    } catch (error) {
        console.error("Debug endpoint error:", error);
        res.status(500).json({ error: error.message });
    }
});

export default router;
