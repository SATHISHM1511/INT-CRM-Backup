import Holiday from "../models/holiday.model.js";
import { Op } from "sequelize";

// --- STATIC INDIAN HOLIDAYS DATA (AUTO-GENERATION SOURCE) ---
// In a real prod app, use a library like 'date-holidays' or an external API.
// For this task, we ensure robust data for 2025 & 2026.

// --- CONSTANTS ---
const getNationalHolidaysForYear = (year) => {
    return [
        { name: "New Year's Day", date: `${year}-01-01`, type: "national", year },
        { name: "Republic Day", date: `${year}-01-26`, type: "national", year },
        { name: "Tamil New Year / Dr. Ambedkar Jayanti", date: `${year}-04-14`, type: "national", year },
        { name: "Labour Day", date: `${year}-05-01`, type: "national", year },
        { name: "Independence Day", date: `${year}-08-15`, type: "national", year },
        { name: "Gandhi Jayanti", date: `${year}-10-02`, type: "national", year },
        { name: "Christmas", date: `${year}-12-25`, type: "national", year }
    ];
};

// --- CONTROLLER METHODS ---

export const getHolidays = async (req, res) => {
    try {
        const { year } = req.query;
        const currentYear = parseInt(year) || new Date().getFullYear();

        // 1. Check if National Holidays exist for this year
        const nationalCount = await Holiday.count({
            where: {
                year: currentYear,
                type: 'national'
            }
        });

        // 2. Auto-Seed if missing
        if (nationalCount === 0) {
            console.log(`Auto-seeding National Holidays for ${currentYear}...`);
            const defaults = getNationalHolidaysForYear(currentYear);
            await Holiday.bulkCreate(defaults);
        }

        // 3. Fetch All Holidays (National + Company) for the year
        const holidays = await Holiday.findAll({
            where: {
                year: currentYear,
                [Op.or]: [
                    { type: 'national' },
                    { company_name: req.user.company_name }
                ]
            },
            order: [['date', 'ASC']]
        });

        res.json(holidays);
    } catch (err) {
        console.error("Error fetching holidays:", err);
        res.status(500).json({ message: "Server error fetching holidays" });
    }
};

export const addHoliday = async (req, res) => {
    try {
        const { name, date, type } = req.body;

        if (!name || !date) {
            return res.status(400).json({ message: "Name and Date are required" });
        }

        const year = new Date(date).getFullYear();

        const newHoliday = await Holiday.create({
            name,
            date,
            type: type || "company", // Default to company
            year,
            company_name: req.user.company_name,
            created_by: req.user ? req.user.id : null
        });

        res.status(201).json(newHoliday);
    } catch (err) {
        console.error("Error adding holiday:", err);
        res.status(500).json({ message: "Server error adding holiday" });
    }
};

export const deleteHoliday = async (req, res) => {
    try {
        const { id } = req.params;

        const holiday = await Holiday.findByPk(id);

        if (!holiday) {
            return res.status(404).json({ message: "Holiday not found" });
        }

        // Check if trying to delete a national holiday
        if (holiday.type === 'national') {
            return res.status(400).json({ message: "Cannot delete National Holidays." });
        }

        await holiday.destroy();
        res.json({ message: "Holiday deleted successfully" });
    } catch (err) {
        console.error("Error deleting holiday:", err);
        res.status(500).json({ message: "Server error deleting holiday" });
    }
};
