
import pgPool from "./config/pgPool.js";

async function verifyAllUsers() {
    try {
        console.log("🔍 VERIFYING SCREENSHOT STATUS FOR ALL CLOCKED-IN USERS...");
        const client = await pgPool.connect();

        // 1. Who is Clocked In?
        const activeUsers = await client.query(`
            SELECT t.employee_id, t.employee_name, t.login_time 
            FROM time_logs t 
            WHERE t.logout_time IS NULL
        `);

        if (activeUsers.rowCount === 0) {
            console.log("❌ No users are currently clocked in.");
            process.exit(0);
        }

        console.log(`\n📋 Found ${activeUsers.rowCount} Clocked-In Users:`);

        for (const user of activeUsers.rows) {
            console.log(`\n-----------------------------------------------------------`);
            console.log(`👤 EMP ${user.employee_id}: ${user.employee_name}`);
            console.log(`   🕒 Login Time: ${new Date(user.login_time).toLocaleTimeString()}`);

            // 2. Do they have a Trusted Device?
            const devices = await client.query(`
                SELECT d.fingerprint, d.is_trusted, edb.active
                FROM employee_device_binding edb
                JOIN devices d ON edb.device_id = d.id
                WHERE edb.employee_id = $1
            `, [user.employee_id]);

            if (devices.rowCount === 0) {
                console.log(`   ⚠️ NO TRUSTED DEVICE FOUND! (Screenshots will NOT work)`);
            } else {
                const trusted = devices.rows.filter(d => d.is_trusted);
                if (trusted.length > 0) {
                    console.log(`   ✅ Valid Trusted Device(s): ${trusted.length}`);
                    trusted.forEach(d => console.log(`      - FP: ${d.fingerprint.substring(0, 15)}... (Active)`));
                } else {
                    console.log(`   ⚠️ Devices exist but NONE are marked 'Trusted'.`);
                }
            }

            // 3. Are Screenshots Scheduled?
            const schedules = await client.query(`
                SELECT id, scheduled_time, status 
                FROM screenshot_schedules 
                WHERE employee_id = $1 
                AND scheduled_time >= CURRENT_DATE
                ORDER BY scheduled_time ASC
            `, [user.employee_id]);

            const pending = schedules.rows.filter(s => s.status === 'pending');
            const captured = schedules.rows.filter(s => s.status === 'captured');
            const missed = schedules.rows.filter(s => s.status === 'missed');

            console.log(`   📸 Schedule Status Today:`);
            console.log(`      - ⏳ Pending: ${pending.length}`);
            console.log(`      - ✅ Captured: ${captured.length}`);
            console.log(`      - ❌ Missed: ${missed.length}`);

            if (pending.length > 0) {
                const next = pending.filter(s => new Date(s.scheduled_time) > new Date())[0];
                if (next) console.log(`      - 🔜 Next Screenshot At: ${new Date(next.scheduled_time).toLocaleTimeString()}`);
            } else {
                console.log(`      ⚠️ No future screenshots scheduled (Maybe clocked out or generated poorly?)`);
            }
        }

        console.log(`\n-----------------------------------------------------------`);
        client.release();
        process.exit(0);

    } catch (err) {
        console.error("Error:", err);
        process.exit(1);
    }
}

verifyAllUsers();
