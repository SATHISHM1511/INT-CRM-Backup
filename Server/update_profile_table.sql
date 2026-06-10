ALTER TABLE employee_profiles ADD COLUMN IF NOT EXISTS location VARCHAR(255);
ALTER TABLE employee_profiles ADD COLUMN IF NOT EXISTS skills TEXT; -- Storing as comma-separated or JSON string
