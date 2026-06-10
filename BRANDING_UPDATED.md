# Verification: Dashboard Branding

## Changes Implemented

1.  **Admin & Employee Panel (Client Frontend)**
    *   **Browser Tab Title:** Updated `index.html` to set title to **"Skandax LETA"**.
    *   **Applies To:** All routes (`/admin/*`, `/employee/*`) as no dynamic title overrides were found in layouts.

2.  **Super Admin (Control Flow)**
    *   **Browser Tab Title:** Updated `index.html` to set title to **"LETA - Control Flow"**.
    *   **Dashboard Header:** Added the company logo (`/vite.svg` placeholder) to the header's left section, correctly aligned before the title.

## Status
- **Client Frontend Code:** Updated `index.html`.
- **Control Flow Frontend Code:** Updated `index.html` and `Header.jsx`.
- **Servers:** The frontend dev servers (Client and Control Flow) support HMR (Hot Module Replacement), effectively applying these static changes immediately on refresh. No manual restart is typically required for `index.html` changes in Vite (it usually triggers a full reload).

## Expected Result
- **Admin/Employee Tabs:** Show "Skandax LETA".
- **Super Admin Tab:** Shows "LETA - Control Flow".
- **Super Admin Header:** Displays the logo icon on the top left.
