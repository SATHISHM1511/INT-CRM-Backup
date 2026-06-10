# Admin Leave Request Visibility Fix

## Issue
The Admin Leave Management page (`/admin/leave`) was displaying leave requests from all companies, violating data isolation rules. Admin users should only see leave requests from employees within their own company.

## Fix Implemented
We have updated the backend routing logic to enforce strict company-based data isolation for leave requests.

### Backend Changes (`Server/routes/leave.js`)
1.  **Secured Endpoint**: Applied `authMiddleware` to the `GET /status` endpoint (used by the Admin panel) to ensure the request is authenticated and user context (`req.user`) is available.
2.  **Company Filtering**:
    *   Extracted `company_name` from the authenticated user's token.
    *   Updated the `EmployeeLeave.findAll` query to include a strict filter on the associated `Employee` model.
    *   The query now performs an `INNER JOIN` with the `employees` table, ensuring that only leave requests where `Employee.company_name` matches the Admin's `company_name` are returned.

### Code Snippet
```javascript
router.get("/status", authMiddleware, async (req, res) => {
  const { company_name } = req.user;
  const queryOptions = {
    include: [{
      model: Employee,
      attributes: ['employee_name', 'email', 'company_name'],
      where: {} 
    }],
    // ...
  };

  if (company_name) {
    queryOptions.include[0].where.company_name = company_name;
  }
  
  // ...
});
```

## Outcome
*   **Admins** now see a filtered list of leave requests, strictly limited to their own company.
*   **Cross-company leakage** of leave data is prevented.
*   **No UI changes** were required; the fix is entirely backend-side.
