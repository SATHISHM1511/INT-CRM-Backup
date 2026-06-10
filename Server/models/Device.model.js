import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Device = sequelize.define("Device", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  fingerprint: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  os: {
    type: DataTypes.STRING,
  },
  device_type: {
    type: DataTypes.STRING, // e.g., 'desktop', 'mobile' (though mobile is blocked)
  },
  is_trusted: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
}, {
  tableName: "devices",
  timestamps: true,
  createdAt: "created_at",
  updatedAt: "updated_at",
});

export default Device;
