import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const DeviceLoginLog = sequelize.define("DeviceLoginLog", {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    employee_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    device_id: {
        type: DataTypes.INTEGER,
        allowNull: true, // Could be null if device is not found/registered yet
    },
    status: {
        type: DataTypes.STRING, // SUCCESS, BLOCKED
        allowNull: false,
    },
    reason: {
        type: DataTypes.STRING,
    },
    fingerprint_attempt: {
        type: DataTypes.STRING,
    }
}, {
    tableName: "device_login_logs",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false, // No update necessary for logs
});

export default DeviceLoginLog;
