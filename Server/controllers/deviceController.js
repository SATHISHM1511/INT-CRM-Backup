import Device from "../models/Device.model.js";
import EmployeeDeviceBinding from "../models/EmployeeDeviceBinding.model.js";
import DeviceLoginLog from "../models/DeviceLoginLog.model.js";
import Employee from "../models/employee.model.js";
import { generateDeviceHash, getDeviceInfo } from "../utils/deviceFingerprint.js";
import bcrypt from "bcryptjs";
import pgPool from "../config/pgPool.js";
import sequelize from "../config/db.js"; // Needed for transactions
import fs from "fs";
import { notifyCompanyAdmins } from "./moduleStatusController.js";


// GET /api/device/status
export const getDeviceStatus = async (req, res) => {
    try {
        console.log("--> GET /api/device/status hit");
        const userId = req.user.id;
        const userRole = req.user.role;
        const clientFingerprint = req.headers["x-device-fingerprint"] || "";
        console.log("User:", userId, "Role:", userRole, "ClientFP:", clientFingerprint);

        const currentHash = generateDeviceHash(req, clientFingerprint);
        console.log("Generated Hash:", currentHash);

        const whereClause = { active: true };
        if (userRole === 'admin') {
            whereClause.admin_id = userId;
        } else {
            whereClause.employee_id = userId;
        }

        const binding = await EmployeeDeviceBinding.findOne({
            where: whereClause,
            include: [Device]
        });

        if (!binding) {
            return res.json({
                isRegistered: false,
                currentDevice: getDeviceInfo(req),
                message: "No device registered."
            });
        }

        const isMatch = binding.Device.fingerprint === currentHash;

        return res.json({
            isRegistered: true,
            isCurrentDevice: isMatch,
            device: binding.Device,
            matchStatus: isMatch ? "MATCH" : "MISMATCH"
        });

    } catch (error) {
        console.error("Get Device Status Error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// POST /api/device/register
export const registerDevice = async (req, res) => {
    const logFile = "mode_debug_device.log";
    const log = (msg) => {
        try {
            const timestamp = new Date().toISOString();
            fs.appendFileSync(logFile, `[${timestamp}] ${msg}\n`);
        } catch (e) { /* ignore */ }
    };

    const t = await sequelize.transaction();

    try {
        log("=== DEVICE REGISTER API HIT (STRICT MODE v2 HARD SPLIT) ===");

        if (!req.body.password) {
            await t.rollback();
            return res.status(400).json({ message: "Password required" });
        }

        if (!req.user || !req.user.id) {
            await t.rollback();
            return res.status(401).json({ message: "Unauthorized: User not identified" });
        }

        const userId = req.user.id;
        const userEmail = req.user.email;
        const userRole = req.user.role;
        const clientFingerprint = req.headers["x-device-fingerprint"] || "";

        log(`User: ${userId}, Role: ${userRole}, Email: ${userEmail}`);

        // ==========================================
        // ADMIN FLOW
        // ==========================================
        if (userRole === 'admin') {
            log("--> Entering ADMIN Flow");

            const adminRes = await pgPool.query(
                "SELECT password FROM admins WHERE id = $1",
                [userId]
            );

            if (adminRes.rows.length === 0) {
                await t.rollback();
                return res.status(404).json({ message: "Admin account not found" });
            }

            const storedHash = adminRes.rows[0].password;
            if (!storedHash) {
                await t.rollback();
                return res.status(400).json({ message: "Admin password not set" });
            }

            const isMatch = await bcrypt.compare(req.body.password, storedHash);
            if (!isMatch) {
                await t.rollback();
                log("❌ Admin Password Mismatch");
                return res.status(400).json({ message: "Invalid password confirmation" });
            }

            log("✅ Admin Password Verified");

            const hash = generateDeviceHash(req, clientFingerprint);
            const info = getDeviceInfo(req);

            let [device, created] = await Device.findOrCreate({
                where: { fingerprint: hash },
                defaults: {
                    fingerprint: hash,
                    os: info.os || 'Unknown',
                    device_type: "Desktop",
                    is_trusted: true,
                    last_seen: new Date()
                },
                transaction: t
            });

            if (!created) {
                device.last_seen = new Date();
                await device.save({ transaction: t });
            }

            // Bind Admin to Device 
            try {
                const existingBinding = await EmployeeDeviceBinding.findOne({
                    where: { admin_id: userId },
                    transaction: t
                });

                if (existingBinding) {
                    if (existingBinding.device_id !== device.id) {
                        existingBinding.device_id = device.id;
                        existingBinding.active = true;
                        existingBinding.role = 'admin'; // Update role just in case
                        await existingBinding.save({ transaction: t });
                    }
                } else {
                    await EmployeeDeviceBinding.create({
                        admin_id: userId,
                        device_id: device.id,
                        active: true,
                        role: 'admin',
                        employee_id: null
                    }, { transaction: t });
                }
            } catch (bindErr) {
                log(`⚠️ Admin Binding Warning: ${bindErr.message}`);
                console.error("Binding Err:", bindErr);
            }

            // Skip DeviceLoginLog for Admin as it requires employee_id
            /* 
            await DeviceLoginLog.create({
                employee_id: null, 
                device_id: device.id,
                status: "SUCCESS",
                reason: "Admin Device Registered",
                fingerprint_attempt: hash
            }, { transaction: t });
            */

            await t.commit();
            log("✅ Admin Registration Complete");

            return res.status(201).json({
                success: true,
                message: "Device registered successfully.",
                status: "DEVICE_REGISTERED",
                deviceTrusted: true,
                onboarded: true,
                device: { id: device.id, fingerprint: device.fingerprint, is_trusted: true }
            });
        }

        // ==========================================
        // EMPLOYEE FLOW
        // ==========================================
        if (userRole === 'employee') {
            log("--> Entering EMPLOYEE Flow");

            if (!userEmail) {
                await t.rollback();
                return res.status(401).json({ message: "User email missing" });
            }

            const onboardRes = await pgPool.query(
                "SELECT website_pass, onboarded FROM employee_onboard WHERE email = $1",
                [userEmail]
            );

            if (onboardRes.rows.length === 0) {
                await t.rollback();
                return res.status(400).json({ message: "Invalid password confirmation" });
            }

            const row = onboardRes.rows[0];
            const storedPass = row.website_pass;

            if (req.body.password !== storedPass) {
                await t.rollback();
                log("❌ Employee Password Mismatch");
                return res.status(400).json({ message: "Invalid password confirmation" });
            }

            log("✅ Employee Password Verified");

            const hash = generateDeviceHash(req, clientFingerprint);
            const info = getDeviceInfo(req);

            let [device, created] = await Device.findOrCreate({
                where: { fingerprint: hash },
                defaults: {
                    fingerprint: hash,
                    os: info.os || 'Unknown',
                    device_type: "Desktop",
                    is_trusted: true,
                    last_seen: new Date()
                },
                transaction: t
            });

            if (!created) {
                device.last_seen = new Date();
                await device.save({ transaction: t });
            }

            const existingBinding = await EmployeeDeviceBinding.findOne({
                where: { employee_id: userId },
                transaction: t
            });

            if (existingBinding) {
                if (existingBinding.device_id !== device.id) {
                    existingBinding.device_id = device.id;
                    existingBinding.active = true;
                    existingBinding.role = 'employee';
                    await existingBinding.save({ transaction: t });
                }
            } else {
                await EmployeeDeviceBinding.create({
                    employee_id: userId,
                    device_id: device.id,
                    active: true,
                    role: 'employee',
                    admin_id: null
                }, { transaction: t });
            }

            await pgPool.query(
                "UPDATE employee_onboard SET onboarded = TRUE WHERE email = $1",
                [userEmail]
            );

            await DeviceLoginLog.create({
                employee_id: userId,
                device_id: device.id,
                status: "SUCCESS",
                reason: "Employee Device Registered",
                fingerprint_attempt: hash
            }, { transaction: t });

            await t.commit();
            log("✅ Employee Registration Complete");

            // RED DOT: Notify Company Admins
            const companyName = req.user.company_name; // Need to ensure this is available in req.user
            if (companyName) {
                // We can't await this if we want to return fast, but we should await it to ensure delivery
                // Actually, notifyCompanyAdmins handles errors internally.
                // We need to fetch company_name. req.user should have it.
                notifyCompanyAdmins(companyName, 'devices', userId).catch(err => console.error("Device Red Dot Error", err));
            }


            return res.status(201).json({
                success: true,
                message: "Device registered successfully.",
                status: "DEVICE_REGISTERED",
                deviceTrusted: true,
                onboarded: true,
                device: { id: device.id, fingerprint: device.fingerprint, is_trusted: true }
            });
        }

        await t.rollback();
        return res.status(403).json({ message: "Role not authorized" });

    } catch (err) {
        await t.rollback();
        log(`🔥 REGISTER ERROR: ${err.message}`);
        console.error("Device Register Error:", err);
        return res.status(500).json({ message: "Server error during registration" });
    }
};

// GET /api/device/list (Admin Only)
export const getDevices = async (req, res) => {
    try {
        const { page = 1, limit = 10, search = "", role = "ALL" } = req.query;
        const offset = (page - 1) * limit;
        const companyName = req.user.company_name;

        if (req.user.role !== 'admin' || !companyName) {
            return res.status(403).json({ message: "Access denied" });
        }

        import("../models/Admin.model.js").then(async (AdminImport) => {
            const AdminModel = AdminImport.default;

            // Build Where Clause
            let whereClause = {};

            if (role === 'Admin') {
                whereClause.role = 'admin';
            } else if (role === 'Employee') {
                whereClause.role = 'employee';
            }

            // We need advanced querying here.
            // Since we need to join EITHER Employee OR Admin based on role or row,
            // strict Include might be tricky if we want ALL rows.
            // Using Left Outer Joins on both?

            const { count, rows } = await EmployeeDeviceBinding.findAndCountAll({
                where: whereClause,
                include: [
                    {
                        model: Employee,
                        attributes: ['employee_name', 'company_name', 'email'],
                        required: false // Left join
                    },
                    {
                        model: AdminModel,
                        attributes: ['name', 'company_name', 'email'],
                        required: false // Left join
                    },
                    {
                        model: Device,
                        required: true
                    }
                ],
                limit: parseInt(limit),
                offset: parseInt(offset),
                order: [['created_at', 'DESC']]
            });

            // Filter by Company Name and Search manually/in-memory if complex
            // Or add to where clause. 
            // For Employees: Company is in Employee table.
            // For Admins: Company is in Admin table.

            const filteredRows = rows.filter(b => {
                const empCompany = b.Employee?.company_name;
                const admCompany = b.Admin?.company_name;
                const targetCompany = empCompany || admCompany;

                if (targetCompany !== companyName) return false;

                if (search) {
                    const name = b.Employee?.employee_name || b.Admin?.name || "";
                    const devId = b.Device?.fingerprint || "";
                    return name.toLowerCase().includes(search.toLowerCase()) || devId.toLowerCase().includes(search.toLowerCase());
                }
                return true;
            });

            // Re-pagination logic might be needed if filtering happens in memory, 
            // but for now let's return what we found combined with DB limit. 
            // Ideal is DB level filtering but dynamic association logic is complex in one query.

            // Fetch photos from PostgreSQL profile tables
            const data = await Promise.all(filteredRows.map(async (b) => {
                let photo = null;
                const userEmail = b.Employee?.email || b.Admin?.email;

                if (userEmail) {
                    try {
                        if (b.role === 'admin') {
                            const photoRes = await pgPool.query(
                                'SELECT photo FROM admin_profiles WHERE LOWER(email) = LOWER($1)',
                                [userEmail]
                            );
                            photo = photoRes.rows[0]?.photo || null;
                        } else {
                            const photoRes = await pgPool.query(
                                'SELECT photo FROM employee_profiles WHERE LOWER(email) = LOWER($1)',
                                [userEmail]
                            );
                            photo = photoRes.rows[0]?.photo || null;
                        }
                    } catch (err) {
                        console.error('Error fetching photo:', err);
                    }
                }

                return {
                    id: b.Device.id,
                    binding_id: b.id,
                    user_name: b.role === 'admin' ? (b.Admin?.name || 'Admin') : (b.Employee?.employee_name || 'Unknown'),
                    photo: photo,
                    device_id: b.Device.fingerprint,
                    os: b.Device.os,
                    device_type: b.Device.device_type,
                    created_at: b.created_at,
                    role: b.role === 'admin' ? 'Admin' : 'Employee'
                };
            }));

            return res.json({
                devices: data,
                total: filteredRows.length, // Approximation if filtering happened
                page: parseInt(page),
                pages: Math.ceil(filteredRows.length / limit)
            });
        });

    } catch (error) {
        console.error("Get Devices Error:", error);
        return res.status(500).json({ message: "Server error" });
    }
};

// DELETE /api/device/:id (Admin Only)
export const deleteDevice = async (req, res) => {
    const { id } = req.params; // Device ID (PK of devices table)
    const t = await sequelize.transaction();

    try {
        const companyName = req.user.company_name;
        if (req.user.role !== 'admin' || !companyName) {
            await t.rollback();
            return res.status(403).json({ message: "Access denied" });
        }

        // 1. Verify Device belongs to an employee OR admin of this company
        // We need to check both relationships.

        await import("../models/Admin.model.js").then(async (AdminImport) => {
            const AdminModel = AdminImport.default;

            const binding = await EmployeeDeviceBinding.findOne({
                where: { device_id: id },
                include: [
                    {
                        model: Employee,
                        attributes: ['company_name'],
                        required: false
                    },
                    {
                        model: AdminModel,
                        attributes: ['company_name'],
                        required: false
                    }
                ],
                transaction: t
            });

            if (!binding) {
                await t.rollback();
                return res.status(404).json({ message: "Device not found." });
            }

            // Check Company Match
            const deviceCompany = binding.Employee?.company_name || binding.Admin?.company_name;

            if (deviceCompany !== companyName) {
                await t.rollback();
                return res.status(404).json({ message: "Device not found or not belonging to your company." });
            }

            // 2. Perform Clean Delete from 3 Tables
            // A. device_login_logs
            await DeviceLoginLog.destroy({
                where: { device_id: id },
                transaction: t
            });

            // B. employee_device_binding
            await binding.destroy({ transaction: t });

            // C. devices
            await Device.destroy({
                where: { id: id },
                transaction: t
            });

            await t.commit();
            return res.json({ message: "Device deleted successfully." });
        });

    } catch (error) {
        await t.rollback();
        console.error("Delete Device Error:", error);
        return res.status(500).json({ message: "Server error during deletion." });
    }
};
