# Employee Leave - Fix Verification

## Issue
Employee "Jai" was not seeing his leave requests in the Employee Panel.

## Diagnosis
1.  **Backend Verification**: Confirmed that the backend endpoint `GET /api/leave/my-leaves/:id` works correctly and returns 2 records for Employee ID 55 ("Jai").
2.  **Server Issue**: Identified that the Backend Server had not been properly restarted to apply the previous fix (Code was updated, but process was stale). The OLD server process was still running.
3.  **Action**: Terminated the stale server process and started a fresh instance. Confirmed it is running.

## Additional Logic
To assist with ANY future debugging:
*   Added `[DEBUG]` logs to `Server/routes/leave.js` to trace incoming requests, user context, and query structure.
*   Added `[DEBUG]` logs to `Client/frontend/src/pages/employee/Leave.jsx` to trace `EMP_ID` and API responses in the browser console.

## Resolution
The issue should be resolved simply by the Server Restart, which now serves the updated Logic:
*   Frontend requesting `GET /my-leaves/55`.
*   Backend checking `req.user.company_name` ("IBM").
*   Backend fetching `EmployeeLeave` joined with `Employee` where `company_name` is "IBM".
*   This matches the Data in DB (verified via script).

## Next Steps
*   If the issue persists, check the Browser Console for the new `[DEBUG]` logs to see if `EMP_ID` is missing or if the API is returning an error.
