import EmployeeDeviceBinding from "../models/EmployeeDeviceBinding.model.js";
import Device from "../models/Device.model.js";
import DeviceLoginLog from "../models/DeviceLoginLog.model.js";
import { generateDeviceHash } from "../utils/deviceFingerprint.js";

const verifyDevice = async (req, res, next) => {
    try {
        // If not authenticated, we can't check binding against employee. 
        // Usually this middleware runs AFTER verifyToken (authMiddleware).
        if (!req.user || !req.user.id) {
            return res.status(401).json({ message: "Unauthorized: User not identified for device check." });
        }

        const employeeId = req.user.id;
        const clientFingerprint = req.headers["x-device-fingerprint"] || "";
        const currentHash = generateDeviceHash(req, clientFingerprint);

        // Check if employee has any binding
        const binding = await EmployeeDeviceBinding.findOne({
            where: { employee_id: employeeId, active: true },
            include: [
                { model: Device, as: "Device" } // Assuming generic association name default
            ]
        });

        // If NO binding exists, we might allow it (if it's the registration step)
        // BUT the requirement says "One employee -> ONE device only".
        // If we are strictly enforcing "Access Denied" if not on the bound device:

        // Scenario A: User is fully registered.
        if (binding) {
            const boundFingerprint = binding.Device.fingerprint;

            if (boundFingerprint !== currentHash) {
                // LOG BLOCK
                await DeviceLoginLog.create({
                    employee_id: employeeId,
                    status: "BLOCKED",
                    reason: "Fingerprint mismatch. Access attempted from unknown device.",
                    fingerprint_attempt: currentHash
                });

                return res.status(403).json({
                    error: "Access Denied",
                    message: "This CRM can be accessed only from your assigned company laptop. Please contact IT support."
                });
            }

            // LOG SUCCESS (Optional to log every hit? Maybe only logins? Let's skip for every hit to save DB space)
            // or we can log specifically important actions.
            // For now, we pass.
        }

        // Scenario B: User is NOT registered.
        // We allow them to proceed ONLY if they are hitting the registration endpoint?
        // Actually, middleware usually blocks.
        // But if they are not registered, they see the "Register" UI.
        // So we allow the request to proceed, but the Frontend will check `isRegistered` status via an API?
        // Or we block everything EXCEPT `GET /me` or `POST /register`?

        // For now, let's allow "unbound" users to proceed, so they can reach the UI to register.
        // The Frontend will prompt them.

        next();

    } catch (error) {
        console.error("Device Verification Error:", error);
        return res.status(500).json({ message: "Internal Server Error during Device Check" });
    }
};

export default verifyDevice;
