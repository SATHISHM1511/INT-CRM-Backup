import pgPool from "./config/pgPool.js";

const fixDeviceFingerprint = async () => {
    try {
        // Hardcoded Machine ID from Agent Logs (Step 254)
        const actualMachineId = '9b60e12802eb1a6c05eddd46d49201ff83f5a24b92e8912855662ca1601ce1e5';
        console.log(`Using Agent Machine ID: ${actualMachineId}`);

        // Find Sathish's device
        const result = await pgPool.query(`
            UPDATE devices 
            SET fingerprint = $1
            WHERE id IN (
                SELECT device_id FROM employee_device_binding 
                WHERE employee_id = 1
            )
            RETURNING id, fingerprint
        `, [actualMachineId]);

        if (result.rows.length > 0) {
            console.log(`✅ Updated Device ID ${result.rows[0].id}`);
            console.log(`   New Fingerprint: ${result.rows[0].fingerprint}`);
        } else {
            console.log(`❌ No device found for employee_id = 1`);
        }
    } catch (err) {
        console.error("Error:", err.message);
    } finally {
        process.exit();
    }
};

fixDeviceFingerprint();
