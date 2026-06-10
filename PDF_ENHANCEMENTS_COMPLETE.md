# PDF Invoice Visual Enhancement

## Changes Implemented

1.  **Database Upgrade**
    *   Updated `BillingPayment` model to include `admins_count`, `employees_count`, and `total_users` columns.
    *   Updated `createPaymentOrder` to save these counts during invoice creation.

2.  **PDF Generation Upgrade (`downloadInvoice`)**
    *   **Logo Integration**: Integrated company logo from `Client/frontend/public/skandax_logo.png`.
    *   **Date/Time Formatting**: Used `dayjs` to implementation professional `DD/MM/YYYY, hh:mm A` format.
    *   **Status Color Coding**:
        *   Payment Status is now **BOLD** and **Colored** (Green for PAID, Yellow for PENDING, Red for FAILED).
    *   **User Breakdown**: Added a dedicated "User Breakdown" section showing Admin, Employee, and Total User counts dynamically.
    *   **Layout Improvements**: Added divider lines and better spacing for a professional look.

## Verification
*   **Logo**: Appears at top-left (or fallback text if file missing).
*   **Date**: Shows date AND time in 12-hour format.
*   **Colors**: Status uses correct color codes.
*   **Data**: User counts are displayed if available (for new invoices). Old invoices display "N/A" or " - " if data was not captured.

## Note for Test
*   To see the "User Breakdown" fully populated, create a **New** invoice by upgrading/renewing a plan. Existing mock data might show "N/A".
