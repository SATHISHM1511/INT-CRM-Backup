import TimeLog from "../models/timelog.model.js";
import DailySummary from "../models/dailySummary.model.js";
import dayjs from "dayjs";
import Sequelize, { Op } from "sequelize";

export const processAllForDate = async (date) => {
  try {
    const startOfDay = `${date} 00:00:00`;
    const endOfDay = `${date} 23:59:59`;

    const logs = await TimeLog.findAll({
      where: {
        login_time: {
          [Op.between]: [startOfDay, endOfDay]
        }
      },
      order: [["login_time", "ASC"]],
    });

    if (!logs.length) return;

    // Group by employee
    const grouped = {};
    logs.forEach((log) => {
      if (!grouped[log.employee_id]) grouped[log.employee_id] = [];
      grouped[log.employee_id].push(log);
    });

    for (const empId in grouped) {
      const sessions = grouped[empId];

      let totalHours = 0;

      sessions.forEach((s) => {
        if (s.logout_time) {
          const diff =
            (new Date(s.logout_time) - new Date(s.login_time)) / (1000 * 60 * 60);
          totalHours += diff;
        }
      });

      await DailySummary.upsert({
        employee_id: empId,
        date: date,
        total_hours: totalHours.toFixed(2),
      });
    }

    console.log(`✔ Daily Summary generated for ${date}`);

  } catch (err) {
    console.error("❌ Aggregation Error:", err);
  }
};
