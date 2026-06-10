import pool from "../config/pgPool.js";
import sendMail from "../utils/sendMail.js";

export const updateEmployeeProfile = async (req, res) => {
  try {
    const { name, email, dob, location, skills, phone } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: "name and email are required" });
    }

    const cleanEmail = email.trim();
    const cleanDob = dob ? dob.trim() : null;
    // Ensure skills is a string if it's an array
    const skillsString = Array.isArray(skills) ? JSON.stringify(skills) : skills;

    // Check if profile exists
    const check = await pool.query(
      "SELECT id FROM employee_profiles WHERE email = $1",
      [cleanEmail]
    );

    // Extract photo if present (optional update)
    const { photo } = req.body;

    if (check.rows.length > 0) {
      // Update
      // If photo is provided, update it. If not, keep existing? 
      // User might want to remove photo (send null).
      // Let's assume req.body.photo is sent if changed.
      // If photo is strictly undefined, we might skip updating it? 
      // But user said "Remove Photo" -> send null.
      // So we should update it if it's in the body (even if null).

      let updateQuery = `UPDATE employee_profiles SET name = $1, dob = $2, location = $3, skills = $4, phone = $5, updated_at = NOW()`;
      const updateValues = [name, cleanDob, location, skillsString, phone];
      let paramCount = 6;

      if (photo !== undefined) {
        updateQuery += `, photo = $${paramCount}`;
        updateValues.push(photo);
        paramCount++;
      }

      updateQuery += ` WHERE email = $${paramCount}`; // Email is last param
      updateValues.push(cleanEmail);

      await pool.query(updateQuery, updateValues);

    } else {
      // Insert
      await pool.query(
        `INSERT INTO employee_profiles (name, email, dob, location, skills, phone, photo, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
        [name, cleanEmail, cleanDob, location, skillsString, phone, photo || null]
      );
    }

    // Birthday check
    const today = new Date().toISOString().slice(5, 10);
    const birth = cleanDob ? cleanDob.slice(5, 10) : "";

    if (cleanDob && today === birth) {
      const htmlContent = `
    <div style="padding: 10px; font-family: Arial; line-height: 1.6;">
      <h2 style="margin-bottom: 8px;">🎉 Happy Birthday ${name}! 🎉</h2>
      <p>Wishing you joy, success, and a wonderful year ahead.</p>
      <p>Best wishes from our team ✨</p>
    </div>
  `;

      const textContent = `Happy Birthday ${name}!
Wishing you joy, success, and a wonderful year ahead.
Best wishes from our team.`;

      await sendMail(
        cleanEmail,
        `Happy Birthday 🎉 ${name}!`,
        htmlContent,
        textContent
      );

      return res.json({ message: "Profile saved & Birthday Email SENT 🎉" });
    }


    // EMIT REAL-TIME UPDATE
    const io = req.app.get("io");
    if (io) {
      io.emit("dashboard-update", {
        type: "user_profile_updated",
        userId: req.user.id,
        email: cleanEmail,
        photo: photo,
        role: "employee",
        name: name
      });
    }

    res.json({ message: "Profile saved successfully", photo });

  } catch (err) {
    console.error("Profile Update Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};
