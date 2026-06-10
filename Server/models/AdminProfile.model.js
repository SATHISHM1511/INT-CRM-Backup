import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const AdminProfile = sequelize.define('AdminProfile', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    admin_id: {
        type: DataTypes.INTEGER,
        allowNull: true, // Can be linked to admins table
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    },
    phone: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    dob: {
        type: DataTypes.DATEONLY,
        allowNull: true,
    },
    photo: {
        type: DataTypes.TEXT,
        allowNull: true,
    },
    department: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    location: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    skills: {
        type: DataTypes.TEXT, // Stored as JSON string
        allowNull: true,
    },
    created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    },
    updated_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    },
}, {
    tableName: 'admin_profiles',
    timestamps: false, // We handle created_at/updated_at manually or let DB handle it, but Sequelize defaults are createdAt/updatedAt
});

export default AdminProfile;
