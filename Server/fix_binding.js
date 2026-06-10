
import pgPool from "./config/pgPool.js";

async function fix() {
    console.log("Fixing binding for Emp 1...");
    // 1. Get Device ID for the target fingerprint
    const devRes = await pgPool.query("SELECT id FROM devices WHERE fingerprint LIKE '9b60e%' LIMIT 1");
    if (devRes.rows.length === 0) {
        console.log("Device 9b60e... not found!");
        process.exit(1);
    }
    const targetDevId = devRes.rows[0].id;
    console.log(`Target Device ID: ${targetDevId}`);

    // 2. Update Binding
    await pgPool.query("UPDATE employee_device_binding SET device_id = $1 WHERE employee_id = 1", [targetDevId]);
    console.log("✅ Binding UPDATED successfully.");
    process.exit();
}
fix();
