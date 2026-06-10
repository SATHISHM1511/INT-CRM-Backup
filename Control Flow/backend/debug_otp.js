
const nodemailer = require('nodemailer');
require('dotenv').config();
const pool = require('./config/db');

async function test() {
    try {
        console.log("Testing DB...");
        const res = await pool.query("SELECT * FROM super_admin LIMIT 1");
        console.log("DB User Count:", res.rows.length);

        if (res.rows.length > 0) {
            const email = res.rows[0].email;
            console.log("Found user:", email);

            console.log("Testing Nodemailer Config...");
            console.log("EMAIL_USER env var:", process.env.EMAIL_USER ? "Present" : "Missing");

            const transporter = nodemailer.createTransport({
                host: process.env.SMTP_HOST,
                port: process.env.SMTP_PORT,
                secure: process.env.SMTP_SECURE === 'true',
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS,
                }
            });

            if (!process.env.EMAIL_USER) {
                console.log("[DEV MODE] Env var missing. Correct behavior: Log mock OTP and return success.");
                // This simulates what the route does.
                // It does NOT call transporter.sendMail
            } else {
                console.log("Env var PRESENT. Attempting send...");
                // await transporter.sendMail(...)
            }
        } else {
            console.log("No super_admin users found for testing.");
        }
        process.exit(0);
    } catch (e) {
        console.error("CRASHED:", e);
        process.exit(1);
    }
}
test();
