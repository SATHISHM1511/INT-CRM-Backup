
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

import pool from "../config/pgPool.js";

const migrate = async () => {
    try {
        console.log("Checking tasks table for new columns...");

        const addColumn = async (colName, colType) => {
            const checkRes = await pool.query(`
                SELECT column_name 
                FROM information_schema.columns 
                WHERE table_name='tasks' AND column_name=$1
            `, [colName]);

            if (checkRes.rows.length === 0) {
                console.log(`Adding ${colName} column...`);
                await pool.query(`ALTER TABLE tasks ADD COLUMN ${colName} ${colType}`);
                console.log(`✅ ${colName} added.`);
            } else {
                console.log(`ℹ️ ${colName} already exists.`);
            }
        };

        await addColumn('is_priority', 'BOOLEAN DEFAULT FALSE');
        await addColumn('assigned_by', 'TEXT');
        await addColumn('assigned_to', 'JSONB'); // To store list of assignees for display

        console.log("Migration complete.");
        process.exit(0);
    } catch (e) {
        console.error("Migration failed:", e);
        process.exit(1);
    }
};

migrate();
