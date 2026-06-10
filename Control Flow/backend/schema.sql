
DROP TABLE IF EXISTS support_messages CASCADE;
DROP TABLE IF EXISTS support_tickets CASCADE;
DROP TABLE IF EXISTS system_logs CASCADE;
DROP TABLE IF EXISTS announcements CASCADE;
DROP TABLE IF EXISTS companies CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS settings CASCADE;

CREATE TABLE IF NOT EXISTS super_admin (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS companies (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    industry VARCHAR(100),
    domain VARCHAR(100),
    status VARCHAR(50) DEFAULT 'Active',
    plan VARCHAR(50) DEFAULT 'Basic',
    users_count INT DEFAULT 0,
    joined_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    role VARCHAR(50) DEFAULT 'Employee', -- 'Admin', 'Employee'
    company VARCHAR(255),
    status VARCHAR(50) DEFAULT 'Active', -- 'Active', 'Suspended', 'Invited'
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS announcements (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    content TEXT,
    audience VARCHAR(50) DEFAULT 'All',
    type VARCHAR(50) DEFAULT 'Info',
    priority VARCHAR(50) DEFAULT 'Medium',
    status VARCHAR(50) DEFAULT 'Published',
    views INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_logs (
    id SERIAL PRIMARY KEY,
    category VARCHAR(50), 
    action_type VARCHAR(100),
    description TEXT,
    actor VARCHAR(100),
    status VARCHAR(50) DEFAULT 'Success',
    severity VARCHAR(20) DEFAULT 'Info',
    timestamp TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_tickets (
    id SERIAL PRIMARY KEY,
    ticket_id VARCHAR(50) UNIQUE NOT NULL,
    subject VARCHAR(255) NOT NULL,
    description TEXT,
    status VARCHAR(50) DEFAULT 'Open',
    priority VARCHAR(50) DEFAULT 'Medium',
    company VARCHAR(255),
    user_email VARCHAR(255),
    assigned_to VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_messages (
    id SERIAL PRIMARY KEY,
    ticket_id VARCHAR(50) REFERENCES support_tickets(ticket_id) ON DELETE CASCADE,
    sender VARCHAR(255),
    message TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
    setting_key VARCHAR(100) PRIMARY KEY,
    setting_value JSONB,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Seed initial settings
INSERT INTO settings (setting_key, setting_value)
VALUES (
    'system_config', 
    '{"systemName": "Nexus Pro Admin", "maintenanceMode": false}'
) ON CONFLICT DO NOTHING;

INSERT INTO settings (setting_key, setting_value)
VALUES (
    'feature_toggles', 
    '[{"id": 1, "name": "Advanced Analytics", "active": true}]'
) ON CONFLICT DO NOTHING;

-- Seed some initial data for testing if empty
INSERT INTO companies (name, email, industry, domain, plan) VALUES 
('Acme Corp', 'admin@acme.com', 'Technology', 'acme.com', 'Enterprise'),
('Globex', 'contact@globex.com', 'Manufacturing', 'globex.com', 'Pro')
ON CONFLICT DO NOTHING;

INSERT INTO users (name, email, role, company, status) VALUES 
('Alice Admin', 'alice@acme.com', 'Admin', 'Acme Corp', 'Active'),
('Bob Worker', 'bob@acme.com', 'Employee', 'Acme Corp', 'Active'),
('Eve Rogue', 'eve@globex.com', 'Admin', 'Globex', 'Suspended')
ON CONFLICT DO NOTHING;

INSERT INTO announcements (title, content, priority, status) VALUES 
('Welcome to Control Flow', 'System initialization complete.', 'High', 'Active'),
('Maintenance Window', 'Scheduled for Sunday 2 AM.', 'Medium', 'Scheduled')
ON CONFLICT DO NOTHING;
