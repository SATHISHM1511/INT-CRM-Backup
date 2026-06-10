const pool = require('../config/db');

const createTables = async () => {
    try {
        console.log('🔄 Initializing Database Tables...');

        // 1. CRM Metrics Log
        await pool.query(`
      CREATE TABLE IF NOT EXISTS crm_metrics_log (
        id SERIAL PRIMARY KEY,
        total_users INT DEFAULT 0,
        active_users INT DEFAULT 0,
        total_companies INT DEFAULT 0,
        storage_usage_gb NUMERIC(10, 2) DEFAULT 0,
        synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        console.log('✅ crm_metrics_log table ready');

        // 2. Global Announcements
        await pool.query(`
      CREATE TABLE IF NOT EXISTS global_announcements (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        type VARCHAR(50) DEFAULT 'info', -- info, warning, alert
        target_audience VARCHAR(50) DEFAULT 'all', -- all, admins, companies
        created_by VARCHAR(255) DEFAULT 'Super Admin',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        console.log('✅ global_announcements table ready');

        // 3. Support Tickets
        await pool.query(`
      CREATE TABLE IF NOT EXISTS support_tickets (
        id SERIAL PRIMARY KEY,
        company_id INT NOT NULL,
        user_id INT NOT NULL,
        subject VARCHAR(255) NOT NULL,
        status VARCHAR(50) DEFAULT 'Open', -- Open, In Progress, Resolved
        priority VARCHAR(50) DEFAULT 'Medium', -- Low, Medium, High
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        console.log('✅ support_tickets table ready');

        // 4. Billing Plans
        await pool.query(`
      CREATE TABLE IF NOT EXISTS billing_plans (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        price VARCHAR(50) NOT NULL,
        currency VARCHAR(10) DEFAULT 'USD',
        features JSONB DEFAULT '[]',
        max_users INT DEFAULT 10,
        max_storage_gb INT DEFAULT 5,
        active_companies INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        console.log('✅ billing_plans table ready');

        // 5. Billing Invoices (Mock Data mainly)
        await pool.query(`
      CREATE TABLE IF NOT EXISTS billing_invoices (
        id SERIAL PRIMARY KEY,
        company_id INT NOT NULL,
        amount NUMERIC(10, 2) NOT NULL,
        status VARCHAR(50) DEFAULT 'Pending', -- Pending, Paid, Overdue
        due_date DATE,
        paid_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        console.log('✅ billing_invoices table ready');

        // 6. Admin Activity Log
        await pool.query(`
      CREATE TABLE IF NOT EXISTS admin_activity_log (
        id SERIAL PRIMARY KEY,
        admin_id INT, -- Nullable if system action
        action VARCHAR(255) NOT NULL,
        target_resource VARCHAR(255),
        details JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        console.log('✅ admin_activity_log table ready');

        console.log('🚀 All tables initialized successfully!');
        process.exit(0);

    } catch (err) {
        console.error('❌ Error initializing database:', err);
        process.exit(1);
    }
};

createTables();
