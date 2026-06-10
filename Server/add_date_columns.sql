-- Script to add start_date and deadline columns to projects table
-- Run this in your PostgreSQL database

ALTER TABLE projects 
ADD COLUMN IF NOT EXISTS start_date DATE,
ADD COLUMN IF NOT EXISTS deadline DATE;

-- Verify the columns were added
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'projects' 
AND column_name IN ('start_date', 'deadline');
