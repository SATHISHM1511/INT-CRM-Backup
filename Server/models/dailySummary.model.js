import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const DailySummary = sequelize.define("daily_summary", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  employee_id: { type: DataTypes.INTEGER, allowNull: false },
  date: { type: DataTypes.DATEONLY, allowNull: false },
  total_hours: { type: DataTypes.FLOAT, defaultValue: 0 },
  late_minutes: { type: DataTypes.INTEGER, defaultValue: 0 },
  early_exit_minutes: { type: DataTypes.INTEGER, defaultValue: 0 }
});

export default DailySummary;
