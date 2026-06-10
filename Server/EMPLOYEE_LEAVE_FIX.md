# Employee Leave - Company Data Isolation Fix

## Issue
The Employee Leave Listing (`/employee/leave`) was showing an empty table, and new leave requests were not appearing. This was likely due to a lack of proper association filtering and potential security gaps where the endpoint was publicly accessible.

## Fix Implemented
We have secured and filtered the `GET /my-leaves/:employee_id` endpoint.

### Backend Changes (`Server/routes/leave.js`)
1.  **Secured Endpoint**: Applied `authMiddleware` to the `GET /my-leaves/:employee_id` endpoint.
2.  **Access Control**: Added a strict check to ensure employees can only view their *own* leaves (`req.user.id === req.params.employee_id`).
3.  **Company Isolation**:
    *   Extracted `company_name` from the authenticated user's token.
    *   Updated the query to perform an `INNER JOIN` (via `where` clause in `include`) with the `Employee` model.
    *   The query now mandates that the associated employee record must belong to the same `company_name` as the logged-in user.

### Query Logic
```javascript
const queryOptions = {
  where: { employee_id: employee_id },
  include: [{
    model: Employee,
    attributes: ['employee_name', 'company_name'],
    where: { company_name: req.user.company_name } // Enforces Company Match
  }],
  // ...
};
```

## Outcome
*   **Data Visibility**: Employees can now see their own leave requests.
*   **Security**: Users cannot peek into other employees' data by manipulating the ID in the URL.
*   **Isolation**: Strict company-based filtering is enforced at the database level.
*   **No UI Changes**: The frontend continues to work as is, but now receives the correct data.
