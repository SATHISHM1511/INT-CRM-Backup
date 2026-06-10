// middleware/trialGuard.js
// Blocks API access for companies whose 15-day trial has expired and whose
// plan_status is NOT "ACTIVE" (i.e., they haven't paid yet).
//
// SAFETY RULES:
//  ✔ Only affects companies that have trial_ends_at (new companies)
//  ✔ Old companies (no trial_ends_at) are ALWAYS allowed through
//  ✔ ACTIVE plan companies are ALWAYS allowed through
//  ✔ Attendance, auth, billing, and profile routes are ALWAYS allowed

import pgPool from "../config/pgPool.js";

// DEPLOYMENT DATE – only companies created ON or after this date are subject to trial rules.
const DEPLOYMENT_DATE = new Date("2026-02-24T00:00:00Z");

// Routes ALWAYS allowed even when trial is expired
const ALWAYS_ALLOWED_PREFIXES = [
    "/api/auth",
    "/api/billing",
    "/api/time",              // clock-in / clock-out (attendance must keep working)
    "/api/profile",
    "/api/admin/profile",     // admin profile read/write
    "/api/admin/login",       // admin login
    "/api/notifications",
    "/api/module-status",
    "/api/user",
    "/api/employees/me",
    "/api/report",
    "/api/company-settings",
    "/api/metrics",
    "/api/screenshot",
    "/api/super-admin",
    "/api/help",
    "/api/holidays",          // informational, always allowed
    "/api/eod",               // EOD reports always allowed
    "/api/attendance",        // attendance always allowed
    "/api/device",            // device tracking always allowed
    "/api/upload",            // file upload always allowed
];

export const trialGuard = async (req, res, next) => {
    try {
        // 1. Must have authenticated user (authMiddleware runs first on protected routes)
        const user = req.user;
        if (!user) return next(); // no user → let auth handle it

        // 2. Super admins skip trial checks
        if (user.role === "super_admin") return next();

        // 3. Always-allowed paths skip guard
        const path = req.path || req.url || "";
        const isAlwaysAllowed = ALWAYS_ALLOWED_PREFIXES.some(prefix =>
            req.originalUrl?.startsWith(prefix)
        );
        if (isAlwaysAllowed) return next();

        // 4. Fetch trial status for this company
        const companyName = user.company_name;
        if (!companyName) return next();

        const result = await pgPool.query(
            `SELECT company_created_at, trial_ends_at, plan_status
       FROM admins
       WHERE company_name = $1
       ORDER BY created_at ASC LIMIT 1`,
            [companyName]
        );

        if (result.rows.length === 0) return next(); // no admin record → allow

        const row = result.rows[0];

        // 5. Old companies (no trial_ends_at) → always pass
        if (!row.trial_ends_at) return next();

        // 6. ACTIVE plan → always pass
        if (row.plan_status === "ACTIVE") return next();

        // 7. Check if trial has expired
        const now = new Date();
        const trialEnd = new Date(row.trial_ends_at);
        const isExpired = now > trialEnd;

        if (!isExpired) return next(); // still inside trial window → allow

        // 8. Trial is expired and plan is not ACTIVE → BLOCK
        console.log(`[TrialGuard] Blocked ${req.method} ${req.originalUrl} for company=${companyName} (Trial expired, plan=${row.plan_status})`);
        return res.status(403).json({
            error: "TRIAL_EXPIRED",
            message: "Your 15-day trial has expired. Please upgrade your plan to continue.",
            trial_expired: true
        });

    } catch (err) {
        console.error("[TrialGuard] Error (non-fatal, passing through):", err.message);
        return next(); // on error, be permissive → don't block users
    }
};
