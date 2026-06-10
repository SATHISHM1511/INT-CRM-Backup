
import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const HelpRequest = sequelize.define("HelpRequest", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    category: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    subject: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    message: {
        type: DataTypes.TEXT,
        allowNull: false,
    },
    attachmentPath: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    status: {
        type: DataTypes.ENUM("Pending", "In Progress", "Resolved"),
        defaultValue: "Pending",
    },
    employee_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'employees',
            key: 'employee_id'
        }
    },
    admin_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    employee_name: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    email: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    source: {
        type: DataTypes.STRING,
        defaultValue: "internal", // "internal" or "login_page"
    },
    company_name: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    priority: {
        type: DataTypes.STRING,
        defaultValue: "Medium",
    },
    last_message_at: {
        type: DataTypes.DATE,
        allowNull: true,
    },
    unread_by_admin: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
    },
    unread_by_employee: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
    }
}, {
    tableName: "help_requests",
    freezeTableName: true,
    timestamps: true,
});

export default HelpRequest;
