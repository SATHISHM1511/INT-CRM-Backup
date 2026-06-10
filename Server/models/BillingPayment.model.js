// models/BillingPayment.model.js
import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const BillingPayment = sequelize.define("BillingPayment", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    invoice_id: { type: DataTypes.STRING, allowNull: false, unique: true },
    order_id: { type: DataTypes.STRING, allowNull: true }, // Cashfree order ID
    payment_id: { type: DataTypes.STRING, allowNull: true }, // Cashfree payment ID
    subscription_plan_id: { type: DataTypes.INTEGER, allowNull: true }, // Optional link to plan
    amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    payment_date: { type: DataTypes.DATEONLY, defaultValue: DataTypes.NOW },
    status: { type: DataTypes.ENUM("paid", "pending", "failed"), defaultValue: "pending" },
    payment_method: { type: DataTypes.STRING, defaultValue: "Credit Card" },
    payment_gateway: { type: DataTypes.STRING, defaultValue: "Cashfree" },
    receipt_url: { type: DataTypes.STRING, allowNull: true },
    payment_session_id: { type: DataTypes.STRING, allowNull: true }, // Cashfree session ID for checkout
    admins_count: { type: DataTypes.INTEGER, allowNull: true },
    employees_count: { type: DataTypes.INTEGER, allowNull: true },
    total_users: { type: DataTypes.INTEGER, allowNull: true },
    billing_cycle: { type: DataTypes.STRING, allowNull: true }, // e.g. "monthly", "yearly"
    currency: { type: DataTypes.STRING, defaultValue: "INR" },
    gst_number: { type: DataTypes.STRING, allowNull: true },
    company_name: { type: DataTypes.STRING, allowNull: true }
}, {
    tableName: "billing_payments",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at"
});

export default BillingPayment;
