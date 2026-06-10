// routes/leave.js

import express from "express";
import EmployeeLeave from "../models/EmployeeLeave.model.js";
import Employee from "../models/employee.model.js";
import TimeLog from "../models/timelog.model.js"; // Import TimeLog
import Holiday from "../models/holiday.model.js"; // Import Holiday Model for Comp Off
import { Op } from "sequelize";
import { notifyUser, notifyCompanyAdmins } from "../controllers/moduleStatusController.js";
import pool from '../config/pgPool.js';


const router = express.Router();

// ... (Rest of the file remains unchanged until UPDATE LEAVE STATUS) ...

// APPLY LEAVE (Keep existing logic)
// APPLY LEAVE (Authenticated)
import { authMiddleware } from "../middleware/auth.js";

router.post("/apply", authMiddleware, async (req, res) => {
  try {
    const {
      leave_type,
      leave_date,
      end_date,
      reason,
      start_time,
      end_time,
      halfday_period, // FN or AN
      total_days
    } = req.body;

    console.log("🔹 [DEBUG] Apply Leave Body:", JSON.stringify(req.body, null, 2));

    // TRUSTED ID from Session
    const employee_id = req.user.id; // Correct ID from JWT
    const { role } = req.user;

    if (!leave_type || !leave_date) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    // Double check employee existence & get CORRECT NAME from DB
    const emp = await Employee.findByPk(employee_id);
    if (!emp) return res.status(404).json({ message: "Employee record not found for logged-in user" });

    // Validate Days (Exclude Sundays & Holidays)
    let days = total_days;
    
    if (end_date && new Date(end_date).getTime() >= new Date(leave_date).getTime()) {
      let calculatedDays = 0;
      let currentDate = new Date(leave_date);
      const endingDate = new Date(end_date);
      
      const formatStringDate = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dStr = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${dStr}`;
      };

      const companyHolidays = await Holiday.findAll({
          where: {
              date: {
                  [Op.between]: [formatStringDate(currentDate), formatStringDate(endingDate)]
              },
              [Op.or]: [{ company_name: emp.company_name }, { type: "national" }, { company_name: null }]
          }
      });
      
      const holidaySet = new Set(companyHolidays.map(h => h.date));
      
      while (currentDate <= endingDate) {
          const dayOfWeek = currentDate.getDay();
          const dateStr = formatStringDate(currentDate);
          
          if (dayOfWeek !== 0 && !holidaySet.has(dateStr)) {
              calculatedDays += 1;
          }
          currentDate.setDate(currentDate.getDate() + 1);
      }
      days = calculatedDays;
    } else {
      if (leave_type === "One Day") {
        days = 1;
      } else if (leave_type === "Half Day") {
        days = 0.5;
      } else if (leave_type === "Hourly Permission") {
        days = 0;
      } else if (!days) {
        days = 1; // Fallback
      }
    }

    // ------------------------------------------
    // ANNUAL LEAVE ACCUMULATION CHECK & DEDUCTION
    // ------------------------------------------
    let finalLeaveType = leave_type;

    if (leave_type === "Comp Off") {
      if (!req.body.comp_off_date) {
        return res.status(400).json({ message: "Alternate working date (Sunday/Holiday) is required for Comp Off." });
      }

      const compOffDateObj = new Date(req.body.comp_off_date);
      if (isNaN(compOffDateObj)) {
        return res.status(400).json({ message: "Invalid Comp Off alternate date format." });
      }
      const cDateStr = compOffDateObj.toISOString().split("T")[0]; // Ensure YYYY-MM-DD format
      const dayOfWeek = compOffDateObj.getDay();

      let isValidDay = false;
      if (dayOfWeek === 0) isValidDay = true; // Sunday
      else {
        const holiday = await Holiday.findOne({
          where: {
            date: cDateStr,
            [Op.or]: [{ company_name: emp.company_name }, { type: "national" }, { company_name: null }]
          }
        });
        if (holiday) isValidDay = true;
      }

      if (!isValidDay) {
        return res.status(400).json({ message: "The selected alternate date is neither a Sunday nor a recognized Holiday." });
      }

      // 2. Validate worked >= 4 hours
      const logs = await TimeLog.findAll({
        where: {
          employee_id,
          login_time: {
            [Op.between]: [
              compOffDateObj,
              new Date(cDateStr + "T23:59:59.999Z")
            ]
          }
        }
      });

      let workedHours = 0;
      logs.forEach(log => {
        if (log.total_hours) workedHours += parseFloat(log.total_hours);
      });

      if (workedHours < 4) {
        return res.status(400).json({ message: `Insufficient working hours (${workedHours.toFixed(1)} hrs) on ${cDateStr} to claim Comp Off.` });
      }

      // 3. Not already used
      const alreadyClaimed = await EmployeeLeave.findOne({
        where: {
          employee_id,
          comp_off_date: cDateStr,
          status: { [Op.not]: "REJECTED" },
          leave_type: "Comp Off"
        }
      });

      if (alreadyClaimed) {
        return res.status(400).json({ message: "You have already claimed a Comp Off for this date." });
      }

      days = 1; // Force 1 day limit for Comp off claim
      finalLeaveType = leave_type;
    } else if (!["Unpaid", "Unpaid Leave", "Hourly Permission", "Comp Off"].includes(leave_type)) {
      const reqDate = new Date(leave_date);
      const currentYear = reqDate.getFullYear();
      const reqMonth = reqDate.getMonth() + 1; // 1-12

      // 1. Calculate ACCRUED leaves for the CURRENT YEAR ONLY
      // Logic: 1 day per month of the year (Jan=1, Oct=10)
      const accruedToDate = Math.min(reqMonth, 12);

      // 2. Calculate USED leaves (CURRENT YEAR ONLY - No carry forward)
      const usedLeaves = await EmployeeLeave.findAll({
        where: {
          employee_id,
          status: { [Op.not]: "REJECTED" },
          company_name: emp.company_name,
          leave_date: {
            [Op.between]: [`${currentYear}-01-01`, `${currentYear}-12-31`]
          }
        }
      });

      const totalUsedDays = usedLeaves
        .filter(l => !["REJECTED", "CANCELLED"].includes(l.status) &&
          !["Unpaid", "Unpaid Leave", "Hourly Permission", "Comp Off"].includes(l.leave_type))
        .reduce((sum, l) => sum + (parseFloat(l.total_days) || 0), 0);

      // 3. Check Balance
      const remainingBalance = accruedToDate - totalUsedDays;
      const requestedDays = days;

      if (remainingBalance >= requestedDays && remainingBalance > 0) {
        finalLeaveType = "Annual Leave";
      } else {
        console.log(`⚠️ Annual Leave Balance Exhausted for ${emp.employee_name}. Requests: ${requestedDays}, Balance: ${remainingBalance}. Converting to Unpaid.`);
        finalLeaveType = "Unpaid Leave";
      }
    }

    const newLeave = await EmployeeLeave.create({
      employee_id, // Trusted ID
      employee_name: emp.employee_name, // Trusted Name from DB
      leave_type: finalLeaveType,
      leave_date,
      end_date: end_date || null,
      total_days: days,
      reason: reason || null,
      start_time: start_time || null,
      end_time: end_time || null,
      halfday_period: halfday_period || null,
      comp_off_date: req.body.comp_off_date || null, // Store Comp Off Date
      status: "PENDING",
      applicant_role: "Employee",
      company_name: emp.company_name
    });

    console.log(`✅ [LEAVE SUCCESS] Applied for ${emp.employee_name} (ID: ${employee_id})`);

    const io = req.app.get("io");
    if (io) {
      // Route to Company Admin Room
      const room = emp.company_name ? `company_${emp.company_name}` : "admins";
      io.to(room).emit("new-leave-request", newLeave);
    }

    // RED DOT: Notify Company Admins
    if (emp.company_name) {
      await notifyCompanyAdmins(emp.company_name, 'leave', employee_id);
    }


    res.json({ message: "Leave Applied Successfully", leave: newLeave });
  } catch (err) {
    console.error("Error applying leave:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET LEAVE SUMMARY (Balances) (Modified for Fixed Annual Allocation)
router.get("/summary/:employee_id", authMiddleware, async (req, res) => {
  try {
    const { employee_id } = req.params;

    // Security Check: Allow self or admin
    if (req.user.role !== 'super_admin' && req.user.role !== 'admin' && parseInt(req.user.id) !== parseInt(employee_id)) {
      return res.status(403).json({ message: "Unauthorized access to leave summary" });
    }

    // --- RECYCLE LOGIC -------------------------------------------
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed (Jan=0, Feb=1)

    // FIXED: Monthly Accrual Logic (1 day per month of current year)
    // No carry forward from previous years.
    const totalAccrued = Math.min(currentMonth + 1, 12);
    const yearlyLimit = 12; 

    const leaves = await EmployeeLeave.findAll({
      where: {
        employee_id,
        status: { [Op.not]: "REJECTED" },
        applicant_role: "Employee",
        leave_date: {
          [Op.between]: [`${currentYear}-01-01`, `${currentYear}-12-31`]
        }
      }
    });

    // 1. Annual Leave (Current Year Only)
    // Count APPROVED AND PENDING Annual Leaves taken in current year
    const usedAnnualApproved = leaves
      .filter(l => {
        if (l.status === "REJECTED" || l.status === "CANCELLED") return false;
        // Count specific paid leave types as Annual deduction
        if (["Unpaid", "Unpaid Leave", "Hourly Permission", "Comp Off"].includes(l.leave_type)) return false;
        return true;
      })
      .reduce((sum, l) => sum + (parseFloat(l.total_days) || 0), 0);

    // 2. Unpaid Leave (Monthly Reset)
    // Only count approved unpaid leaves in the CURRENT MONTH
    const unpaidCount = leaves
      .filter(l => {
        if (l.status !== "APPROVED" || !["Unpaid", "Unpaid Leave"].includes(l.leave_type)) return false;

        const lDate = new Date(l.leave_date);
        return lDate.getFullYear() === currentYear && lDate.getMonth() === currentMonth;
      })
      .reduce((sum, l) => sum + (parseFloat(l.total_days) || 0), 0);

    // Calculate days in current month for UI (28, 29, 30, 31)
    const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    const remainingAnnual = Math.max(0, totalAccrued - usedAnnualApproved);

    res.json({
      totalAccrued,
      yearlyLimit,
      usedAnnual: usedAnnualApproved,
      remainingAnnual,
      unpaidCount,
      unpaidLimit: daysInCurrentMonth // Pass this for dynamic UI "1/31"
    });

  } catch (err) {
    console.error("Error fetching leave summary:", err);
    res.status(500).json({ error: err.message });
  }
});

// ALL LEAVES (Join Employee) - SCOPED BY COMPANY
router.get("/status", authMiddleware, async (req, res) => {
  try {
    const { company_name, role, id } = req.user;

    // Build Query Options
    const queryOptions = {
      where: { applicant_role: "Employee" },
      include: [{
        model: Employee,
        attributes: ['employee_name', 'email', 'company_name', 'role'],
        where: {} // Filter inside include enforces INNER JOIN
      }],
      order: [["created_at", "DESC"]],
    };

    // STRICT DATA ISOLATION: Filter by Company
    if (company_name) {
      queryOptions.include[0].where.company_name = company_name;
    }

    // Optional: If no company_name is found (e.g. Super Admin), maybe show all?
    // But for "admin" role, company_name should be present.

    const data = await EmployeeLeave.findAll(queryOptions);

    // Fetch photos for all employees
    const employeeEmails = [...new Set(data.map(l => l.Employee?.email).filter(Boolean))];

    // Fetch photos from both employee_profiles and admin_profiles
    const photoMap = {};
    if (employeeEmails.length > 0) {
      const { sequelize } = EmployeeLeave;
      const photoResults = await sequelize.query(`
        SELECT email, photo FROM employee_profiles WHERE LOWER(email) IN (${employeeEmails.map((_, i) => `$${i + 1}`).join(',')})
        UNION ALL
        SELECT email, photo FROM admin_profiles WHERE LOWER(email) IN (${employeeEmails.map((_, i) => `$${i + 1 + employeeEmails.length}`).join(',')})
      `, {
        bind: [...employeeEmails.map(e => e.toLowerCase()), ...employeeEmails.map(e => e.toLowerCase())],
        type: sequelize.QueryTypes.SELECT
      });

      photoResults.forEach(row => {
        if (row.email && row.photo) {
          photoMap[row.email.toLowerCase()] = row.photo;
        }
      });
    }

    // Attach photos to the response
    const enrichedData = data.map(leave => {
      const leaveObj = leave.toJSON();
      if (leaveObj.Employee?.email) {
        leaveObj.Employee.photo = photoMap[leaveObj.Employee.email.toLowerCase()] || null;
      }
      return leaveObj;
    });

    res.json(enrichedData);
  } catch (err) {
    console.error(`[ERROR] Fetching leave status: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

// MY LEAVES (Join Employee) - SECURED & COMPANY SCOPED
router.get("/my-leaves/:employee_id", authMiddleware, async (req, res) => {
  try {
    const { employee_id } = req.params;
    const { id, company_name } = req.user;

    // Security: Ensure users can only see their own leaves
    // (Allow Admins to see specific employee leaves if needed, but usually they use /status)
    // For now, restrict to self if role is employee
    if (req.user.role === 'employee' && parseInt(employee_id) !== parseInt(id)) {
      return res.status(403).json({ error: "Unauthorized access to another employee's leaves" });
    }

    // PAGINATION
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const queryOptions = {
      where: { employee_id, applicant_role: "Employee" }, // Filter by the requested ID
      include: [{
        model: Employee,
        attributes: ['employee_name', 'company_name']
      }],
      order: [["leave_date", "DESC"], ["created_at", "DESC"]],
      limit,
      offset
    };

    // STRICT COMPANY CHECK
    // Ensure the associated Employee belongs to the same company
    if (company_name) {
      queryOptions.include[0].where = { company_name };
    }

    // --- AUTO-CLEANUP DUPLICATES (Self-Healing) ---
    // Remove extra rows for same (employee_id, leave_date), keeping the OLDest valid one (Min ID).
    // This restores leave balance by reducing 'Used' count.
    try {
      await EmployeeLeave.sequelize.query(`
            DELETE FROM employee_leaves a 
            USING employee_leaves b
            WHERE a.id > b.id 
            AND a.employee_id = b.employee_id 
            AND a.leave_date = b.leave_date
            AND a.employee_id = :emp_id
        `, { replacements: { emp_id: employee_id } });
    } catch (cleanupErr) {
      console.error("Duplicate Cleanup Error:", cleanupErr.message);
      // Continue to fetch even if cleanup fails
    }
    // ----------------------------------------------

    console.log(`[DEBUG] Fetching leaves for Emp ${employee_id} (Page ${page})`);

    const { count, rows } = await EmployeeLeave.findAndCountAll(queryOptions);

    res.json({
      rows,
      totalRecords: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// EMPLOYEE LEAVES (Legacy)
router.get("/status/:employee_id", async (req, res) => {
  try {
    const data = await EmployeeLeave.findAll({
      where: { employee_id: req.params.employee_id },
      include: [{
        model: Employee,
        attributes: ['employee_name', 'email']
      }],
      order: [["created_at", "DESC"]],
    });

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// UPDATE LEAVE STATUS (Admin) -> SYNC ATTENDANCE
router.put("/:id", async (req, res) => {
  try {
    const { status, approved_by, approved_by_name } = req.body;
    const { id } = req.params;

    if (!["APPROVED", "REJECTED", "CANCELLED"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const leave = await EmployeeLeave.findByPk(id);
    if (!leave || leave.applicant_role !== "Employee") {
      return res.status(404).json({ message: "Employee leave request not found" });
    }

    leave.status = status;

    if (approved_by) leave.approved_by = approved_by;
    if (approved_by_name) leave.approved_by_name = approved_by_name;

    await leave.save();

    // CRITICAL: HANDLE CANCELLATION (Full Reversal)
    if (status === "CANCELLED") {
      console.log(`[LEAVE] Cancelling Leave ${id} for Emp ${leave.employee_id}. Reversing Attendance...`);

      // 1. Revert Attendance (Delete "Leave" logs)
      // Find logs created by this leave (source='leave_approval' or status matches)
      // If Future Date, logs might not exist, but we check anyway.
      const startDate = new Date(leave.leave_date);

      await TimeLog.destroy({
        where: {
          employee_id: leave.employee_id,
          login_time: {
            [Op.gte]: new Date(startDate.setHours(0, 0, 0, 0)), // Start of leave date
          },
          source: "leave_approval" // Only delete auto-generated ones
        }
      });

      // 2. DELETE the Leave Record (To restore balance & cleaner history)
      await leave.destroy();

      console.log("✅ [LEAVE] Cancellation Complete. Records Deleted.");

      // Notify
      const io = req.app.get("io");
      if (io) {
        io.emit("leave-updated", { employee_id: leave.employee_id, id: leave.id, status: "DELETED" });
        io.emit("attendance-updated", { employee_id: leave.employee_id });
      }

      return res.json({ message: "Leave Cancelled and Reverted Successfully" });
    }

    // ----------------------------------------------------
    // SYNC WITH ATTENDANCE if APPROVED
    // ----------------------------------------------------
    if (status === "APPROVED") {
      // Fetch employee details to ensure name accuracy for TimeLog
      const employee = await Employee.findByPk(leave.employee_id);
      const empName = employee ? employee.employee_name : leave.employee_name;

      let datesToMark = [];
      const startDate = new Date(leave.leave_date);

      if (leave.leave_type === "Long Term" && leave.end_date) {
        let currentDate = new Date(startDate);
        const endDate = new Date(leave.end_date);

        while (currentDate <= endDate) {
          datesToMark.push(new Date(currentDate));
          currentDate.setDate(currentDate.getDate() + 1);
        }
      } else {
        // One Day, Half Day, Unpaid, Hourly Permission (if handled)
        datesToMark.push(startDate);
      }

      // Determine Status
      let logStatus = "Leave";
      let workType = "Leave";
      let shouldSync = true;

      if (leave.leave_type === "Half Day") {
        logStatus = "Half Day";
        workType = "Half Day";
      } else if (leave.leave_type === "Comp Off") {
        logStatus = "Comp Off";
        workType = "Comp Off";
      } else if (leave.leave_type === "Hourly Permission") {
        // Usually we don't mark Hourly Permission as "Leave" in attendance (they are present)
        // But if user wants it tracked, we could. For now, skipping to avoid overwriting "Present".
        shouldSync = false;
      }

      if (shouldSync) {
        for (const dateObj of datesToMark) {
          // Define Start/End of that day to search for existing logs
          const startOfDay = new Date(dateObj);
          startOfDay.setHours(0, 0, 0, 0);

          const endOfDay = new Date(dateObj);
          endOfDay.setHours(23, 59, 59, 999);

          // Check for existing log
          const existingLog = await TimeLog.findOne({
            where: {
              employee_id: leave.employee_id,
              login_time: {
                [Op.between]: [startOfDay, endOfDay]
              }
            }
          });

          if (existingLog) {
            existingLog.status = logStatus;
            existingLog.work_type = workType;
            // existingLog.total_hours = 0; // Optional: Force 0 if full leave?
            await existingLog.save();
          } else {
            await TimeLog.create({
              employee_id: leave.employee_id,
              employee_name: empName,
              login_time: startOfDay, // Anchor to day
              logout_time: startOfDay, // Anchor
              status: logStatus,
              work_type: workType,
              source: "leave_approval",
              late_minutes: 0,
              total_hours: 0
            });
          }
        }
      }
    }

    // Real-time Update
    const io = req.app.get("io");
    if (io) {
      const updatedLeave = await EmployeeLeave.findByPk(id, {
        include: [{ model: Employee, attributes: ['employee_name'] }]
      });
      io.emit("leave-updated", { employee_id: leave.employee_id, leave: updatedLeave });

      // Emit Attendance Update Event
      // This helps the Attendance page refresh automatically
      io.emit("attendance-updated", { employee_id: leave.employee_id });
    }

    // RED DOT: Notify Employee
    // On Approve/Reject, notify the employee
    await notifyUser({ userId: leave.employee_id, role: 'employee', module: 'leave' });

    res.json({ message: `Leave ${status} successfully`, leave });

  } catch (err) {
    console.error("Error updating leave:", err);
    res.status(500).json({ error: err.message });
  }
});


// REQUEST CANCELLATION (Employee)
router.put("/cancel/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const leave = await EmployeeLeave.findByPk(id);

    if (!leave) return res.status(404).json({ message: "Leave not found" });
    if (leave.employee_id !== req.user.id) return res.status(403).json({ message: "Unauthorized" });

    // Only allow cancelling APPROVED or PENDING leaves
    if (leave.status !== "APPROVED" && leave.status !== "PENDING") {
      return res.status(400).json({ message: "Cannot cancel this leave" });
    }

    leave.status = "CANCEL_REQUESTED";
    await leave.save();

    // Notify Admin
    const io = req.app.get("io");
    if (io) {
      io.to("admins").emit("leave-updated", { employee_id: leave.employee_id, leave });
    }

    // RED DOT: Notify Company Admins
    // We need company_name. We can fetch it or get from req.user (since it is the employee requesting)
    if (req.user.company_name) {
      await notifyCompanyAdmins(req.user.company_name, 'leave', req.user.id);
    }


    res.json({ message: "Cancellation Requested", leave });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// =================================================================
// ADMIN LEAVE MANAGEMENT ROUTES
// =================================================================

// GET ADMIN'S OWN LEAVE SUMMARY (balance for logged-in admin)
router.get("/admin-summary", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin only" });
    }

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    // Accrued = Month of Year (Jan=1, Dec=12)
    const totalAccrued = Math.min(currentMonth + 1, 12);
    const yearlyLimit = 12;

    const leaves = await EmployeeLeave.findAll({
      where: {
        admin_id: String(req.user.id),
        company_name: req.user.company_name,
        applicant_role: "Admin",
        status: { [Op.not]: "REJECTED" },
        leave_date: {
          [Op.between]: [`${currentYear}-01-01`, `${currentYear}-12-31`]
        }
      }
    });

    const usedAnnual = leaves
      .filter(l => !["REJECTED", "CANCELLED"].includes(l.status) &&
        !["Unpaid", "Unpaid Leave", "Hourly Permission", "Comp Off"].includes(l.leave_type))
      .reduce((sum, l) => sum + (parseFloat(l.total_days) || 0), 0);

    const unpaidCount = leaves
      .filter(l => l.status === "APPROVED" && ["Unpaid", "Unpaid Leave"].includes(l.leave_type))
      .reduce((sum, l) => sum + (parseFloat(l.total_days) || 0), 0);

    const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    res.json({
      remainingAnnual: Math.max(0, totalAccrued - usedAnnual),
      yearlyLimit,
      totalAccrued,
      usedAnnual,
      unpaidCount,
      unpaidLimit: daysInCurrentMonth
    });
  } catch (err) {
    console.error("Admin summary error:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET ALL ADMIN LEAVES FOR COMPANY (for the popup table)
router.get("/admin-leaves", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin only" });
    }

    const { company_name } = req.user;

    const leaves = await EmployeeLeave.findAll({
      where: { company_name, applicant_role: "Admin" },
      order: [['created_at', 'DESC']]
    });

    const Employee = await import('../models/employee.model.js').then(m => m.default);
    const AdminProfile = await import('../models/AdminProfile.model.js').then(m => m.default);

    const enrichedLeaves = await Promise.all(leaves.map(async (l) => {
      const item = l.toJSON();
      if (item.admin_id) {
        // Find profile or fallback to regular employee lookup if needed
        const profile = await AdminProfile.findOne({ where: { admin_id: Number(item.admin_id) } });
        if (profile && profile.photo) {
          item.admin_photo = profile.photo;
        } else {
          // Additional safety check if photo in employee table for this admin
          const emp = await Employee.findOne({ where: { employee_id: Number(item.admin_id) } });
          item.admin_photo = emp && emp.photo ? emp.photo : null;
        }
      } else {
        item.admin_photo = null;
      }
      return item;
    }));

    res.json(enrichedLeaves);
  } catch (err) {
    console.error("Admin leaves fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});

// CHECK MONTHLY LIMIT FOR ADMIN
router.post("/admin-check-limit", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin only" });
    }
    const { leave_date } = req.body;
    const dateObj = new Date(leave_date);
    const selected_month = dateObj.getMonth() + 1;
    const selected_year = dateObj.getFullYear();
    
    // Accrued = Actual Month number of the year (no tenure logic)
    const accruedToDate = Math.min(selected_month, 12);

    // Calculate USED leaves (CURRENT YEAR ONLY)
    const usedLeaves = await EmployeeLeave.findAll({
      where: {
        admin_id: String(req.user.id),
        applicant_role: "Admin",
        status: { [Op.not]: "REJECTED" },
        leave_date: {
          [Op.between]: [`${selected_year}-01-01`, `${selected_year}-12-31`]
        }
      }
    });

    const totalUsedDays = usedLeaves
      .filter(l => !["REJECTED", "CANCELLED"].includes(l.status) &&
        !["Unpaid", "Unpaid Leave", "Hourly Permission", "Comp Off"].includes(l.leave_type))
      .reduce((sum, l) => sum + (parseFloat(l.total_days) || 0), 0);

    const remainingBalance = accruedToDate - totalUsedDays;
    res.json({ count: totalUsedDays, limitExhausted: remainingBalance < 1 });
  } catch (err) {
    console.error("Error checking admin limit:", err);
    res.status(500).json({ error: err.message });
  }
});

// ADMIN APPLIES OWN LEAVE (via shadow employee record)
router.post("/admin-apply", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin only" });
    }

    const { leave_type, leave_date, end_date, reason, start_time, end_time, halfday_period, total_days } = req.body;

    if (!leave_type || !leave_date) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    // CHECK FOR UNIQUE DATE BLOCK (Duplicate apply validation)
    const existingLeave = await EmployeeLeave.findOne({
      where: {
        admin_id: String(req.user.id),
        applicant_role: "Admin",
        leave_date,
        status: { [Op.in]: ["PENDING", "APPROVED"] },
        company_name: req.user.company_name
      }
    });

    if (existingLeave) {
      const formDate = new Date(leave_date).toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' });
      return res.status(400).json({ message: `You have already applied leave on ${formDate} as ${existingLeave.leave_type}.` });
    }
    let days = total_days;
    if (end_date && new Date(end_date).getTime() >= new Date(leave_date).getTime()) {
      let calculatedDays = 0;
      let currentDate = new Date(leave_date);
      const endingDate = new Date(end_date);
      
      const formatStringDate = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dStr = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${dStr}`;
      };

      const companyHolidays = await Holiday.findAll({
          where: {
              date: {
                  [Op.between]: [formatStringDate(currentDate), formatStringDate(endingDate)]
              },
              [Op.or]: [{ company_name: req.user.company_name }, { type: "national" }, { company_name: null }]
          }
      });
      
      const holidaySet = new Set(companyHolidays.map(h => h.date));
      
      while (currentDate <= endingDate) {
          const dayOfWeek = currentDate.getDay();
          const dateStr = formatStringDate(currentDate);
          
          if (dayOfWeek !== 0 && !holidaySet.has(dateStr)) {
              calculatedDays += 1;
          }
          currentDate.setDate(currentDate.getDate() + 1);
      }
      days = calculatedDays;
    } else {
      if (leave_type === "One Day") days = 1;
      else if (leave_type === "Half Day") days = 0.5;
      else if (leave_type === "Hourly Permission") days = 0;
      else if (!days) days = 1;
    }

    let finalLeaveType = leave_type;

    if (leave_type === "Comp Off") {
      if (!req.body.comp_off_date) {
        return res.status(400).json({ message: "Alternate working date (Sunday/Holiday) is required for Comp Off." });
      }

      const compOffDateObj = new Date(req.body.comp_off_date);
      if (isNaN(compOffDateObj)) {
        return res.status(400).json({ message: "Invalid Comp Off alternate date format." });
      }
      const cDateStr = compOffDateObj.toISOString().split("T")[0]; // Ensure YYYY-MM-DD format
      const dayOfWeek = compOffDateObj.getDay();

      let isValidDay = false;
      if (dayOfWeek === 0) isValidDay = true; // Sunday
      else {
        const holiday = await Holiday.findOne({
          where: {
            date: cDateStr,
            [Op.or]: [{ company_name: req.user.company_name }, { type: "national" }, { company_name: null }]
          }
        });
        if (holiday) isValidDay = true;
      }

      if (!isValidDay) {
        return res.status(400).json({ message: "The selected alternate date is neither a Sunday nor a recognized Holiday." });
      }

      let shadowEmpId = null;
      const shadowEmp = await Employee.findOne({ where: { email: req.user.email } });
      if (shadowEmp) shadowEmpId = shadowEmp.employee_id;

      let workedHours = 0;
      if (shadowEmpId) {
        const logs = await TimeLog.findAll({
          where: {
            employee_id: shadowEmpId, // TimeLogs are tracked by shadow ID
            login_time: {
              [Op.between]: [compOffDateObj, new Date(cDateStr + "T23:59:59.999Z")]
            }
          }
        });
        logs.forEach(log => {
          if (log.total_hours) workedHours += parseFloat(log.total_hours);
        });
      }

      if (workedHours < 4) {
        return res.status(400).json({ message: `Insufficient working hours (${workedHours.toFixed(1)} hrs) on ${cDateStr} to claim Comp Off.` });
      }

      // Check already unused
      const alreadyClaimed = await EmployeeLeave.findOne({
        where: {
          admin_id: String(req.user.id),
          comp_off_date: cDateStr,
          status: { [Op.not]: "REJECTED" },
          leave_type: "Comp Off"
        }
      });

      if (alreadyClaimed) {
        return res.status(400).json({ message: "You have already claimed a Comp Off for this date." });
      }

      days = 1;
      finalLeaveType = leave_type;
    } else if (!["Unpaid", "Unpaid Leave", "Hourly Permission", "Comp Off"].includes(leave_type)) {
      const reqDate = new Date(leave_date);
      const currentYear = reqDate.getFullYear();
      const reqMonth = reqDate.getMonth() + 1;

      // 1. Accrued = Actual Month number of the year (no tenure logic)
      const accruedToDate = Math.min(reqMonth, 12);

      // 2. Calculate USED leaves (CURRENT YEAR ONLY)
      const usedLeaves = await EmployeeLeave.findAll({
        where: {
          admin_id: String(req.user.id),
          applicant_role: "Admin",
          status: { [Op.not]: "REJECTED" },
          company_name: req.user.company_name,
          leave_date: {
            [Op.between]: [`${currentYear}-01-01`, `${currentYear}-12-31`]
          }
        }
      });

      const totalUsedDays = usedLeaves
        .filter(l => !["REJECTED", "CANCELLED"].includes(l.status) &&
          !["Unpaid", "Unpaid Leave", "Hourly Permission", "Comp Off"].includes(l.leave_type))
        .reduce((sum, l) => sum + (parseFloat(l.total_days) || 0), 0);

      // 3. Check Balance
      const remainingBalance = accruedToDate - totalUsedDays;
      const requestedDays = days;

      if (remainingBalance >= requestedDays && remainingBalance > 0) {
        finalLeaveType = "Annual Leave";
      } else {
        console.log(`⚠️ Annual Leave Balance Exhausted for Admin ${req.user.name}. Requests: ${requestedDays}, Balance: ${remainingBalance}. Converting to Unpaid.`);
        finalLeaveType = "Unpaid Leave";
      }
    }

    const newLeave = await EmployeeLeave.create({
      employee_id: null,
      employee_name: null,
      admin_id: String(req.user.id),
      admin_name: req.user.name,
      applicant_role: "Admin",
      company_name: req.user.company_name,
      leave_type: finalLeaveType,
      leave_date,
      end_date: end_date || null,
      total_days: days,
      reason: reason || null,
      start_time: start_time || null,
      end_time: end_time || null,
      halfday_period: halfday_period || null,
      comp_off_date: req.body.comp_off_date || null,
      status: "PENDING"
    });

    // Notify other admins in same company
    const io = req.app.get("io");
    if (io && req.user.company_name) {
      io.to(`company_${req.user.company_name}`).emit("admin-leave-request", newLeave);
    }

    // RED DOT: Notify other Company Admins (excluding the applicant)
    if (req.user.company_name) {
      await notifyCompanyAdmins(req.user.company_name, 'leave', req.user.id);
      await notifyCompanyAdmins(req.user.company_name, 'admin_leave', req.user.id);
    }

    res.json({ message: "Admin Leave Applied Successfully", leave: newLeave });
  } catch (err) {
    console.error("Admin apply leave error:", err);
    res.status(500).json({ error: err.message });
  }
});

// APPROVE / REJECT ADMIN LEAVE (by a DIFFERENT admin — self-approval blocked)
router.put("/admin-approve/:id", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin only" });
    }

    const { status, approved_by_name } = req.body;
    const { id } = req.params;

    if (!["APPROVED", "REJECTED"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const leave = await EmployeeLeave.findByPk(id);

    if (!leave || leave.applicant_role !== "Admin") {
      return res.status(404).json({ message: "Admin leave not found" });
    }

    // COMPANY ISOLATION: ensure leave belongs to same company
    if (leave.company_name !== req.user.company_name) {
      return res.status(403).json({ message: "Cross-company access denied" });
    }

    // SELF-APPROVAL BLOCK: check if approver is the leave applicant
    if (String(leave.admin_id) === String(req.user.id)) {
      return res.status(403).json({ message: "You cannot approve your own leave request" });
    }

    leave.status = status;
    leave.approved_by = req.user.id;
    leave.approved_by_name = approved_by_name || req.user.name;
    await leave.save();

    // Emit real-time update
    const io = req.app.get("io");
    if (io) {
      io.to(`company_${req.user.company_name}`).emit("admin-leave-updated", {
        leaveId: leave.id,
        status,
        approved_by_name: leave.approved_by_name
      });
    }

    // RED DOT: Notify the Admin Applicant
    await notifyUser({ userId: leave.admin_id, role: 'admin', module: 'leave' });
    await notifyUser({ userId: leave.admin_id, role: 'admin', module: 'admin_leave' });

    res.json({ message: `Leave ${status} successfully`, leave });
  } catch (err) {
    console.error("Admin approve leave error:", err);
    res.status(500).json({ error: err.message });
  }
});

// CHECK ADMIN LEAVE NOTIFICATION STATUS
router.get("/admin-notification-status", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin only" });
    }
    const result = await pool.query(
      `SELECT has_unread FROM user_module_statuses 
       WHERE user_id = $1 AND role = 'admin' AND module = 'admin_leave'`,
      [req.user.id]
    );
    const hasUnread = result.rows.length > 0 ? result.rows[0].has_unread : false;
    res.json({ admin_leave_unread: hasUnread });
  } catch (err) {
    console.error("Error fetching admin leave notification status:", err);
    res.status(500).json({ error: err.message });
  }
});

// MARK ADMIN LEAVE AS READ
router.patch("/admin-mark-read", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin only" });
    }
    await pool.query(
      `UPDATE user_module_statuses 
       SET has_unread = FALSE, "updatedAt" = NOW() 
       WHERE user_id = $1 AND role = 'admin' AND module = 'admin_leave'`,
      [req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("Error marking admin leave read:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
