
import { Sequelize } from 'sequelize';

// Database configuration
const sequelize = new Sequelize('Skandax_db', 'postgres', '1234', {
    host: 'localhost',
    dialect: 'postgres',
    port: 1515,
    logging: false
});

async function fixDatabase() {
    try {
        await sequelize.authenticate();
        console.log('✅ Connection has been established successfully.');

        // 1. Check if column exists
        const [results] = await sequelize.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name='help_requests' AND column_name='company_name';
        `);

        if (results.length > 0) {
            console.log("ℹ️  Column 'company_name' already exists in 'help_requests'.");
        } else {
            console.log("⚠️  Column 'company_name' is MISSING. Adding it now...");
            await sequelize.query(`
                ALTER TABLE help_requests 
                ADD COLUMN company_name VARCHAR(255);
            `);
            console.log("✅ Column 'company_name' added successfully via ALTER TABLE.");
        }

    } catch (error) {
        console.error('❌ Database Sync Error:', error.message);
    } finally {
        await sequelize.close();
    }
}

fixDatabase();
