
import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const HelpRequestReply = sequelize.define("HelpRequestReply", {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
    },
    request_id: {
        type: DataTypes.UUID, // Matches HelpRequest.id
        allowNull: false,
    },
    sender_id: {
        type: DataTypes.INTEGER, // Can be employee_id or admin_id or arbitrary for super_admin
        allowNull: true,
    },
    sender_role: {
        type: DataTypes.ENUM("employee", "admin", "super_admin"),
        allowNull: false,
    },
    sender_name: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    message: {
        type: DataTypes.TEXT,
        allowNull: false,
    }
}, {
    tableName: "help_request_replies",
    timestamps: true,
});

export default HelpRequestReply;
