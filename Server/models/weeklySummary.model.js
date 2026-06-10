import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const WeeklySummary = sequelize.define("weekly_summary", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  employee_id: { type: DataTypes.INTEGER, allowNull: false },
  week_start: { type: DataTypes.DATEONLY, allowNull: false },
  week_end: { type: DataTypes.DATEONLY, allowNull: false },
  total_hours: { type: DataTypes.FLOAT, defaultValue: 0 }
});

export default WeeklySummary;
