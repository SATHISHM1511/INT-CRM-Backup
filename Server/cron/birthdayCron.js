import cron from "node-cron";
import pool from "../config/pgPool.js";
import sendMail from "../utils/sendMail.js";

export const startBirthdayCron = () => {
  // Run daily at 9:00 AM
  cron.schedule("0 9 * * *", async () => {
    console.log("Running Birthday Cron at 9:00 AM...");

    // 1. Fetch Admin Birthdays
    const adminQuery = `
      SELECT name, email, dob, 'Admin' as role 
      FROM admin_profiles 
      WHERE dob IS NOT NULL 
      AND EXTRACT(MONTH FROM dob) = EXTRACT(MONTH FROM CURRENT_DATE) 
      AND EXTRACT(DAY FROM dob) = EXTRACT(DAY FROM CURRENT_DATE);
    `;

    // 2. Fetch Employee Birthdays
    const empQuery = `
      SELECT name, email, dob, 'Employee' as role 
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

      console.log(`Found ${uniqueBirthdays.length} birthday(s) today.`);

      // Send Emails to nex@skandax.nexus
      for (const user of uniqueBirthdays) {
        const html = `
          <div style="font-family: Arial, sans-serif; padding:20px; line-height:1.6; color: #333;">
            <h2 style="color:#4F46E5;">🎉 Birthday Alert: ${user.name} 🎉</h2>
            <p><strong>Name:</strong> ${user.name}</p>
            <p><strong>Role:</strong> ${user.role}</p>
            <p><strong>Email:</strong> ${user.email}</p>
            <hr style="border: 1px solid #eee; margin: 20px 0;" />
            <h3 style="color:#D97706;">Birthday Message:</h3>
            <p style="font-style: italic; font-size: 1.1em;">
              "Wishing you joy, success, and a wonderful year ahead."
            </p>
            <p style="font-weight:bold;">Best wishes from the ✨</p>
          </div>
        `;

        const text = `
Birthday Alert: ${user.name}
Role: ${user.role}
Email: ${user.email}

Message: "Wishing you joy, success, and a wonderful year ahead."
Best wishes from the System.
`;

        await sendMail(
          "nex@skandax.nexus",
          `Birthday 🎂: ${user.name} (${user.role})`,
          html,
          text
        );
        console.log(`Sent birthday notification for ${user.email} to nex@skandax.nexus`);
      }
    } catch (err) {
      console.error("Error in Birthday Cron:", err);
    }
  });
};
