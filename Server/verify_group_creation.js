import pool from "./config/pgPool.js";

const verifyGroupCreation = async () => {
    try {
        // 1. Get an admin and an employee to be members
        const adminRes = await pool.query("SELECT id FROM admins LIMIT 1");
        const empRes = await pool.query("SELECT employee_id FROM employees LIMIT 1");

        if (adminRes.rows.length === 0 || empRes.rows.length === 0) {
            console.log("❌ Need at least 1 admin and 1 employee to test.");
            process.exit(1);
        }

        const creatorId = adminRes.rows[0].id;
        const memberId = empRes.rows[0].employee_id;

        console.log(`Testing Group Creation with Creator (Admin ID: ${creatorId}) and Member (Employee ID: ${memberId})`);

        // 2. Simulate Create Group Logic
        const groupName = "Test Group " + Date.now();

        // Insert Group
        const groupResult = await pool.query(
            "INSERT INTO chat_groups (name, creator_id) VALUES ($1, $2) RETURNING *",
            [groupName, creatorId]
        );
        const groupId = groupResult.rows[0].id;
        console.log(`✅ Group Created: ${groupName} (ID: ${groupId})`);

        // Add Creator
        await pool.query(
            "INSERT INTO group_members (group_id, user_id, user_role) VALUES ($1, $2, $3)",
            [groupId, creatorId, 'admin']
        );
        console.log("✅ Creator added to group_members");

        // Add Member
        await pool.query(
            "INSERT INTO group_members (group_id, user_id, user_role) VALUES ($1, $2, $3)",
            [groupId, memberId, 'employee']
        );
        console.log("✅ Member added to group_members");

        // 3. Verify Members
        const membersCheck = await pool.query("SELECT * FROM group_members WHERE group_id = $1", [groupId]);
        console.log(`Total Members in Group: ${membersCheck.rows.length}`);

        if (membersCheck.rows.length === 2) {
            console.log("✅ SUCCESS: Group creation and member addition verified.");
        } else {
            console.log("❌ FAILURE: Incorrect number of members.");
        }

        // Cleanup
        await pool.query("DELETE FROM group_members WHERE group_id = $1", [groupId]);
        await pool.query("DELETE FROM chat_groups WHERE id = $1", [groupId]);
        console.log("✅ Cleanup complete");

        process.exit(0);

    } catch (err) {
        console.error("❌ Error:", err);
        process.exit(1);
    }
};

verifyGroupCreation();
