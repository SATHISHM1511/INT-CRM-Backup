// models/timelog.model.js
import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const TimeLog = sequelize.define("TimeLog", {
  log_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  employee_id: { type: DataTypes.INTEGER, allowNull: false },
  employee_name: { type: DataTypes.STRING },
  login_time: { type: DataTypes.DATE },
  logout_time: { type: DataTypes.DATE },
  source: { type: DataTypes.STRING, defaultValue: "api" },
  late_minutes: { type: DataTypes.INTEGER, defaultValue: 0 },
  status: { type: DataTypes.STRING, defaultValue: "On Time" },
  total_hours: { type: DataTypes.DECIMAL(5, 2) },
  work_type: { type: DataTypes.STRING }
}, {
  tableName: "time_logs",
  timestamps: true,
  createdAt: "created_at",
  updatedAt: "updated_at"
});

export default TimeLog;
