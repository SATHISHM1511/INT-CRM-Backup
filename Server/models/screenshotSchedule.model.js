import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const ScreenshotSchedule = sequelize.define('ScreenshotSchedule', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    employee_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    scheduled_time: {
        type: DataTypes.DATE,
        allowNull: false
    },
    status: {
        type: DataTypes.ENUM('pending', 'captured', 'failed', 'missed'),
        defaultValue: 'pending'
    },
    image_url: {
        type: DataTypes.STRING,
        allowNull: true
    },
    captured_at: {
        type: DataTypes.DATE,
        allowNull: true
    },
    error_log: {
        type: DataTypes.TEXT,
        allowNull: true
    }
}, {
    tableName: 'screenshot_schedules',
    timestamps: true
});

export default ScreenshotSchedule;
