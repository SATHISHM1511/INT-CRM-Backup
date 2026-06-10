import pool from "../config/pgPool.js";

// Get Admin Profile
export const getAdminProfile = async (req, res) => {
    try {
        const email = req.user.email;

        const result = await pool.query(
            "SELECT * FROM admin_profiles WHERE email = $1",
            [email]
        );

        if (result.rows.length > 0) {
            const profile = result.rows[0];

            // PostgreSQL already returns arrays properly
            if (!profile.skills) {
                profile.skills = [];
            }

            return res.json(profile);
        } else {
            return res.json({
                name: req.user.name || req.user.fullName,
                email: req.user.email,
                role: "Admin"
            });
        }
    } catch (err) {
        console.error("Get Admin Profile Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

// Update Admin Profile
export const updateAdminProfile = async (req, res) => {
    try {
        const { name, email, dob, location, phone, skills, photo } = req.body;
        const adminId = req.user.id;

        if (!name || !email) {
            return res.status(400).json({ error: "name and email are required" });
        }

        const cleanEmail = email.trim();
        const cleanDob = dob ? dob.trim() : null;

        // ✅ FIX: Always pass JS array (NOT string)
        const skillsArray = Array.isArray(skills) ? skills : [];

        // Check if profile exists
        const check = await pool.query(
            "SELECT id FROM admin_profiles WHERE email = $1",
            [cleanEmail]
        );

        if (check.rows.length > 0) {
            // UPDATE
            let updateQuery = `
                UPDATE admin_profiles 
                SET name = $1, dob = $2, location = $3, phone = $4, skills = $5, updated_at = NOW()
            `;

            const updateValues = [name, cleanDob, location, phone, skillsArray];
            let paramCount = 6;

            if (photo !== undefined) {
                updateQuery += `, photo = $${paramCount}`;
                updateValues.push(photo);
                paramCount++;
            }

            updateQuery += ` WHERE email = $${paramCount}`;
            updateValues.push(cleanEmail);

            await pool.query(updateQuery, updateValues);

        } else {
            // INSERT
            await pool.query(
                `INSERT INTO admin_profiles
                (admin_id, name, email, dob, location, phone, photo, skills, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
                [
                    adminId,
                    name,
                    cleanEmail,
                    cleanDob,
                    location,
                    phone,
                    photo || null,
                    skillsArray   // ✅ FIX HERE
                ]
            );
        }

        // Real-time emit
        const io = req.app.get("io");
        if (io) {
            io.emit("dashboard-update", {
                type: "user_profile_updated",
                userId: adminId,
                email: cleanEmail,
                photo: photo,
                role: "admin",
                name: name
            });
        }

        res.json({ message: "Admin profile saved successfully", photo });

    } catch (err) {
        console.error("Admin Profile Update Error:", err);
        res.status(500).json({ error: err.message || "Server error" });
    }
};

// Get All Admin Profiles
export const getAllAdminProfiles = async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM admin_profiles ORDER BY name ASC"
        );

        // Ensure skills is always array
        const profiles = result.rows.map(profile => ({
            ...profile,
            skills: profile.skills || []
        }));

        res.json(profiles);

    } catch (err) {
        console.error("Get All Admins Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};