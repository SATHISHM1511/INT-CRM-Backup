import nodeSchedule from "node-schedule";
import pgPool from "../config/pgPool.js";

// Accept io as argument to avoid circular dependency issues
export const startScreenshotCron = (io) => {
    // Run every minute
    nodeSchedule.scheduleJob("* * * * *", async () => {
        try {
            const now = new Date();

            // 1. Mark old pending as missed (> 30 mins)
            await pgPool.query(`
                UPDATE screenshot_schedules
                SET status = 'missed', "updatedAt" = NOW()
                WHERE status = 'pending' 
                AND scheduled_time < NOW() - INTERVAL '30 minutes'
            `);

            // 2. Fetch actionable schedules
            const res = await pgPool.query(`
                SELECT s.id, s.employee_id, s.scheduled_time 
                FROM screenshot_schedules s
                WHERE s.status = 'pending'
                AND s.scheduled_time <= NOW()
                AND s.scheduled_time > NOW() - INTERVAL '30 minutes'
            `);

            for (const schedule of res.rows) {
                const { id, employee_id } = schedule;

                // 3. CHECK CLOCK-IN STATUS (Using time_logs)
                // Relaxed Check: Just look for ANY open session (logout_time IS NULL)
                // This avoids timezone issues with DATE(login_time) = CURRENT_DATE
                const attendance = await pgPool.query(`
                    SELECT 1 FROM time_logs 
                    WHERE employee_id = $1 
                    AND logout_time IS NULL
                `, [employee_id]);

                if (attendance.rowCount === 0) {
                    // Not clocked in -> DO NOT MARK MISSED YET (Let cleanup handle it)
                    console.log(`[Cron] ⏸ Skipping capture for Emp ${employee_id}, Schedule ${id} (Not clocked in)`);
                } else {
                    // Clocked in -> CHECK AGENT CONNECTION
                    // EMIT CAPTURE COMMAND
                    const empIdKey = String(employee_id);

                    // NEW: Resolve Device Socket via DB Trusted Device Lookup
                    let socketId = null;

                    // 1. Get Trusted Device(s) for this Employee
                    const deviceRes = await pgPool.query(`
                        SELECT d.fingerprint
                        FROM employee_device_binding edb
                        JOIN devices d ON edb.device_id = d.id
                        WHERE edb.employee_id = $1
                        AND edb.active = true
                        AND d.is_trusted = true
                    `, [employee_id]);

                    if (deviceRes.rows.length === 0) {
                        console.log(`[Cron] ⏸ No Trusted Device found for Emp ${empIdKey}. Cannot trigger screenshot.`);
                        continue;
                    }

                    // 2. Check if ANY trusted device is currently connected
                    if (io && io.deviceSockets) {
                        for (const row of deviceRes.rows) {
                            const fp = row.fingerprint.trim();

                            // MANUAL CHECK
                            let found = false;

                            if (io.deviceSockets.has(fp)) {
                                found = true;
                                socketId = io.deviceSockets.get(fp);
                            } else {
                                // Fallback manual iteration to debug
                                for (const [key, sId] of io.deviceSockets.entries()) {
                                    if (key === fp) {
                                        found = true;
                                        socketId = sId;
                                        break;
                                    }
                                }
                            }

                            if (found) {
                                console.log(`[Cron] ✅ Found Active Socket for Device ${fp} (Emp ${empIdKey})`);
                                break;
                            } else {
                                console.log(`[Cron] ❌ Mismatch Detail: Looking for '${fp}'`);
                                console.log(`[Cron] Available Keys:`);
                                for (const key of io.deviceSockets.keys()) {
                                    console.log(`   -> '${key}' (Match? ${key === fp})`);
                                }
                            }
                        }
                    }

                    if (!socketId) {
                        console.log(`[Cron] ⚠️ Trusted Device(s) defined but NOT connected for Emp ${empIdKey}.`);
                        continue;
                    }
                    console.log(`[Cron] ⚡ Triggering CAPTURE for Emp ${empIdKey}, Schedule ${id} on Socket ${socketId}`);

                    io.to(socketId).emit("capture:screenshot", {
                        scheduleId: id,
                        employeeId: employee_id, // Keep original type for Payload if needed
                        timestamp: now
                    });
                }
            }

        } catch (err) {
            console.error("Screenshot Cron Error:", err);
        }
    });

    console.log("✔ Screenshot Cron Started");
};
