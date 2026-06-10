// models/EmployeeLeave.model.js
import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const EmployeeLeave = sequelize.define("EmployeeLeave", {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  employee_id: { type: DataTypes.INTEGER, allowNull: true },
  employee_name: { type: DataTypes.STRING },
  leave_type: { type: DataTypes.STRING },
  leave_hours: { type: DataTypes.FLOAT },
  reason: { type: DataTypes.TEXT },
  leave_date: { type: DataTypes.DATEONLY },
  end_date: { type: DataTypes.DATEONLY },
  comp_off_date: { type: DataTypes.DATEONLY }, // New field for Comp Off
  total_days: { type: DataTypes.FLOAT }, // Supports 0.5 (half-day) and 1 (full day)
  halfday_period: { type: DataTypes.STRING },
  start_time: { type: DataTypes.TIME },
  end_time: { type: DataTypes.TIME },
  status: {
    type: DataTypes.ENUM("PENDING", "APPROVED", "REJECTED"),
    defaultValue: "PENDING",
  },
  approved_by: { type: DataTypes.INTEGER },
  approved_by_name: { type: DataTypes.STRING },
  admin_id: { type: DataTypes.STRING },
  admin_name: { type: DataTypes.STRING },
  company_name: { type: DataTypes.STRING },
  applicant_role: {
    type: DataTypes.STRING,
    defaultValue: "Employee"
  },
  auto_deducted: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  deduction_type: { type: DataTypes.STRING }, // "annual" or "unpaid"
  deduction_amount: { type: DataTypes.FLOAT } // 1 or 0.5
}, {
  tableName: "employee_leaves",
  timestamps: true,
  createdAt: "created_at",
  updatedAt: "updated_at"
});

export default EmployeeLeave;
