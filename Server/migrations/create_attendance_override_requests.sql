-- Create attendance override requests table
CREATE TABLE IF NOT EXISTS attendance_override_requests (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL,
  employee_name VARCHAR(255) NOT NULL,
  company_name VARCHAR(255) NOT NULL,
  date DATE NOT NULL,
  reason TEXT,
  status VARCHAR(20) DEFAULT 'PENDING', -- PENDING, APPROVED, REJECTED
  requested_at TIMESTAMP DEFAULT NOW(),
  reviewed_by INTEGER,
  reviewed_by_name VARCHAR(255),
  reviewed_at TIMESTAMP,
  CONSTRAINT fk_employee FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON DELETE CASCADE,
  CONSTRAINT unique_request UNIQUE (employee_id, date, status)
);

-- Create index for faster queries
CREATE INDEX idx_override_company_status ON attendance_override_requests(company_name, status);
CREATE INDEX idx_override_employee_date ON attendance_override_requests(employee_id, date);
