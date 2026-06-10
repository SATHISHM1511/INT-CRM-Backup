import TimeLog from "../models/timelog.model.js";
import dayjs from "dayjs";
import { Op } from "sequelize";

// DAILY SUMMARY
export const getDailySummary = async (req, res) => {
  try {
    const { employee_id, date } = req.query;

    const day = date || dayjs().format("YYYY-MM-DD");

    const logs = await TimeLog.findAll({
      where: {
        employee_id,
        login_time: {
          [Op.between]: [
            `${day} 00:00:00`,
            `${day} 23:59:59`
          ]
        }
      }
    });

    res.json({ date: day, logs });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// WEEKLY
export const getWeeklySummary = async (req, res) => {
  try {
    const { employee_id, week_start } = req.query;

    const start = dayjs(week_start);
    const end = start.add(6, "day");

    const logs = await TimeLog.findAll({
      where: {
        employee_id,
        login_time: {
          [Op.between]: [
            start.format("YYYY-MM-DD"),
            end.format("YYYY-MM-DD 23:59:59")
          ]
        }
      }
    });

    res.json({
      week_start: start.format("DD-MM-YYYY"),
      week_end: end.format("DD-MM-YYYY"),
      logs
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// MONTHLY
export const getMonthlySummary = async (req, res) => {
  try {
    const { employee_id, month } = req.query;

    const start = dayjs(`${month}-01`);
    const end = start.endOf("month");

    const logs = await TimeLog.findAll({
      where: {
        employee_id,
        login_time: {
          [Op.between]: [
            start.format("YYYY-MM-DD"),
            end.format("YYYY-MM-DD 23:59:59")
          ]
        }
      }
    });

    res.json({
      month: start.format("MMMM YYYY"),
      logs
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
