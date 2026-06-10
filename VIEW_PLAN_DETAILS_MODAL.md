# View Plan Details Modal Implementation

## Changes Implemented

1.  **Renewals Tab Update**
    *   Implemented `View Plan Details` modal functionality.
    *   Added `showDetails` state to control visibility.
    *   Created a responsive, centered modal overlay.

2.  **Modal Content**
    *   **Header**: "Plan Details" with Close (X) icon.
    *   **Plan Info**: Large Plan Name (e.g., Pro), Billing Cycle, and Active Status Badge.
    *   **Features List**: Dynamically renders the list of features associated with the active plan using green check icons.
    *   **Subscription Meta**: Displays Current Cost, Next Billing Date, and Auto-Renewal status in a distinct gray box.
    *   **Footer**: Close button for easy dismissal.

## Verification
*   Go to **Renewals** tab.
*   Click **View Plan Details**.
*   ✅ Modal appears without page reload.
*   ✅ All data matches the "Current Plan" card.
*   ✅ Close button and X icon dismiss the modal.

This provides Admins with a quick, detailed view of their subscription without navigating away.
