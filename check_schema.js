
import pgPool from "./Server/config/pgPool.js";

async function checkSchema() {
    try {
        console.log("Checking schema...");

        // Check time_logs columns
        const timeLogsCols = await pgPool.query(`
      SELECT column_name, data_type, character_maximum_length
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE table_name = 'time_logs';
    `);
        console.log("--- time_logs Columns ---");
        console.table(timeLogsCols.rows);

        // Check constraints on time_logs
        const constraints = await pgPool.query(`
        SELECT
            tc.constraint_name, 
            tc.constraint_type, 
            kcu.column_name, 
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name 
        FROM 
            information_schema.table_constraints AS tc 
            JOIN information_schema.key_column_usage AS kcu
              ON tc.constraint_name = kcu.constraint_name
              AND tc.table_schema = kcu.table_schema
            JOIN information_schema.constraint_column_usage AS ccu
              ON ccu.constraint_name = tc.constraint_name
              AND ccu.table_schema = tc.table_schema
        WHERE tc.table_name = 'time_logs';
    `);
        console.log("--- time_logs Constraints ---");
        console.table(constraints.rows);

        // Check employees table ID type
        const empCols = await pgPool.query(`
      SELECT column_name, data_type
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE table_name = 'employees' AND column_name = 'employee_id';
    `);
        console.log("--- employees.employee_id Type ---");
        console.table(empCols.rows);

        // Check admins table ID type
        const adminCols = await pgPool.query(`
      SELECT column_name, data_type
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE table_name = 'admins' AND column_name = 'id';
    `);
        console.log("--- admins.id Type ---");
        console.table(adminCols.rows);

        process.exit(0);
    } catch (err) {
        console.error("Error:", err);
        process.exit(1);
    }
}

checkSchema();
