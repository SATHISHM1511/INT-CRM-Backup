CREATE TABLE IF NOT EXISTS eod_reports (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER,
  employee_name VARCHAR(255),
  work_details TEXT,
  start_time VARCHAR(50),
  end_time VARCHAR(50),
  status VARCHAR(50),
  report_date DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMP DEFAULT NOW()
);
