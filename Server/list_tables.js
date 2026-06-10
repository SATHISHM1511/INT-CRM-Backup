
import sequelize from "./config/db.js";

async function listTables() {
    try {
        await sequelize.authenticate();
        console.log("DB Connected.");

        const tables = await sequelize.getQueryInterface().showAllSchemas();
        // showAllSchemas might be wrong, getting tables is dialect specific often
        // For postgres:
        const [results, metadata] = await sequelize.query("SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname != 'pg_catalog' AND schemaname != 'information_schema'");

        console.log("Tables in DB:", results.map(r => r.tablename));

        process.exit();
    } catch (error) {
        console.error("Error:", error);
        process.exit(1);
    }
}

listTables();
