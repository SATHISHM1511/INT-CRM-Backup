# Invoice PDF Fixes

## Changes

1.  **Rendering Fixes**
    *   Enforced `doc.fillColor("black")` before rendering the **Payment Details** section to prevent text from appearing faded/gray.
    *   Improved text sharpness by resetting styles explicitly.

2.  **Data Accuracy**
    *   Removed `N/A` fallback for User Breakdown.
    *   Now defaults to `0` if `admins_count` / `employees_count` is null in the database (handles legacy records gracefully).
    *   Total users logic: `total_users` (from DB) OR `(admins + employees)` calculation.

## Verification
*   **Payment Section**: Should now appear in **Solid Black**, fully readable.
*   **User Breakdown**: Should show numeric values (e.g., "Admins: 0", "Employees: 0") instead of "N/A" for older records, and correct counts for new records.

This ensures the invoice is production-ready and trustworthy.
