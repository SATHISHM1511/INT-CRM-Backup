import ScreenshotSchedule from '../models/screenshotSchedule.model.js';
import { Op } from 'sequelize';

// Generate random time between start and end hour
const getRandomTime = (startHour, endHour) => {
    const date = new Date();
    const hour = Math.floor(Math.random() * (endHour - startHour + 1)) + startHour;
    const minute = Math.floor(Math.random() * 60);
    date.setHours(hour, minute, 0, 0);
    return date;
};

export const getSchedule = async (req, res) => {
    try {
        const { employee_id } = req.user;
        if (!employee_id) return res.status(400).json({ message: "Employee ID required" });

        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        // Fetch pending schedules for today
        const schedules = await ScreenshotSchedule.findAll({
            where: {
                employee_id: employee_id,
                status: 'pending',
                scheduled_time: {
                    [Op.between]: [startOfDay, endOfDay]
                }
            },
            attributes: ['id', 'scheduled_time']
        });

        res.json(schedules);

    } catch (error) {
        console.error("Get Schedule Error:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

export const updateStatus = async (req, res) => {
    try {
        const { id, status, image_url, error_log } = req.body;

        const schedule = await ScreenshotSchedule.findByPk(id);
        if (!schedule) {
            return res.status(404).json({ message: "Schedule not found" });
        }

        schedule.status = status;
        if (image_url) schedule.image_url = image_url;
        if (error_log) schedule.error_log = error_log;
        if (status === 'captured') schedule.captured_at = new Date();

        await schedule.save();

        // Socket Emit
        const io = req.app.get("io");
        if (io) {
            if (status === 'captured') {
                io.to("admins").emit("screenshot:captured", {
                    employeeId: schedule.employee_id,
                    scheduleId: schedule.id,
                    imageUrl: image_url,
                    capturedAt: new Date()
                });
            } else if (status === 'missed') {
                io.to("admins").emit("screenshot:missed", {
                    employeeId: schedule.employee_id,
                    scheduleId: schedule.id
                });
            }
        }

        res.json({ message: "Status updated successfully", schedule });

    } catch (error) {
        console.error("Update Status Error:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};
