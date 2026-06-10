import pgPool from "./config/pgPool.js";

const checkStatus = async () => {
    try {
        console.log("=== SCREENSHOT SYSTEM STATUS CHECK ===\n");

        // 1. Find Sathish
        const userRes = await pgPool.query("SELECT * FROM employees WHERE employee_name ILIKE '%SATHISH%' LIMIT 1");
        if (userRes.rows.length === 0) {
            console.log("❌ User SATHISH not found!");
            return;
        }
        const user = userRes.rows[0];
        const userId = user.employee_id;
        console.log(`✅ User: ${user.employee_name} (ID: ${userId})`);

        // 2. Check Device Registration
        const deviceRes = await pgPool.query(`
            SELECT d.id, d.fingerprint, d.is_trusted, edb.active
            FROM employee_device_binding edb
            JOIN devices d ON edb.device_id = d.id
            WHERE edb.employee_id = $1
        `, [userId]);

        console.log(`\n📱 Registered Devices: ${deviceRes.rows.length}`);
        deviceRes.rows.forEach(d => {
            console.log(`   Device ID: ${d.id}`);
            console.log(`   Fingerprint: ${d.fingerprint.substring(0, 20)}...`);
            console.log(`   Trusted: ${d.is_trusted}, Active: ${d.active}`);
        });

        // 3. Check Clock-In Status
        const timeRes = await pgPool.query(`
            SELECT id, login_time, logout_time FROM time_logs 
            WHERE employee_id = $1 
            AND logout_time IS NULL
            ORDER BY login_time DESC
            LIMIT 1
        `, [userId]);

        if (timeRes.rows.length > 0) {
            console.log(`\n⏰ Clock-In Status: CLOCKED IN`);
            console.log(`   Login Time: ${timeRes.rows[0].login_time}`);
        } else {
            console.log(`\n❌ Clock-In Status: NOT CLOCKED IN`);
        }

        // 4. Check Screenshot Schedules
        const schedRes = await pgPool.query(`
            SELECT id, scheduled_time, status, created_at
            FROM screenshot_schedules
            WHERE employee_id = $1
            ORDER BY created_at DESC
            LIMIT 5
        `, [userId]);

        console.log(`\n📸 Recent Screenshot Schedules: ${schedRes.rows.length}`);
        schedRes.rows.forEach(s => {
            console.log(`   [${s.status}] ${s.scheduled_time} (ID: ${s.id})`);
        });

        // 5. Check Screenshots Captured
        const ssRes = await pgPool.query(`
            SELECT id, captured_at, image_url
            FROM screenshots
            WHERE employee_id = $1
            ORDER BY captured_at DESC
            LIMIT 3
        `, [userId]);

        console.log(`\n✅ Screenshots Captured: ${ssRes.rows.length}`);
        ssRes.rows.forEach(s => {
            console.log(`   ${s.captured_at} - ${s.image_url}`);
        });

        console.log("\n=== END STATUS CHECK ===");
    } catch (err) {
        console.error("Error:", err.message);
    } finally {
        process.exit();
    }
};

checkStatus();
