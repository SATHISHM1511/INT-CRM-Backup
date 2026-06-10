require('dotenv').config({ path: '.env' });
const { Pool } = require('pg');

const pool = new Pool({
    user: process.env.CRM_DB_USER,
    host: process.env.CRM_DB_HOST,
    database: process.env.CRM_DB_NAME,
    password: process.env.CRM_DB_PASSWORD,
    port: process.env.CRM_DB_PORT,
});

async function checkAndSeed() {
    try {
        console.log(`Connecting to ${process.env.CRM_DB_NAME} at ${process.env.CRM_DB_HOST}:${process.env.CRM_DB_PORT}...`);

        // Check tables
        const tablesRes = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `);
        const tables = tablesRes.rows.map(r => r.table_name);
        console.log('Tables found:', tables);

        const hasAdmins = tables.includes('admins');
        const hasEmployees = tables.includes('employees');

        if (!hasAdmins) {
            console.log('Creating admins table...');
            await pool.query(`
        CREATE TABLE IF NOT EXISTS admins (
          id SERIAL PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          email VARCHAR(255) UNIQUE NOT NULL,
          password VARCHAR(255) NOT NULL,
          role VARCHAR(50) DEFAULT 'Admin',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);
        }

        if (!hasEmployees) {
            console.log('Creating employees table...');
            await pool.query(`
        CREATE TABLE IF NOT EXISTS employees (
          employee_id SERIAL PRIMARY KEY,
          employee_name VARCHAR(255) NOT NULL,
          email VARCHAR(255) UNIQUE NOT NULL,
          password VARCHAR(255) NOT NULL,
          role VARCHAR(50) DEFAULT 'Employee',
          status VARCHAR(50) DEFAULT 'Active',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);
        }

        // Check Counts
        const adminsCount = await pool.query('SELECT COUNT(*) FROM admins');
        console.log('Admins count:', adminsCount.rows[0].count);

        if (parseInt(adminsCount.rows[0].count) === 0) {
            console.log('Seeding admins...');
            await pool.query(`
        INSERT INTO admins (name, email, password, role) VALUES 
        ('Admin User', 'admin@example.com', 'hashedpass', 'Admin'),
        ('Test Admin', 'testadmin@example.com', 'hashedpass', 'Admin');
      `);
        }

        const empCount = await pool.query('SELECT COUNT(*) FROM employees');
        console.log('Employees count:', empCount.rows[0].count);

        if (parseInt(empCount.rows[0].count) === 0) {
            console.log('Seeding employees...');
            await pool.query(`
        INSERT INTO employees (employee_name, email, password, role, status) VALUES 
        ('John Employee', 'john@example.com', 'hashedpass', 'Employee', 'Active'),
        ('Sarah Worker', 'sarah@example.com', 'hashedpass', 'Employee', 'Active');
      `);
        }

        console.log('CRM DB Verification Complete.');
    } catch (err) {
        console.error('Error:', err);
    } finally {
        pool.end();
    }
}

checkAndSeed();
