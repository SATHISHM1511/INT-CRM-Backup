
import sequelize from "./config/db.js";

const migrate = async () => {
    try {
        await sequelize.authenticate();
        console.log("Connected to DB");

        await sequelize.query(`
            DO $$ 
            BEGIN 
                -- Add admin_id column
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employee_device_binding' AND column_name='admin_id') THEN 
                    ALTER TABLE employee_device_binding ADD COLUMN admin_id INTEGER NULL; 
                END IF;

                -- Make employee_id nullable to allow Admin-only records
                ALTER TABLE employee_device_binding ALTER COLUMN employee_id DROP NOT NULL;
            END $$;
        `);
        console.log("Migration Successful: Added admin_id and modified employee_id");
    } catch (err) {
        console.error("Migration Error:", err);
    } finally {
        process.exit();
    }
};

migrate();
