
import pool from "./config/pgPool.js";
import { createNotification } from "./utils/notificationHelper.js";
import dotenv from "dotenv";
dotenv.config();

const testNotif = async () => {
    try {
        console.log("Creating test notification...");
        const result = await createNotification({
            title: "Test Task Submitted",
            message: "Task 'Test' submitted.",
            type: "task",
            user: { email: "admin", name: "Admin", id: 1 },
            created_by_name: "Admin"
        });
        console.log("Notification created result:", result);
    } catch (err) {
        console.error("Notification Error:", err);
    } finally {
        pool.end();
    }
};

testNotif();
