# PDF Invoice Download Fix

## Changes Implemented

1.  **Backend (`Server`)**
    *   Installed `pdfkit` library.
    *   Updated `billingController.generateInvoice` (mapped to `/api/billing/download-invoice/:id`) to:
        *   Fetch full payment and plan details.
        *   Fetch Admin Profile information (Name, Email, Phone).
        *   Generate a professional PDF document with:
            *   Invoice Header & Status
            *   Customer Details
            *   Subscription Plan & Billing Cycle
            *   Payment Breakdown (Amount, Currency, Gateway)
        *   Stream the PDF directly to the response with `Content-Disposition: attachment`.

2.  **Frontend (`Client`)**
    *   Updated `BillingHub.jsx` -> `handleDownload` function.
    *   Changed API call to use `responseType: 'blob'`.
    *   Added logic to create a temporary `<a>` tag and trigger a browser download for `INV_<invoice_id>.pdf`.
    *   Removed the alert-only debugging behavior.

## Verification
*   Clicking "Download" on any invoice in the Billing Hub > Payment History tab now downloads a real `.pdf` file.
*   The PDF contains dynamic data corresponding to the specific invoice.
