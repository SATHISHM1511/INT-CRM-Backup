import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const EmployeeDeviceBinding = sequelize.define("EmployeeDeviceBinding", {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    employee_id: {
        type: DataTypes.INTEGER,
        allowNull: true, // Allow null for Admin bindings
        unique: true,
    },
    admin_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        unique: true, // One admin -> One device
    },
    device_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: false, // Changed to false to allow multiple employees on same device
    },
    active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
    },
    role: {
        type: DataTypes.STRING,
        defaultValue: 'employee', // 'admin' or 'employee'
    },
}, {
    tableName: "employee_device_binding",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
});

export default EmployeeDeviceBinding;
