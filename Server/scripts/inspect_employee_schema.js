import pgPool from "../config/pgPool.js";

(async () => {
    try {
        console.log("Inspecting Tables...");

        // 1. Project Members
        const pmRes = await pgPool.query("SELECT * FROM project_members LIMIT 1");
        console.log("Project Members Sample:", pmRes.rows[0] || "No rows");
        if (pmRes.rows.length > 0) console.log("PM Columns:", Object.keys(pmRes.rows[0]));

        // 2. Meeting Participants
        const mpRes = await pgPool.query("SELECT * FROM meeting_participants LIMIT 1");
        console.log("Meeting Participants Sample:", mpRes.rows[0] || "No rows");
        if (mpRes.rows.length > 0) console.log("MP Columns:", Object.keys(mpRes.rows[0]));

        // 3. Tasks
        const tRes = await pgPool.query("SELECT * FROM tasks LIMIT 1");
        console.log("Tasks Sample:", tRes.rows[0] || "No rows");
        if (tRes.rows.length > 0) console.log("Task Columns:", Object.keys(tRes.rows[0]));

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
