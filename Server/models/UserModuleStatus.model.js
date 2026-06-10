import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const UserModuleStatus = sequelize.define('UserModuleStatus', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    role: {
        type: DataTypes.ENUM('admin', 'employee'),
        allowNull: false,
    },
    module: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'tasks, attendance, projects, chat, meetings, leave, announcements, eod, documents, devices, help'
    },
    has_unread: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
    },
}, {
    tableName: 'user_module_statuses',
    timestamps: true,
    indexes: [
        {
            unique: true,
            fields: ['user_id', 'role', 'module'],
        },
    ],
});

export default UserModuleStatus;
