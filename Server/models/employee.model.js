// models/employee.model.js
import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Employee = sequelize.define("Employee", {
  employee_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  employee_name: { type: DataTypes.STRING },
  email: { type: DataTypes.STRING, unique: true },
  role: { type: DataTypes.STRING },
  status: { type: DataTypes.STRING, defaultValue: "Permanent" },
  personal_email: { type: DataTypes.STRING },
  website_pass: { type: DataTypes.STRING },
  company_email_password: { type: DataTypes.STRING },
  company_name: { type: DataTypes.STRING },
  standard_daily_hours: { type: DataTypes.INTEGER, defaultValue: 8 }
}, {
  tableName: "employees",
  timestamps: true,
  createdAt: "created_at",
  updatedAt: "updated_at"
});



export default Employee;
