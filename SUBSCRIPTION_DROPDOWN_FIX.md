# Subscription Plan Dropdown Fix

## Issue
The "Subscription Plan" dropdown in the **Super Admin > Companies > Add/Remove** section had visibility issues. The options text was white on a white/light system background, making it unreadable.

## Fix Applied
- Modified `CompanyManagement.jsx`.
- Added `className="text-black"` to the `<option>` elements in the Subscription Plan `<select>` dropdown.
- This ensures the text is black and readable when the dropdown is expanded, while keeping the closed state consistent with the dark theme.

## Verification
- Checked `Control Flow/frontend/src/pages/CompanyManagement.jsx`.
- Verified patterns against existing working dropdowns in the same file.

## Status
- **Complete**: The dropdown options are now readable.
