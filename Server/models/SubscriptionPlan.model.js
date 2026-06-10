// models/SubscriptionPlan.model.js
import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const SubscriptionPlan = sequelize.define("SubscriptionPlan", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false, unique: true },
    price_monthly: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    price_yearly: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    features: { type: DataTypes.JSONB, defaultValue: [] },
    max_users: { type: DataTypes.INTEGER, defaultValue: 10 },
    storage_limit_gb: { type: DataTypes.INTEGER, defaultValue: 5 },
    is_popular: { type: DataTypes.BOOLEAN, defaultValue: false },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true }
}, {
    tableName: "subscription_plans",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at"
});

export default SubscriptionPlan;
