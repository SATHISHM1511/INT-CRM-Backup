import pool from "./config/pgPool.js";

const verify = async () => {
    console.log("🔍 Starting EOD System Verification...");

    try {
        // 1. Check Tables
        const tables = await pool.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name IN ('screenshot_schedule', 'cmr_reports')
        `);

        const foundTables = tables.rows.map(t => t.table_name);
        console.log(`✅  Found tables: ${foundTables.join(", ")}`);

        if (foundTables.length !== 2) {
            console.error("❌  Missing tables! Expected screenshot_schedule and cmr_reports.");
        }

        // 2. Insert Dummy Schedule
        const testEmail = "test_verifier@example.com";
        const todayStr = new Date().toISOString().split('T')[0];

        console.log("🛠️  Inserting dummy schedule...");
        const insertRes = await pool.query(`
            INSERT INTO screenshot_schedule (employee_name, employee_email, scheduled_time, schedule_date, status)
            VALUES ($1, $2, NOW(), $3, 'pending')
            RETURNING id
        `, ["Test Verifier", testEmail, todayStr]);

        const testId = insertRes.rows[0].id;
        console.log(`✅  Inserted dummy schedule ID: ${testId}`);

        // 3. Verify Stats Query Logic
        console.log("📊 Testing Stats Query...");
        const statsRes = await pool.query(`
            SELECT COUNT(*) as total FROM screenshot_schedule WHERE schedule_date = $1
        `, [todayStr]);

        console.log(`✅  Stats query returned count: ${statsRes.rows[0].total}`);

        // 4. Verify Missed Logic (Simulate)
        console.log("⏳  Testing Missed Logic Update...");
        const updateRes = await pool.query(`
            UPDATE screenshot_schedule 
            SET status = 'missed' 
            WHERE id = $1 AND status = 'pending'
            RETURNING *
        `, [testId]);

        if (updateRes.rows[0].status === 'missed') {
            console.log("✅  Successfully updated status to 'missed'.");
        } else {
            console.error("❌  Failed to update status.");
        }

        // 5. Cleanup
        console.log("🧹  Cleaning up...");
        await pool.query("DELETE FROM screenshot_schedule WHERE id = $1", [testId]);
        console.log("✅  Cleanup done.");

    } catch (err) {
        console.error("❌  Verification Failed:", err);
    } finally {
        pool.end();
    }
};

verify();
