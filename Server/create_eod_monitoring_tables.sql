
CREATE TABLE IF NOT EXISTS screenshot_schedule (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER,
    employee_name VARCHAR(255),
    employee_email VARCHAR(255),
    scheduled_time TIMESTAMP NOT NULL,
    schedule_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(50) DEFAULT 'pending', -- pending, captured, missed
    image_url TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_screenshot_schedule_date ON screenshot_schedule(schedule_date);
CREATE INDEX IF NOT EXISTS idx_screenshot_schedule_employee ON screenshot_schedule(employee_email);

CREATE TABLE IF NOT EXISTS cmr_reports (
    id SERIAL PRIMARY KEY,
    report_date DATE NOT NULL UNIQUE,
    total_expected INTEGER DEFAULT 0,
    total_captured INTEGER DEFAULT 0,
    total_missed INTEGER DEFAULT 0,
    compliance_percentage DECIMAL(5,2) DEFAULT 0.00,
    details_json JSONB, -- Stores per-employee breakdown snapshot
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cmr_reports_date ON cmr_reports(report_date);
