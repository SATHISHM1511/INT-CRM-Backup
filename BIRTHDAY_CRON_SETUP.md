# Birthday Automation Setup

## Overview
A daily cron job has been implemented to send birthday notifications to `nex@skandax.nexus`.

## Deployment Details
- **File**: `Server/cron/birthdayCron.js`
- **Schedule**: Daily at 9:00 AM (`0 9 * * *`)
- **Recipient**: `nex@skandax.nexus`
- **Tables Queried**: 
  - `admin_profiles`
  - `employee_profiles`
- **Logic**:
  - Matches `EXTRACT(MONTH)` and `EXTRACT(DAY)` with current date.
  - Dedupes users by email.
  - Appends `Admin` or `Employee` role to the notification.

## Email Content
The email sent to `nex` includes:
- **Subject**: Birthday 🎂: [Name] ([Role])
- **Body**:
  - Name
  - Role
  - Email
  - Birthday Message ("Wishing you joy...")

## Verification
- The CRM Backend (`npm start`) has been restarted to apply the cron schedule change.
