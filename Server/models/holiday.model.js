import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Holiday = sequelize.define("Holiday", {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
    },
    type: {
        type: DataTypes.ENUM("national", "company"),
        defaultValue: "company",
    },
    year: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    company_name: {
        type: DataTypes.STRING,
        allowNull: true
    },
    created_by: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
}, {
    tableName: "holidays",
    timestamps: true,
});

export default Holiday;
