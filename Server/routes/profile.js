import express from "express";
import EmployeeProfile from "../models/EmployeeProfile.model.js";
import { updateEmployeeProfile } from "../controllers/profileController.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

/* ===========================================
   1) UPDATE PROFILE (name, email, dob, location, skills)
   =========================================== */
router.post("/update", authMiddleware, updateEmployeeProfile);

/* ===========================================
   2) GET MY PROFILE
   =========================================== */
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const email = req.user.email;
    const profile = await EmployeeProfile.findOne({ where: { email } });

    if (!profile) {
      // Return basic info from token/user if profile doesn't exist yet
      return res.json({
        name: req.user.name || req.user.fullName,
        email: email,
        role: req.user.role,
        skills: [], // Default empty
        location: ""
      });
    }

    // Parse skills if it's a JSON string
    let skills = [];
    try {
      skills = profile.skills ? JSON.parse(profile.skills) : [];
    } catch (e) {
      skills = profile.skills ? profile.skills.split(',') : [];
    }

    res.json({
      ...profile.toJSON(),
      skills // Return parsed skills
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ===========================================
   3) Create OR Update using employee_id (Legacy/Admin?)
   =========================================== */
router.post("/:employee_id", async (req, res) => {
  try {
    const { employee_id } = req.params;

    const existing = await EmployeeProfile.findOne({ where: { employee_id } });

    if (existing) {
      await existing.update(req.body);
      return res.json({ message: "Profile Updated", profile: existing });
    }

    const newProfile = await EmployeeProfile.create({
      employee_id,
      ...req.body,
    });

    res.json({ message: "Profile Created", profile: newProfile });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ===========================================
   4) Get Profile by employee_id
   =========================================== */
router.get("/:employee_id", async (req, res) => {
  try {
    const profile = await EmployeeProfile.findOne({
      where: { employee_id: req.params.employee_id },
    });

    if (!profile)
      return res.status(404).json({ message: "Profile not found" });

    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
