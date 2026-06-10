import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const EmployeeProfile = sequelize.define(
  "employee_profiles",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },

    employee_id: { type: DataTypes.INTEGER, allowNull: true },
    photo: { type: DataTypes.STRING, allowNull: true },
    phone: { type: DataTypes.STRING, allowNull: true },
    department: { type: DataTypes.STRING, allowNull: true },

    name: { type: DataTypes.STRING, allowNull: true },
    email: { type: DataTypes.STRING, allowNull: true },
    dob: { type: DataTypes.DATEONLY, allowNull: true },
    location: { type: DataTypes.STRING, allowNull: true },
    skills: { type: DataTypes.TEXT, allowNull: true }, // Stored as JSON string or comma-separated

    created_at: { type: DataTypes.DATE, allowNull: true },
    updated_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "employee_profiles",   // ← VERY IMPORTANT
    freezeTableName: true,
    timestamps: false,
  }
);

export default EmployeeProfile;
