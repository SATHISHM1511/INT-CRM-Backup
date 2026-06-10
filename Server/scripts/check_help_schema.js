import sequelize from "../config/db.js";
import { QueryTypes } from "sequelize";

async function checkSchema() {
    try {
        const columns = await sequelize.query(
            "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'help_requests'",
            { type: QueryTypes.SELECT }
        );
        console.log(JSON.stringify(columns, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

checkSchema();
