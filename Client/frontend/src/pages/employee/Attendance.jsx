// src/pages/employee/Attendance.jsx
import React, { useEffect, useState } from "react";
import { useNotification } from "../../context/NotificationContext";
import { downloadCSV } from "../../utils/csvExport";
import { addMessage } from "../../utils/messageStore";
import { holidayApi } from "../../utils/api";
import { X } from "lucide-react"; // Import X icon

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

/* ------------ MOCK ATTENDANCE DATA (for UI demo) ------------ */
// Keys in YYYY-MM-DD format
const ATTENDANCE_DATA = {
  "2025-11-03": "absent",
  "2025-11-10": "present",
  "2025-11-11": "holiday",
  "2025-11-13": "present",
  "2025-11-14": "present",
  "2025-11-18": "present",
  "2025-11-20": "present",
  "2025-11-21": "present",
  "2025-11-25": "present",
  "2025-11-27": "present",
  "2025-11-28": "present",
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/* ------------ CLOCK FORMAT HELPERS ------------ */
function formatFullDateTime(date) {
  return date.toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true, // AM/PM format
  });
}

function formatClockTime(date) {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true, // AM/PM
  });
}

function getSystemTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/* ------------ CALENDAR COMPONENT ------------ */
/* ------------ CALENDAR COMPONENT ------------ */
function Calendar({ month, year, onDateClick, selectedDate, holidays = [], history = [], leaves = [] }) {
  const totalDays = new Date(year, month + 1, 0).getDate(); // days in month
  const startDay = new Date(year, month, 1).getDay(); // 0 = Sun

  const today = new Date();
  const isSameMonthYear =
    today.getMonth() === month && today.getFullYear() === year;
  const todayDate = isSameMonthYear ? today.getDate() : null;

  const daysArray = Array.from({ length: totalDays }, (_, i) => i + 1);

  // Helper to convert history/holiday arrays to Map for O(1) lookup
  // We only care about the current month/year to optimize, but for now simple string match is fine.

  function getStatus(day) {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayDate = new Date(year, month, day);
    const dayOfWeek = dayDate.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Sunday (0) and Saturday (6)

    // 1. Check Holiday (Top Priority)
    const holiday = holidays.find(h => h.date === dateStr);
    if (holiday) return { status: "holiday", label: holiday.name };

    // 1.5 CHECK LEAVES RANGE (Full Date Marking Rule)
    const currentCheckDate = new Date(year, month, day);
    const checkDTime = currentCheckDate.setHours(0, 0, 0, 0);
    const safeLeaves = Array.isArray(leaves) ? leaves : [];

    const foundLeave = safeLeaves.find(l => {
      if (l.status === 'REJECTED' || l.status === 'CANCELLED') return false;
      if (!l.leave_date) return false;

      const startDTime = new Date(l.leave_date).setHours(0, 0, 0, 0);
      const endDTime = l.end_date ? new Date(l.end_date).setHours(0, 0, 0, 0) : startDTime;

      return checkDTime >= startDTime && checkDTime <= endDTime;
    });

    if (foundLeave) {
      return { status: "absent", label: foundLeave.leave_type || "Leave" };
    }

    // 2. Check Attendance History
    const attendance = history.find(record => {
      const recordDate = new Date(record.date);
      return recordDate.getFullYear() === year &&
        recordDate.getMonth() === month &&
        recordDate.getDate() === day;
    });

    if (attendance) {
      const typeOfWork = attendance.typeOfWork || "";
      const typeLight = typeOfWork.toLowerCase();
      const hasClockIn = !!attendance.loginTime;

      // Rule 3: Comp Off / Alternative working day -> consider as a normal day
      const isNormalOverride = typeLight.includes('comp off') || typeLight.includes('alternate') || typeLight.includes('replacement');

      if (isNormalOverride) {
        if (hasClockIn) return { status: "present", label: typeOfWork };
        return { status: "absent", label: typeOfWork };
      }

      // Leave/Absent/Unpaid -> Absent
      if (typeLight.includes('absent') || typeLight.includes('leave') || typeLight.includes('unpaid')) {
        return { status: "absent", label: typeOfWork };
      }

      // Rule 2: If actually clocked in on weekend -> show Present
      if (isWeekend && hasClockIn) {
        return { status: "present", label: typeOfWork || "Present" };
      }

      // Rule 1: Weekend days must NOT show as Present by default -> gray
      if (isWeekend || typeLight.includes('weekend')) {
        return { status: "weekend", label: "Weekend" };
      }

      // Default for normal days with record
      if (hasClockIn) return { status: "present", label: typeOfWork || "Present" };

      // If it's a past date and record exists but no clock in
      const nowZero = new Date();
      nowZero.setHours(0, 0, 0, 0);
      if (dayDate < nowZero) return { status: "absent", label: typeOfWork || "Absent" };

      return null;
    }

    // 3. No History Record logic
    const nowZero = new Date();
    nowZero.setHours(0, 0, 0, 0);

    if (dayDate < nowZero) {
      if (isWeekend) return { status: "weekend", label: "Weekend" };
      return { status: "absent", label: "Absent" };
    }

    if (isWeekend) return { status: "weekend", label: "Weekend" };

    return null;
  }

  return (
    <div className="grid grid-cols-7 gap-2 text-center text-sm">
      {/* Weekday header */}
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
        <div
          key={d}
          className="p-2 font-semibold text-indigo-700 bg-gray-100 rounded-lg"
        >
          {d}
        </div>
      ))}

      {/* Padding before 1st day */}
      {Array.from({ length: startDay }).map((_, i) => (
        <div
          key={"pad" + i}
          className="h-16 rounded-xl bg-gray-50 border border-gray-100"
        />
      ))}

      {/* Actual days */}
      {daysArray.map((day) => {
        const { status, label } = getStatus(day) || {};
        const dayOfWeek = new Date(year, month, day).getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Sunday and Saturday
        const isToday = todayDate === day;

        let baseClasses =
          "h-16 rounded-xl flex flex-col items-center justify-center border text-sm transition relative overflow-hidden group";

        // background based on type
        if (status === "holiday") {
          baseClasses += " bg-yellow-50 border-yellow-200 text-yellow-800";
        } else if (status === "absent") {
          baseClasses += " bg-red-50 border-red-200 text-red-800";
        } else if (status === "present") {
          baseClasses += " bg-emerald-50 border-emerald-200 text-emerald-800";
        } else if (status === "weekend" || isWeekend) {
          baseClasses += " bg-gray-50 border-gray-100 text-gray-400";
        } else {
          baseClasses += " bg-white border-gray-100";
        }

        if (isToday) {
          baseClasses +=
            " ring-2 ring-indigo-500 ring-offset-1 z-10 font-bold";
        }

        const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const isSelected = selectedDate === dateStr;

        if (isSelected) {
          baseClasses += " ring-2 ring-indigo-600 bg-indigo-50 transform scale-[1.02]";
        }

        return (
          <div
            key={day}
            className={`${baseClasses} cursor-pointer hover:shadow-md hover:border-indigo-200`}
            onClick={() => onDateClick(day)}
            title={label} // Simple tooltip
          >
            <div>{day}</div>

            {/* Today label */}
            {isToday && <div className="text-[10px] uppercase font-bold text-indigo-500 mt-0.5">Today</div>}

            {/* Status dots */}
            {!isToday && status === "present" && (
              <span className="mt-1 w-2 h-2 rounded-full bg-emerald-500" />
            )}
            {!isToday && status === "absent" && (
              <span className="mt-1 w-2 h-2 rounded-full bg-red-500" />
            )}
            {!isToday && status === "holiday" && (
              <div className="flex flex-col items-center">
                <span className="mt-1 w-2 h-2 rounded-full bg-yellow-500" />
                {/* Optional: Show tiny holiday name if space permits or just dot */}
              </div>
            )}

            {/* Hover Tooltip (Custom) */}
            {label && (
              <div className="absolute inset-0 bg-black/80 text-white text-[10px] flex items-center justify-center p-1 text-center opacity-0 group-hover:opacity-100 transition-opacity z-20">
                {label}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ------------ MAIN ATTENDANCE PAGE ------------ */
export default function Attendance() {
  const [now, setNow] = useState(new Date());

  // Use a single Date state for the current view (defaults to today)
  const [currentViewDate, setCurrentViewDate] = useState(new Date());

  // Derived state helper
  const month = currentViewDate.getMonth();
  const year = currentViewDate.getFullYear();

  const [history, setHistory] = useState([]);
  const [leaves, setLeaves] = useState([]);

  useEffect(() => {
    const fetchLeaves = async () => {
      try {
        const userStr = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
        if (!userStr) return;
        const parsedToken = JSON.parse(userStr);
        const EMP_ID = parsedToken.user?.employee_id || parsedToken.user?.id;

        const res = await fetch(`/api/leave/my-leaves/${EMP_ID}?limit=1000`, {
          headers: { Authorization: `Bearer ${parsedToken.token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setLeaves(data.rows || data || []);
        }
      } catch (e) {
        console.error("Failed to fetch leaves for calendar", e);
      }
    };
    fetchLeaves();
  }, [currentViewDate]);

  // Clock state
  const [clockedIn, setClockedIn] = useState(false);
  const [clockInTime, setClockInTime] = useState(null);
  const [sessionDuration, setSessionDuration] = useState("00:00:00");

  // Filter state
  const [selectedDateFilter, setSelectedDateFilter] = useState(null); // YYYY-MM-DD
  const { showNotification } = useNotification();

  // Real Holidays State
  const [holidays, setHolidays] = useState([]);

  // Attendance Override State
  const [overrideRequests, setOverrideRequests] = useState({}); // Map: date -> request
  const [isOverrideModalOpen, setIsOverrideModalOpen] = useState(false);
  const [overrideForm, setOverrideForm] = useState({ date: "", reason: "" });
  const [isSubmittingOverride, setIsSubmittingOverride] = useState(false);

  // Fetch Holidays on Mount or Year Change
  useEffect(() => {
    const fetchHolidays = async () => {
      try {
        const data = await holidayApi.getHolidays(year);
        setHolidays(data);
      } catch (e) {
        console.error("Failed to fetch holidays", e);
      }
    };
    fetchHolidays();
  }, [year]);

  // Live system time & Session Timer
  useEffect(() => {
    const t = setInterval(() => {
      const nowTime = new Date();
      setNow(nowTime);

      if (clockedIn && clockInTime) {
        const diff = nowTime - new Date(clockInTime);
        const hours = Math.floor(diff / 3600000);
        const minutes = Math.floor((diff % 3600000) / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        setSessionDuration(
          `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
        );
      }
    }, 1000);
    return () => clearInterval(t);
  }, [clockedIn, clockInTime]);

  // Fetch History & Status on Mount & Poll
  useEffect(() => {
    fetchHistory();
    fetchStatus();
    fetchOverrideRequests();

    const interval = setInterval(() => {
      fetchHistory();
      // Poll status too if multiple tabs open
      fetchStatus();
      fetchOverrideRequests();
    }, 5000);
    return () => clearInterval(interval);
  }, [currentViewDate, selectedDateFilter]); // Refetch on filter change or date change

  const fetchStatus = async () => {
    try {
      const userStr = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      const token = userStr ? JSON.parse(userStr).token : "";
      const res = await fetch("/api/time/status", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setClockedIn(data.clockedIn);
        setClockInTime(data.loginTime ? new Date(data.loginTime) : null);
      }
    } catch (e) {
      console.error("Failed to fetch status", e);
    }
  };

  const fetchOverrideRequests = async () => {
    try {
      const userStr = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!userStr) return;
      const token = JSON.parse(userStr).token;

      const res = await fetch("/api/attendance/my-override-requests", {
        headers: { "Authorization": `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        const map = {};
        // Map pending requests by ISO Date string for lookup
        data.forEach(req => {
          // Normalize date to YYYY-MM-DD (Local) to match history rows
          const d = new Date(req.date);
          const dateStr = d.toLocaleDateString('en-CA'); // YYYY-MM-DD format
          // Only keep the LATEST request (first one encountered due to DESC sort)
          if (!map[dateStr]) {
            map[dateStr] = req;
          }
        });
        setOverrideRequests(map);
      }
    } catch (e) {
      console.error("Failed to fetch override requests", e);
    }
  };

  const fetchHistory = async () => {
    try {
      const userStr = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      const token = userStr ? JSON.parse(userStr).token : "";

      // Build Query String
      let query = "";
      if (selectedDateFilter) {
        query = `?date=${selectedDateFilter}`;
      } else {
        // Send actual month (1-12) based on currentViewDate
        // Note: currentViewDate.getMonth() is 0-indexed, so we add 1.
        query = `?month=${month + 1}&year=${year}`;
      }

      // Send limit=100 to ensure we get the full month's data (backend defaults to 10)
      const res = await fetch(`/api/time/history${query}&limit=100`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.history && Array.isArray(data.history)) {
          setHistory(data.history);
        } else if (Array.isArray(data)) {
          setHistory(data);
        } else {
          setHistory([]);
        }
      }
    } catch (e) {
      console.error("Failed to fetch history", e);
    }
  };

  const handleDateClick = (day) => {
    const clickedDate = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    // Toggle: if already selected, clear it (show month view)
    if (selectedDateFilter === clickedDate) {
      setSelectedDateFilter(null);
    } else {
      setSelectedDateFilter(clickedDate);
    }
  };

  async function toggleClock() {
    // Determine action
    const isLogin = !clockedIn;
    const url = isLogin ? "/api/time/login" : "/api/time/logout";

    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const token = JSON.parse(storedUser).token;

      // Check if Today is a Holiday
      const todayDateStr = new Date().toISOString().split('T')[0];
      const isHoliday = holidays.find(h => h.date === todayDateStr);

      // If It's a holiday, show confirm or warning (but for now user logic says "Allow", sync just visuals usually, 
      // but user request says "Disable Clock In". 
      // STRICT REQUIREMENT: "Disable Clock In / Clock Out"
      if (isHoliday) {
        showNotification({
          title: "Holiday",
          message: `Today is ${isHoliday.name}. Attendance not required.`,
          type: "warning"
        });
        return; // Block
      }

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        const nowTime = new Date();
        setClockedIn(isLogin);
        setClockInTime(isLogin ? nowTime : null);

        const timeStr = nowTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });

        let alertMsg;
        let alertType = "attendance";
        let alertIcon;

        if (isLogin) {
          alertMsg = `Work started at ${timeStr}`;
          alertIcon = <div className="w-3 h-3 rounded-full bg-emerald-500"></div>;
        } else {
          alertMsg = `Work ended at ${timeStr}`;
          alertIcon = <div className="w-3 h-3 rounded-full bg-red-500"></div>;
        }

        // Check data.log.late_minutes as robust fallback
        if (data.log && data.log.late_minutes > 0) {
          alertMsg = `You are late by ${data.log.late_minutes} minutes.`;
          alertType = "warning";
          alertIcon = "⚠️";
        }
        else if (data.lateAlert) {
          alertMsg = data.lateAlert;
          alertType = "warning";
          alertIcon = "⚠️";
        }

        showNotification({
          title: isLogin ? "Clocked In" : "Clocked Out",
          message: alertMsg,
          type: alertType,
          icon: alertIcon
        });
        fetchHistory();
        fetchStatus(); // Re-sync status
      } else {
        let errorMsg = "Request failed";
        try {
          const d = await response.json();
          errorMsg = d.message || errorMsg;
        } catch (e) {
          errorMsg = `Server Error (${response.status})`;
        }
        throw new Error(errorMsg);
      }

    } catch (err) {
      showNotification({
        title: "Error",
        message: err.message,
        type: "error"
      });
    }
  }

  const handleRequestCorrection = (date) => {
    setOverrideForm({ date: date || "", reason: "" });
    setIsOverrideModalOpen(true);
  };

  const handleSubmitOverride = async () => {
    if (!overrideForm.date || !overrideForm.reason) {
      return showNotification({ message: "Please fill all fields", type: "error" });
    }

    setIsSubmittingOverride(true);
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const token = JSON.parse(storedUser).token;

      const res = await fetch("/api/attendance/request-override", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          date: overrideForm.date,
          reason: overrideForm.reason
        })
      });

      if (res.ok) {
        showNotification({ title: "Success", message: "Correction request submitted", type: "success" });
        setIsOverrideModalOpen(false);
        setOverrideForm({ date: "", reason: "" });
        fetchOverrideRequests(); // Refresh requests to update pending status
      } else {
        const error = await res.json();
        showNotification({ message: error.error || "Failed to submit request", type: "error" });
      }
    } catch (err) {
      console.error(err);
      showNotification({ message: "Failed to submit request", type: "error" });
    } finally {
      setIsSubmittingOverride(false);
    }
  };

  const handleCancelRequest = async (requestId) => {
    if (!requestId) return;
    if (!window.confirm("Are you sure you want to cancel this request?")) return;

    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const token = JSON.parse(storedUser).token;

      const res = await fetch(`/api/attendance/cancel-override/${requestId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (res.ok) {
        showNotification({ title: "Success", message: "Request cancelled", type: "success" });
        fetchOverrideRequests();
      } else {
        const error = await res.json();
        showNotification({ message: error.error || "Failed to cancel request", type: "error" });
      }
    } catch (err) {
      console.error(err);
      showNotification({ message: "Failed to cancel request", type: "error" });
    }
  };

  function prevMonth() {
    setCurrentViewDate(d => {
      const newDate = new Date(d);
      newDate.setMonth(newDate.getMonth() - 1);
      return newDate;
    });
    setSelectedDateFilter(null); // Clear specific date on month change
  }

  function nextMonth() {
    setCurrentViewDate(d => {
      const newDate = new Date(d);
      newDate.setMonth(newDate.getMonth() + 1);
      return newDate;
    });
    setSelectedDateFilter(null); // Clear specific date on month change
  }

  return (
    <div className="space-y-8">
      {/* TOP: CALENDAR & CLOCK */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* LEFT: CALENDAR */}
        <div className="lg:col-span-3 bg-white p-6 rounded-2xl shadow-lg">
          <h2 className="text-2xl font-semibold text-indigo-700 mb-4">
            Monthly Attendance View
          </h2>

          <div className="mb-6 flex justify-between items-center">
            <button className="p-2 rounded-full hover:bg-gray-100" onClick={prevMonth}>◀</button>
            <div className="font-bold text-xl">{MONTH_NAMES[month]} {year}</div>
            <button className="p-2 rounded-full hover:bg-gray-100" onClick={nextMonth}>▶</button>
          </div>

          <Calendar
            month={month}
            year={year}
            onDateClick={handleDateClick}
            selectedDate={selectedDateFilter}
            holidays={holidays}
            history={history}
            leaves={leaves}
          />

          <div className="mt-6 pt-4 border-t text-sm text-gray-700 flex flex-wrap gap-4">
            <span className="inline-flex items-center"><span className="w-3 h-3 rounded-full bg-emerald-500 mr-1" />Present</span>
            <span className="inline-flex items-center"><span className="w-3 h-3 rounded-full bg-red-500 mr-1" />Leave/Absent</span>
            <span className="inline-flex items-center"><span className="w-3 h-3 rounded-full bg-yellow-400 mr-1" />Holiday</span>
            <span className="inline-flex items-center"><span className="w-3 h-3 rounded-full bg-gray-400 mr-1" />Weekend</span>
          </div>
        </div>

        {/* RIGHT: CLOCK */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-lg text-center flex flex-col justify-center">
          <h2 className="text-2xl font-semibold text-indigo-700 mb-2">Clock Status</h2>
          <div className="text-sm text-gray-500 font-medium mb-3">{formatFullDateTime(now)}</div>
          <div className="text-5xl font-extrabold text-emerald-500 mb-2">{formatClockTime(now)}</div>
          {clockedIn && (
            <div className="text-lg font-semibold text-indigo-600 mb-2 bg-indigo-50 inline-block px-4 py-1 rounded-full">
              Session: {sessionDuration}
            </div>
          )}
          <div className="text-xs text-gray-400 mb-6">System Timezone: <span className="font-semibold">{getSystemTimezone()}</span></div>

          <button
            onClick={toggleClock}
            className={`btn-effect w-full py-3 px-6 rounded-lg text-white font-semibold ${clockedIn ? "bg-red-600" : "bg-emerald-500"}`}
          >
            {clockedIn ? "Clock Out" : "Clock In"}
          </button>
          <p className="text-sm text-gray-500 mt-3">{clockedIn ? "Clocked In" : "Ready to start your day."}</p>
        </div>
      </div>
      {/* BOTTOM: HISTORY */}
      <div className="bg-white p-6 rounded-2xl shadow-lg">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
          <h2 className="text-xl font-semibold text-indigo-700">
            Attendance History {selectedDateFilter ? `(${selectedDateFilter})` : `(${MONTH_NAMES[month]} ${year})`}
          </h2>
          <div className="flex gap-2 w-full md:w-auto">
            <button
              onClick={() => handleRequestCorrection("")}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg shadow hover:bg-purple-700 transition font-medium w-full md:w-auto"
            >
              Request Correction
            </button>
            <button
              onClick={() => downloadCSV(history, `My_Attendance_${MONTH_NAMES[month]}_${year}.csv`)}
              className="px-4 py-2 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition font-medium w-full md:w-auto"
            >
              Export CSV
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left border-collapse">
            <thead>
              <tr className="text-gray-500 border-b">
                <th className="py-3 px-2">Employee Name</th>
                <th className="py-3 px-2">Date</th>
                <th className="py-3 px-2">Login Time</th>
                <th className="py-3 px-2">Logout Time</th>
                <th className="py-3 px-2">Total Hours</th>
                <th className="py-3 px-2">Type of Work</th>
                <th className="py-3 px-2 w-[180px]">Status</th> {/* Added Action Column */}
              </tr>
            </thead>
            <tbody className="text-sm">
              {Array.isArray(history) && history.length > 0 ? history.map((row) => {
                // Use simple YYYY-MM-DD match
                const dateKey = row.date;
                const pendingReq = overrideRequests[dateKey];
                const isAbsentOrLeave =
                  row.typeOfWork &&
                  (row.typeOfWork.includes('Leave') ||
                    row.typeOfWork.includes('Not Clock In') ||
                    row.typeOfWork === 'Not Login' ||
                    row.typeOfWork === 'Absent' ||
                    row.typeOfWork === 'Unpaid');

                const isStubTime = (time) => {
                  if (!time) return true;
                  const d = new Date(time);
                  return d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;
                };

                return (
                  <tr key={row.id} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-2 font-medium">{row.name}</td>
                    <td className="py-3 px-2">{formatDateOnly(row.date)}</td>
                    <td className="py-3 px-2 text-indigo-600">
                      {!isStubTime(row.loginTime) ? formatTimeOnly(row.loginTime) : "00:00:00"}
                    </td>
                    <td className="py-3 px-2 text-red-500">
                      {!isStubTime(row.logoutTime) ? formatTimeOnly(row.logoutTime) : "-"}
                    </td>
                    <td className="py-3 px-2 font-semibold text-gray-700 text-xs">{row.totalHours || "00:00:00"}</td>
                    <td className="py-3 px-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold
                        ${row.typeOfWork && row.typeOfWork.includes('Working') ? 'bg-blue-100 text-blue-700' : ''}
                        ${row.typeOfWork === 'Full Day' || row.typeOfWork === 'Present' ? 'bg-green-100 text-green-700' : ''}
                        ${row.typeOfWork === 'Half-Day Leave' ? 'bg-yellow-100 text-yellow-700' : ''}
                        ${(row.typeOfWork && (row.typeOfWork.includes('Leave') || row.typeOfWork.includes('Not Clock In') || row.typeOfWork.includes('Not Login') || row.typeOfWork === 'Absent' || row.typeOfWork === 'Unpaid' || row.typeOfWork === 'Comp Off') && row.typeOfWork !== 'Half-Day Leave') ? 'bg-red-100 text-red-700' : ''}
                        ${row.typeOfWork === 'Weekend' || row.typeOfWork === 'Not Clocked In' ? 'bg-gray-100 text-gray-500' : ''}
                        ${!['Full Day', 'Present', 'Half-Day Leave', 'Absent', 'Unpaid', 'Weekend', 'Not Clocked In', 'Comp Off'].includes(row.typeOfWork) && !row.typeOfWork?.includes('Leave') && !row.typeOfWork?.includes('Not Clock In') && !row.typeOfWork?.includes('Not Login') && !row.typeOfWork?.includes('Working') ? 'bg-gray-100 text-gray-700' : ''}
                      `}>
                        {row.typeOfWork}
                      </span>
                    </td>
                    <td className="py-3 px-2">
                      {/* Override/Pending Status Logic */}
                      {pendingReq && pendingReq.status === 'PENDING' ? (
                        <div className="flex items-center">
                          <span className="inline-flex items-center px-2 py-1 rounded bg-yellow-100 text-yellow-800 text-xs font-medium">
                            Pending Correction
                          </span>
                          <button
                            onClick={() => handleCancelRequest(pendingReq.id)}
                            className="ml-2 text-xs text-red-500 hover:text-red-700 underline"
                          >
                            Cancel
                          </button>
                        </div>

                      ) : pendingReq && pendingReq.status === 'REJECTED' && isAbsentOrLeave ? (
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-xs text-red-600 font-bold">Rejected</span>
                          <button
                            onClick={() => handleRequestCorrection(dateKey)}
                            className="text-xs text-purple-600 hover:underline"
                          >
                            Re-Apply
                          </button>
                        </div>
                      ) : isAbsentOrLeave ? (
                        <button
                          onClick={() => handleRequestCorrection(dateKey)}
                          className="text-white bg-purple-600 hover:bg-purple-700 px-2 py-1 rounded text-xs transition"
                        >
                          Request Correction
                        </button>
                      ) : (
                        <span className="text-gray-400 text-xs">-</span>
                      )}
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan="7" className="text-center py-4 text-gray-400">No attendance records found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {/* ATTENDANCE OVERRIDE MODAL */}
      {
        isOverrideModalOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in slide-in-from-bottom-5">
              <div className="flex justify-between items-center p-6 border-b bg-slate-50">
                <h3 className="text-xl font-bold text-slate-800">Request Attendance Correction</h3>
                <button onClick={() => setIsOverrideModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                  <X size={20} className="text-slate-500" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500 outline-none transition-all"
                    value={overrideForm.date}
                    onChange={(e) => setOverrideForm({ ...overrideForm, date: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Reason</label>
                  <textarea
                    className="w-full p-3 border border-slate-200 rounded-xl h-24 focus:ring-2 focus:ring-purple-500 outline-none transition-all resize-none"
                    placeholder="e.g., Forgot to clock in, system error..."
                    value={overrideForm.reason}
                    onChange={(e) => setOverrideForm({ ...overrideForm, reason: e.target.value })}
                  ></textarea>
                </div>
              </div>

              <div className="p-6 border-t bg-slate-50">
                <button
                  onClick={handleSubmitOverride}
                  disabled={isSubmittingOverride}
                  className="w-full py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow-lg shadow-purple-200 transition-all disabled:opacity-50"
                >
                  {isSubmittingOverride ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </div>
          </div>
        )
      }
    </div >
  );
}
