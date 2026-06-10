// models/CompanySubscription.model.js
import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const CompanySubscription = sequelize.define("CompanySubscription", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    // Since we are single tenant (?), we might just have one row, or key by 'company_id' if multi-tenant exists later.
    // For now, assume single record or keyed by 1.
    current_plan_id: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.ENUM("active", "canceled", "expired", "past_due"), defaultValue: "active" },
    start_date: { type: DataTypes.DATEONLY, defaultValue: DataTypes.NOW },
    next_billing_date: { type: DataTypes.DATEONLY, allowNull: false },
    billing_cycle: { type: DataTypes.ENUM("monthly", "yearly"), defaultValue: "monthly" },
    auto_renew: { type: DataTypes.BOOLEAN, defaultValue: true },
    last_payment_id: { type: DataTypes.INTEGER, allowNull: true },
    company_name: { type: DataTypes.STRING, allowNull: true }
}, {
    tableName: "company_subscriptions",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at"
});

export default CompanySubscription;
