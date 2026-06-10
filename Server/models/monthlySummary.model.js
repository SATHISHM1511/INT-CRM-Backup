import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const MonthlySummary = sequelize.define("monthly_summary", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  employee_id: { type: DataTypes.INTEGER, allowNull: false },
  month: { type: DataTypes.STRING, allowNull: false },
  total_hours: { type: DataTypes.FLOAT, defaultValue: 0 }
});

export default MonthlySummary;
