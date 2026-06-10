
import pgPool from "../config/pgPool.js";

const run = async () => {
    const client = await pgPool.connect();
    try {
        console.log("🔥 Attempting to force add columns...");

        const cols = [
            "ADD COLUMN late_minutes INTEGER DEFAULT 0",
            "ADD COLUMN status VARCHAR(50) DEFAULT 'On Time'",
            "ADD COLUMN total_hours NUMERIC(5, 2)",
            "ADD COLUMN work_type VARCHAR(50)"
        ];

        for (const col of cols) {
            try {
                await client.query(`ALTER TABLE time_logs ${col};`);
                console.log(`✅ Success: ${col}`);
            } catch (err) {
                console.log(`⚠️ Warning/Error for ${col}:`, err.message);
            }
        }

    } catch (err) {
        console.error("❌ Critical Error:", err);
    } finally {
        client.release();
        process.exit();
    }
};

run();
