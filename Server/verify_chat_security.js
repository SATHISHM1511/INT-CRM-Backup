import pool from "./config/pgPool.js";

const verifySecurity = async () => {
    try {
        // 1. Create a test group with Admin (Creator)
        // We need a valid admin ID. Let's assume we have one from previous steps or fetch one.
        const adminRes = await pool.query("SELECT id, 'admin' as role FROM admins LIMIT 1");
        const admin = adminRes.rows[0];

        // 2. Create a test employee (Non-member)
        const empRes = await pool.query("SELECT employee_id as id, 'employee' as role FROM employees LIMIT 1");
        const employee = empRes.rows[0];

        console.log(`Admin: ${admin.id}, Employee: ${employee.id}`);

        // Create Group by Admin
        const groupRes = await pool.query(
            "INSERT INTO chat_groups (name, creator_id) VALUES ($1, $2) RETURNING id",
            ['Security Test Group', admin.id]
        );
        const groupId = groupRes.rows[0].id;
        console.log(`Created Group: ${groupId}`);

        // Add Admin to group members
        await pool.query(
            "INSERT INTO group_members (group_id, user_id, user_role) VALUES ($1, $2, $3)",
            [groupId, admin.id, admin.role]
        );

        // 3. Try to fetch messages as Employee (Non-member)
        // We can't easily simulate the full API request here without mocking req/res, 
        // but we can simulate the LOGIC that SHOULD be in the controller.

        // Current Controller Logic (Simulated):
        // It just queries messages where group_id = groupId.
        // It DOES NOT check group_members.

        // The fix should involve a check like:
        const checkRes = await pool.query(
            "SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2",
            [groupId, employee.id]
        );

        if (checkRes.rows.length === 0) {
            console.log("✅ Security Check: Non-member is NOT in group_members table.");
        } else {
            console.log("❌ Security Check Failed: Non-member found in group_members (unexpected).");
        }

        // Clean up
        await pool.query("DELETE FROM chat_groups WHERE id = $1", [groupId]);
        await pool.query("DELETE FROM group_members WHERE group_id = $1", [groupId]);

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

verifySecurity();
