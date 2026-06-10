import pool from "../config/pgPool.js";
import sendMail from "../utils/sendMail.js";

const runBirthdayLogic = async () => {
    console.log("Running Manual Birthday Logic Test...");

    // 1. Fetch Admin Birthdays
    const adminQuery = `
      SELECT name, email, dob 
      FROM admin_profiles 
      WHERE dob IS NOT NULL 
      AND EXTRACT(MONTH FROM dob) = EXTRACT(MONTH FROM CURRENT_DATE) 
      AND EXTRACT(DAY FROM dob) = EXTRACT(DAY FROM CURRENT_DATE);
    `;

    // 2. Fetch Employee Birthdays
    const empQuery = `
      SELECT name, email, dob 
      FROM employee_profiles 
      WHERE dob IS NOT NULL 
      AND EXTRACT(MONTH FROM dob) = EXTRACT(MONTH FROM CURRENT_DATE) 
      AND EXTRACT(DAY FROM dob) = EXTRACT(DAY FROM CURRENT_DATE);
    `;

    try {
        const [adminRes, empRes] = await Promise.all([
            pool.query(adminQuery),
            pool.query(empQuery)
        ]);

        console.log(`Admin Matches: ${adminRes.rows.length}`);
        console.log(`Employee Matches: ${empRes.rows.length}`);

        // Combine and Dedup
        const allBirthdays = [...adminRes.rows, ...empRes.rows];
        const uniqueBirthdays = [];
        const seenEmails = new Set();

        for (const user of allBirthdays) {
            if (!seenEmails.has(user.email)) {
                uniqueBirthdays.push(user);
                seenEmails.add(user.email);
            }
        }

        console.log(`Found ${uniqueBirthdays.length} unique birthday(s) today.`);

        // Send Emails
        for (const user of uniqueBirthdays) {
            const html = `
          <div style="font-family: Arial, sans-serif; padding:20px; line-height:1.6;">
            <h2 style="color:#333;">🎉 Happy Birthday ${user.name}! 🎉</h2>
            <p>Wishing you joy, success, and a wonderful year ahead.</p>
            <p style="font-weight:bold;">Best wishes from our team ✨</p>
          </div>
        `;

            const text = `
Happy Birthday ${user.name}!
Wishing you joy, success, and a wonderful year ahead.
Best wishes from our team.
`;

            console.log(`Sending email to ${user.email} (CC: ${process.env.ADMIN_EMAIL})...`);

            await sendMail(
                user.email,
                `Happy Birthday 🎉 ${user.name}!`,
                html,
                text,
                process.env.ADMIN_EMAIL // CC Company Email
            );
            console.log(`Sent birthday wish to ${user.email}`);
        }
    } catch (err) {
        console.error("Error in Birthday Cron Test:", err);
    }
    process.exit(0);
};

runBirthdayLogic();
