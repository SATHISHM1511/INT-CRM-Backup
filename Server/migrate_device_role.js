
import sequelize from "./config/db.js";

const migrate = async () => {
    try {
        await sequelize.authenticate();
        console.log("Connected to DB");

        await sequelize.query(`
            DO $$ 
            BEGIN 
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employee_device_binding' AND column_name='role') THEN 
                    ALTER TABLE employee_device_binding ADD COLUMN role VARCHAR(50) DEFAULT 'employee'; 
                END IF; 
            END $$;
        `);
        console.log("Migration Successful: Added role column to employee_device_binding");
    } catch (err) {
        console.error("Migration Error:", err);
    } finally {
        process.exit();
    }
};

migrate();
