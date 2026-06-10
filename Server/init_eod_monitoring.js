import pool from "./config/pgPool.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const run = async () => {
    try {
        const sqlPath = path.join(__dirname, "create_eod_monitoring_tables.sql");
        const sql = fs.readFileSync(sqlPath, "utf8");

        await pool.query(sql);
        console.log("✅ Monitoring tables (screenshot_schedule, cmr_reports) created successfully!");
    } catch (err) {
        console.error("❌ Error creating monitoring tables:", err);
    } finally {
        pool.end();
    }
};

run();
