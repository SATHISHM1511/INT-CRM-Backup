import React, { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNotification } from "../../context/NotificationContext";
import { addMessage } from "../../utils/messageStore";
import { downloadCSV } from "../../utils/csvExport";
import { holidayApi } from "../../utils/api";
import { X, FileText, BarChart2, Search, ChevronDown } from "lucide-react";
import UserAvatar from "../../components/common/meet/UserAvatar";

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
function Calendar({ month, year, holidays = [], leaves = [], onDateSelect, selectedDate }) {
  const totalDays = new Date(year, month + 1, 0).getDate(); // days in month
  const startDay = new Date(year, month, 1).getDay(); // 0 = Sun

  const today = new Date();
  const isSameMonthYear =
    today.getMonth() === month && today.getFullYear() === year;
  const todayDate = isSameMonthYear ? today.getDate() : null;

  const daysArray = Array.from({ length: totalDays }, (_, i) => i + 1);

  function getStatus(day) {
    // Format: YYYY-MM-DD
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    // 1. Check Holiday (Top Priority)
    const holiday = holidays.find(h => h.date === dateStr);
    if (holiday) return { status: "holiday", label: holiday.name };

    const currentCheckDate = new Date(year, month, day);
    currentCheckDate.setHours(0, 0, 0, 0);

    // 1.5 CHECK LEAVES RANGE (Full Date Marking Rule)
    const checkDTime = currentCheckDate.getTime();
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

    const dayOfWeek = currentCheckDate.getDay();
    const isWeekend = dayOfWeek === 0; // Sunday ONLY

    const nowZero = new Date();
    nowZero.setHours(0, 0, 0, 0);

    // Simplistic Absent logic for visual consistency, but handled accurately by Holiday check above.
    if (currentCheckDate < nowZero && !isWeekend) {
      // return { status: "absent", label: "Absent" }; // Maybe don't assume absent for Admin view context
    }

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
        const isWeekend = dayOfWeek === 0; // Sunday ONLY
        const isToday = todayDate === day;

        // Construct full date string for this cell
        const cellDateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const isSelected = selectedDate === cellDateStr;

        let baseClasses =
          "h-16 rounded-xl flex flex-col items-center justify-center border text-sm transition relative overflow-hidden group cursor-pointer hover:shadow-md";

        // background based on type
        if (status === "holiday") {
          baseClasses += " bg-yellow-50 border-yellow-200 text-yellow-800";
        } else if (status === "absent") {
          baseClasses += " bg-red-50 border-red-200 text-red-800";
        } else if (isWeekend) {
          baseClasses += " bg-gray-50 border-gray-100 text-gray-400";
        } else {
          baseClasses += " bg-white border-gray-100";
        }

        if (isToday) {
          baseClasses +=
            " ring-2 ring-indigo-500 ring-offset-1 z-10 font-bold";
        }

        // Selected highlight (overrides some defaults or adds to them)
        if (isSelected) {
          baseClasses += " ring-2 ring-indigo-400 bg-indigo-50 z-20";
        }

        return (
          <div
            key={day}
            className={baseClasses}
            title={label}
            onClick={() => onDateSelect && onDateSelect(cellDateStr)}
          >
            <div>{day}</div>

            {/* Today label */}
            {isToday && <div className="text-[10px] uppercase font-bold text-indigo-500 mt-0.5">Today</div>}

            {/* Status dots */}
            {!isToday && status === "holiday" && (
              <span className="mt-1 w-2 h-2 rounded-full bg-yellow-500" />
            )}

            {/* Tooltip */}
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

        const res = await fetch(`/api/leave/status?limit=1000`, {
          headers: { Authorization: `Bearer ${parsedToken.token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setLeaves(data || []);
        }
      } catch (e) {
        console.error("Failed to fetch leaves for admin calendar", e);
      }
    };
    fetchLeaves();
  }, [currentViewDate]);

  // Initialize with today's date in YYYY-MM-DD
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  // PAGINATION STATE
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Clock state
  const [clockedIn, setClockedIn] = useState(false);
  const [clockInTime, setClockInTime] = useState(null);
  const [sessionDuration, setSessionDuration] = useState("00:00:00");
  const { showNotification } = useNotification();

  // Modal State
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isListModalOpen, setIsListModalOpen] = useState(false); // New state for list modal
  const [detailsUser, setDetailsUser] = useState(null); // For detailed attendance modal

  // ── SEARCH & FILTER STATE ──────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");

  // ── REPORT MODAL STATE ─────────────────────────────────────────
  const [reportUser, setReportUser] = useState(null); // user row that was clicked
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportTab, setReportTab] = useState("weekly"); // "weekly" | "monthly" | "yearly"

  // Weekly picker state
  const [reportWeekStart, setReportWeekStart] = useState("");
  const [reportWeekEnd, setReportWeekEnd] = useState("");

  // Monthly picker state (YYYY-MM)
  const [reportMonth, setReportMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  // Yearly picker state
  const [reportYear, setReportYear] = useState(String(new Date().getFullYear()));

  // Report result state
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");

  // OWN REQUESTS STATE (For Admin's own attendance)
  const [isOverrideModalOpen, setIsOverrideModalOpen] = useState(false);
  const [overrideForm, setOverrideForm] = useState({ date: "", reason: "" });
  const [isSubmittingOverride, setIsSubmittingOverride] = useState(false);
  // Separate state for Admin's own requests vs Requests to Approve
  const [myOverrideRequests, setMyOverrideRequests] = useState({});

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

  // Fetch History & Status
  useEffect(() => {
    fetchHistory();
    fetchStatus();
    const interval = setInterval(() => {
      fetchHistory();
      fetchStatus();
    }, 5000); // Poll every 5s
    return () => clearInterval(interval);
  }, [selectedDate, currentViewDate, currentPage]); // Refetch when page changes

  // Reset page when date changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedDate]);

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

  const fetchHistory = async () => {
    try {
      const userStr = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      const token = userStr ? JSON.parse(userStr).token : "";

      // NOTE: The previous code didn't seem to filter by month/year in admin view unless selectedDate was empty, 
      // but selectedDate is initialized to today. 
      // However, the original code had:
      // const res = await fetch(`/api/time/history?date=${selectedDate}`...
      // It didn't seem to use month/year variables in the query for Admin?
      // Re-reading original code:
      // "const res = await fetch(`/api/time/history?date=${selectedDate}`..."
      // It DOES NOT use month/year states for fetching in Admin view (unlike Employee view).
      // So month/year states in Admin only affect the Calendar display.

      const res = await fetch(`/api/time/history?date=${selectedDate}&page=${currentPage}&limit=10`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();

        // Handle New Paginated Response vs Legacy Array
        if (data.history && Array.isArray(data.history)) {
          setHistory(data.history);
          setTotalPages(data.pagination.totalPages || 1);
          // Verify we don't cause infinite loop if server returns different page (unlikely)
          if (data.pagination.currentPage !== currentPage) {
            // only update if drastically different, otherwise rely on state
          }
        } else if (Array.isArray(data)) {
          setHistory(data);
          setTotalPages(1);
        } else {
          console.error("API returned invalid format:", data);
          setHistory([]);
        }
      }
    } catch (e) {
      console.error("Failed to fetch history", e);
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

  function prevMonth() {
    setCurrentViewDate(d => {
      const newDate = new Date(d);
      newDate.setMonth(newDate.getMonth() - 1);
      return newDate;
    });
    // Reset to default sort (Today) as per requirement: "Attendance History should reset to default behavior"
    setSelectedDate(new Date().toISOString().split('T')[0]);
  }

  function nextMonth() {
    setCurrentViewDate(d => {
      const newDate = new Date(d);
      newDate.setMonth(newDate.getMonth() + 1);
      return newDate;
    });
    // Reset to default sort (Today)
    setSelectedDate(new Date().toISOString().split('T')[0]);
  }

  // Real Holidays State
  const [holidays, setHolidays] = useState([]);

  // Attendance Override Requests State
  const [overrideRequests, setOverrideRequests] = useState([]);

  // State for showing the "Change Type of Work" options
  const [showTypeSelect, setShowTypeSelect] = useState(null);

  // Fetch Holidays
  useEffect(() => {
    const fetchHolidays = async () => {
      try {
        const data = await holidayApi.getHolidays(year);
        setHolidays(data);
      } catch (e) {
        console.error(e);
      }
    };
    fetchHolidays();
  }, [year]);

  // Fetch Override Requests
  useEffect(() => {
    const fetchOverrideRequests = async () => {
      try {
        const userStr = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
        if (!userStr) return;
        const token = JSON.parse(userStr).token;

        const res = await fetch("/api/attendance/override-requests?status=PENDING", {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (res.ok) {
          const data = await res.json();
          setOverrideRequests(data);
        }
      } catch (e) {
        console.error("Failed to fetch override requests", e);
      }
    };
    fetchOverrideRequests();
    fetchMyOverrideRequests();
    const interval = setInterval(() => {
      fetchOverrideRequests();
      fetchMyOverrideRequests();
    }, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, []);

  // Fetch Own Override Requests
  const fetchMyOverrideRequests = async () => {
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
        setMyOverrideRequests(map);
      }
    } catch (e) {
      console.error("Failed to fetch my override requests", e);
    }
  };

  const handleApproveReject = async (requestId, action, typeOfWork = 'Full Day') => {
    try {
      const userStr = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      const token = userStr ? JSON.parse(userStr).token : "";

      const res = await fetch(`/api/attendance/approve-override/${requestId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action, typeOfWork })
      });

      if (res.ok) {
        showNotification({
          title: "Success",
          message: `Request ${action.toLowerCase()}d successfully`,
          type: "success"
        });
        setOverrideRequests(prev => prev.filter(req => req.id !== requestId));
        setIsModalOpen(false);
        setSelectedRequest(null);
        setShowTypeSelect(null);
        // Refresh attendance history
        fetchHistory();
      } else {
        const error = await res.json();
        showNotification({
          message: error.error || "Failed to process request",
          type: "error"
        });
      }
    } catch (err) {
      console.error(err);
      showNotification({
        message: "Failed to process request",
        type: "error"
      });
    }
  };

  const openCorrectionModal = (request) => {
    setSelectedRequest(request);
    setIsModalOpen(true);
  };

  /* -------------------------------------------------------------
     ADMIN OWN CORRECTION HANDLERS (Identical to Employee)
     ------------------------------------------------------------- */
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
        fetchMyOverrideRequests(); // Refresh requests to update pending status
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
        fetchMyOverrideRequests();
      } else {
        const error = await res.json();
        showNotification({ message: error.error || "Failed to cancel request", type: "error" });
      }
    } catch (err) {
      console.error(err);
      showNotification({ message: "Failed to cancel request", type: "error" });
    }
  };

  // ── FILTERED HISTORY (search + role filter) ──────────────────
  const filteredHistory = Array.isArray(history)
    ? history.filter((row) => {
        const matchesSearch =
          !searchQuery ||
          (row.name || "").toLowerCase().includes(searchQuery.toLowerCase());
        const matchesRole =
          roleFilter === "All" ||
          (row.role || "").toUpperCase() === roleFilter.toUpperCase();
        return matchesSearch && matchesRole;
      })
    : [];

  // ── DYNAMIC COUNTS ────────────────────────────────────────────
  const allCount = Array.isArray(history) ? history.length : 0;
  const adminCount = Array.isArray(history)
    ? history.filter((r) => (r.role || "").toUpperCase() === "ADMIN").length
    : 0;
  const employeeCount = Array.isArray(history)
    ? history.filter((r) => (r.role || "").toUpperCase() === "EMPLOYEE").length
    : 0;

  const displayCount =
    roleFilter === "All" ? allCount : roleFilter === "Admin" ? adminCount : employeeCount;

  // ── REPORT HELPERS ────────────────────────────────────────────
  /**
   * Derive Monday and Sunday from any date string.
   */
  function getWeekBounds(dateStr) {
    const d = new Date(dateStr + "T00:00:00");
    const day = d.getDay(); // 0=Sun
    const diffToMon = day === 0 ? -6 : 1 - day;
    const mon = new Date(d);
    mon.setDate(d.getDate() + diffToMon);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return {
      start: mon.toISOString().split("T")[0],
      end: sun.toISOString().split("T")[0],
    };
  }

  function openReportModal(row) {
    setReportUser(row);
    setReportData(null);
    setReportError("");
    setReportTab("weekly");
    // Default week = current week
    const bounds = getWeekBounds(new Date().toISOString().split("T")[0]);
    setReportWeekStart(bounds.start);
    setReportWeekEnd(bounds.end);
    setIsReportOpen(true);
  }

  function closeReportModal() {
    setIsReportOpen(false);
    setReportUser(null);
    setReportData(null);
    setReportError("");
  }

  // Sync week end when week start changes
  function handleWeekStartChange(val) {
    setReportWeekStart(val);
    const bounds = getWeekBounds(val);
    setReportWeekStart(bounds.start);
    setReportWeekEnd(bounds.end);
  }

  async function fetchReport() {
    if (!reportUser) return;
    setReportLoading(true);
    setReportError("");
    setReportData(null);

    try {
      const userStr =
        localStorage.getItem("workflow_user") ||
        sessionStorage.getItem("workflow_user");
      const token = userStr ? JSON.parse(userStr).token : "";

      let qs = `user_id=${reportUser.employee_id}&type=${reportTab}`;
      if (reportTab === "weekly") {
        if (!reportWeekStart || !reportWeekEnd) {
          setReportError("Please select a valid week.");
          setReportLoading(false);
          return;
        }
        qs += `&week_start=${reportWeekStart}&week_end=${reportWeekEnd}`;
      } else if (reportTab === "monthly") {
        qs += `&month=${reportMonth}`;
      } else {
        qs += `&year=${reportYear}`;
      }

      const res = await fetch(`/api/attendance-report/summary?${qs}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const err = await res.json();
        setReportError(err.error || "Failed to fetch report.");
      } else {
        const data = await res.json();
        setReportData(data);
      }
    } catch (e) {
      setReportError("Network error: " + e.message);
    } finally {
      setReportLoading(false);
    }
  }

  // Format seconds to HH:MM:SS
  function fmtSecs(secs) {
    const s = Math.max(0, Math.round(secs));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sc = s % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sc).padStart(2, "0")}`;
  }

  return (
    <div className="space-y-8">
      {/* TOP SECTION: CALENDAR + CLOCK */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* LEFT: CALENDAR */}
        <div className="lg:col-span-3 bg-white p-6 rounded-2xl shadow-lg">
          <h2 className="text-2xl font-semibold text-indigo-700 mb-4">
            Monthly Attendance View
          </h2>

          {/* Month header */}
          <div className="mb-6 flex justify-between items-center">
            <button className="p-2 rounded-full hover:bg-gray-100" onClick={prevMonth}>◀</button>
            <div className="font-bold text-xl">{MONTH_NAMES[month]} {year}</div>
            <button className="p-2 rounded-full hover:bg-gray-100" onClick={nextMonth}>▶</button>
          </div>

          <Calendar
            month={month}
            year={year}
            holidays={holidays}
            leaves={leaves}
            onDateSelect={setSelectedDate}
            selectedDate={selectedDate}
          />

          <div className="mt-6 pt-4 border-t text-sm text-gray-700 flex flex-wrap gap-4">
            <span className="inline-flex items-center"><span className="w-3 h-3 rounded-full bg-emerald-500 mr-1" />Present</span>
            <span className="inline-flex items-center"><span className="w-3 h-3 rounded-full bg-orange-500 mr-1" />Half Day</span>
            <span className="inline-flex items-center"><span className="w-3 h-3 rounded-full bg-red-500 mr-1" />Leave/Absent</span>
            <span className="inline-flex items-center"><span className="w-3 h-3 rounded-full bg-yellow-400 mr-1" />Holiday</span>
            <span className="inline-flex items-center"><span className="w-3 h-3 rounded-full bg-gray-400 mr-1" />Weekend</span>
          </div>
        </div>

        {/* RIGHT: CLOCK STATUS */}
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
      {/* BOTTOM SECTION: ATTENDANCE HISTORY */}
      <div className="bg-white p-6 rounded-2xl shadow-lg">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-semibold text-indigo-700">Attendance History</h2>

            {/* ── SEARCH INPUT ─────────────────────────────────── */}
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by name…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg shadow-sm focus:ring-2 focus:ring-indigo-200 outline-none w-44"
              />
            </div>

            {/* ── ROLE FILTER DROPDOWN ─────────────────────────── */}
            <div className="relative">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="appearance-none pl-3 pr-8 py-1.5 text-sm border border-gray-200 rounded-lg shadow-sm focus:ring-2 focus:ring-indigo-200 outline-none bg-white cursor-pointer"
              >
                <option value="All">All</option>
                <option value="Admin">Admin</option>
                <option value="Employee">Employee</option>
              </select>
              <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>

            {/* ── COUNT BADGE ──────────────────────────────────── */}
            <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-full text-xs font-semibold border border-indigo-100">
              {displayCount} {roleFilter === "All" ? "users" : roleFilter === "Admin" ? "admins" : "employees"}
            </span>

            {overrideRequests.length > 0 && (
              <button
                onClick={() => setIsListModalOpen(true)}
                className="flex items-center gap-2 px-3 py-1.5 bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition-colors text-sm font-semibold animate-pulse"
              >
                <span className="w-2 h-2 bg-red-600 rounded-full"></span>
                Correction Requests ({overrideRequests.length})
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2 w-full md:w-auto">
            <span className="text-gray-600 font-medium text-sm">Select Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 border rounded-lg shadow-sm focus:ring focus:ring-indigo-200 outline-none text-gray-700 w-full sm:w-auto"
            />
            <button
              onClick={() => downloadCSV(history, `Attendance_${selectedDate}.csv`)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg shadow hover:bg-indigo-700 transition w-full sm:w-auto"
            >
              Download CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left border-collapse">
            <thead>
              <tr className="text-gray-500 border-b">
                <th className="py-3 px-2">Name</th>
                <th className="py-3 px-2">Role</th>
                <th className="py-3 px-2">Date</th>
                <th className="py-3 px-2">Login Time</th>
                <th className="py-3 px-2">Logout Time</th>
                <th className="py-3 px-2">Total Hours</th>
                <th className="py-3 px-2">Type of Work</th>
                <th className="py-3 px-2 w-[180px]">Status</th>
                <th className="py-3 px-2 w-[100px]">Report</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {Array.isArray(filteredHistory) && filteredHistory.length > 0 ? filteredHistory.map((row) => {
                // Find pending request associated with this employee & date
                const pendingReq = overrideRequests.find(req => {
                  const rowEmpId = row.employee_id || (typeof row.id === 'string' ? row.id.split('_')[1] : null);
                  return (
                    String(req.employee_id) === String(rowEmpId) &&
                    new Date(req.date).toDateString() === new Date(row.date).toDateString()
                  );
                });

                const isLeave = row.typeOfWork === 'Leave' || row.typeOfWork === 'Absent';

                return (
                  <tr key={row.id} className="border-b hover:bg-gray-50 transition-colors group">
                    <td className="py-3 px-2">
                      <div
                        className="flex items-center gap-2 cursor-pointer hover:underline relative"
                        onClick={() => setDetailsUser(row)}
                        title={`Daily Activity for ${row.name}:\n\nSessions: ${row.sessions ? row.sessions.length : 0}\n\n${row.sessions ? row.sessions.map(s => `• ${formatTimeOnly(s.login)} - ${s.logout ? formatTimeOnly(s.logout) : 'Active'}`).join('\n') : 'No sessions'}`}
                      >
                        <UserAvatar user={{ name: row.name, photo: row.photo }} size="sm" />
                        <span className="font-medium text-indigo-700">{row.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-gray-600 text-xs uppercase font-semibold tracking-wide">{row.role}</td>
                    <td className="py-3 px-2">{formatDateOnly(row.date)}</td>
                    <td className="py-3 px-2 text-indigo-600">
                      {row.loginTime
                        ? formatTimeOnly(row.loginTime)
                        : <span className="py-3 px-2 font-semibold text-gray-700 text-xs">00:00:00</span>}
                    </td>
                    <td className="py-3 px-2 text-red-500">
                      {row.logoutTime ? formatTimeOnly(row.logoutTime) : "-"}
                    </td>
                    <td className="py-3 px-2 font-semibold text-gray-700 text-xs">{row.totalHours || "00:00:00"}</td>
                    <td className="py-3 px-2 flex items-center gap-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold
                        ${row.typeOfWork && row.typeOfWork.includes('Working') ? 'bg-blue-100 text-blue-700' : ''}
                        ${row.typeOfWork === 'Full Day' || row.typeOfWork === 'Present' ? 'bg-green-100 text-green-700' : ''}
                        ${(row.typeOfWork === 'Half Day Leave' || row.typeOfWork === 'Half-Day Leave') ? 'bg-orange-100 text-orange-700' : ''}
                        ${(row.typeOfWork && (row.typeOfWork.includes('Leave') || row.typeOfWork.includes('Not Clock In') || row.typeOfWork.includes('Not Login') || row.typeOfWork === 'Absent' || row.typeOfWork === 'Unpaid' || row.typeOfWork === 'Comp Off') && row.typeOfWork !== 'Half Day Leave' && row.typeOfWork !== 'Half-Day Leave') ? 'bg-red-100 text-red-700' : ''}
                        ${row.status === 'Not Clocked In' || row.typeOfWork === 'Not Clocked In' || row.typeOfWork === 'Weekend' ? 'bg-gray-100 text-gray-500' : ''}
                        ${!['Full Day', 'Present', 'Half Day Leave', 'Half-Day Leave', 'Absent', 'Unpaid', 'Not Clocked In', 'Weekend', 'Comp Off'].includes(row.typeOfWork) && !row.typeOfWork?.includes('Leave') && !row.typeOfWork?.includes('Not Clock In') && !row.typeOfWork?.includes('Not Login') && !row.typeOfWork?.includes('Working') && row.status !== 'Not Clocked In' ? 'bg-gray-100 text-gray-700' : ''}
                      `}>
                        {(() => {
                          if (row.status === 'Not Clocked In' || row.typeOfWork === 'Not Clocked In') {
                            return 'Not Clocked In';
                          }
                          if (row.typeOfWork === 'Leave' && (!row.loginTime || row.totalHours === '00:00:00')) {
                            return 'Leave (Not Clock In)';
                          }
                          return row.typeOfWork;
                        })()}
                      </span>

                      {/* CORRECTION INDICATOR (Requests to Approve) */}
                      {isLeave && pendingReq && (
                        <button
                          onClick={() => openCorrectionModal(pendingReq)}
                          className="flex items-center justify-center p-1 bg-green-100 text-green-700 rounded-full hover:bg-green-200 transition-colors ml-2"
                          title="Pending Correction Request"
                        >
                          <FileText size={14} className="stroke-[2.5px]" />
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-2">
                      {/* ADMIN OWN CORRECTION ACTIONS (Identical Logic to Employee) */}
                      {(() => {
                        const dateKey = row.date;
                        // Match my own requests
                        const myPendingReq = myOverrideRequests[dateKey];
                        // Only show for myself (compare by name or assume logged in user sees their own rows if filtering)
                        // Ideally check id, but row.id might be generic. 
                        // However, Admin usually sees EVERYONE. 
                        // We must ONLY show "Request Correction" if row.employee_id matches logged in user.

                        // Since we don't have logged in user ID easily in scope without decoding token again or prop,
                        // let's assume we can compare names or strictly rely on 'myPendingReq' existence?
                        // Wait, row contains everyone. Admin can't request correction for OTHERS here (that is approval).
                        // Admin can only request for THEMSELVES.
                        // We need to know if this row belongs to ME.

                        const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
                        if (!storedUser) return null;
                        const currentUser = JSON.parse(storedUser);
                        // row.employee_id is available. 
                        // Admin endpoint returns numeric ID for employees usually. 
                        // Admin ID is also numeric.
                        // Let's check if row.employee_id == currentUser.id or name matches.

                        // Convert both to string to be safe
                        const isMe = String(row.employee_id || row.id) === String(currentUser.id) || row.name === currentUser.name;

                        if (!isMe) return <span className="text-gray-400 text-xs">-</span>;

                        const isAbsentOrLeaveSelf = row.typeOfWork && (row.typeOfWork.includes('Leave') || row.typeOfWork === 'Absent' || row.typeOfWork === 'Unpaid');
                        const isFullDayOrPresent = !isAbsentOrLeaveSelf && (row.typeOfWork === 'Full Day' || row.typeOfWork === 'Present' || row.typeOfWork === 'Half Day');

                        if (isFullDayOrPresent) return <span className="text-gray-400 text-xs">-</span>;

                        if (myPendingReq && myPendingReq.status === 'PENDING') {
                          return (
                            <div className="flex items-center">
                              <span className="inline-flex items-center px-2 py-1 rounded bg-yellow-100 text-yellow-800 text-xs font-medium">
                                Pending
                              </span>
                              <button
                                onClick={() => handleCancelRequest(myPendingReq.id)}
                                className="ml-2 text-xs text-red-500 hover:text-red-700 underline"
                              >
                                Cancel
                              </button>
                            </div>
                          );
                        } else if (myPendingReq && myPendingReq.status === 'REJECTED' && isAbsentOrLeaveSelf) {
                          return (
                            <div className="flex flex-col items-start gap-1">
                              <span className="text-xs text-red-600 font-bold">Rejected</span>
                              <button
                                onClick={() => handleRequestCorrection(dateKey)}
                                className="text-xs text-purple-600 hover:underline"
                              >
                                Re-Apply
                              </button>
                            </div>
                          );
                        }

                        // Correction Action (Request Correction) - Only if Absent/Leave
                        if (isAbsentOrLeaveSelf) {
                          return (
                            <button
                              onClick={() => handleRequestCorrection(row.date)}
                              className="text-xs bg-indigo-50 text-indigo-600 px-2 py-1 rounded hover:bg-indigo-100 transition-colors font-medium border border-indigo-200"
                            >
                              Request Correction
                            </button>
                          );
                        }

                        return <span className="text-gray-400 text-xs">-</span>;
                      })()}
                    </td>
                    {/* ── REPORT BUTTON ───────────────────────── */}
                    <td className="py-3 px-2">
                      <button
                        onClick={() => openReportModal(row)}
                        title={`View report for ${row.name}`}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-200 rounded-lg text-xs font-semibold transition-colors"
                      >
                        <BarChart2 size={13} />
                        Report
                      </button>
                    </td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan="9" className="py-8 text-center text-gray-400">
                    {searchQuery || roleFilter !== "All"
                      ? "No users match your search or filter."
                      : "No attendance records found for this date."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION CONTROLS */}
        {totalPages > 1 && (
          <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-100">
            <div className="text-sm text-gray-500">
              Page <span className="font-semibold text-gray-800">{currentPage}</span> of <span className="font-semibold text-gray-800">{totalPages}</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors
                            ${currentPage === 1
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 shadow-sm'}`}
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors
                            ${currentPage === totalPages
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 shadow-sm'}`}
              >
                Next
              </button>
            </div>
          </div>
        )}

      </div>
      {/* USER DETAILS MODAL (CLICK) */}
      {detailsUser && createPortal(
        <div className="fixed top-0 left-0 right-0 bottom-0 bg-black/60 z-[9999] flex items-center justify-center backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md relative flex flex-col max-h-[85vh] h-fit overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b bg-indigo-50 rounded-t-2xl flex-none">
              <div className="flex items-center gap-3">
                <UserAvatar user={{ name: detailsUser.name, photo: detailsUser.photo }} size="md" />
                <div>
                  <h3 className="text-xl font-bold text-indigo-900">{detailsUser.name}</h3>
                  <p className="text-sm text-indigo-600 font-semibold uppercase tracking-wide">
                    {String(detailsUser.role).toUpperCase()} • {formatDateOnly(detailsUser.date)}
                  </p>
                </div>
              </div>
              <button onClick={() => setDetailsUser(null)} className="p-2 hover:bg-white/50 rounded-full transition text-indigo-800">
                <X size={24} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto">
              <h4 className="text-sm font-bold text-gray-500 uppercase mb-4 tracking-wider">Session Timeline</h4>

              {detailsUser.sessions && detailsUser.sessions.length > 0 ? (
                <div className="relative border-l-2 border-indigo-100 ml-3 space-y-6">
                  {/* Sort sessions by time DESCENDING (Newest First) for timeline view */}
                  {[...detailsUser.sessions].sort((a, b) => new Date(b.login) - new Date(a.login)).map((session, idx) => (
                    <div key={idx} className="relative pl-8">
                      {/* Connector Dot */}
                      <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-white border-4 border-indigo-500"></div>

                      <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 hover:border-indigo-200 transition-colors shadow-sm">
                        {/* Clock In */}
                        <div className="flex items-center gap-3 mb-3">
                          <div className="p-1.5 bg-green-100 text-green-700 rounded-lg">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5" /><path d="m5 12 7-7 7 7" /></svg>
                          </div>
                          <div>
                            <p className="text-xs text-gray-400 font-semibold uppercase">Clock In</p>
                            <p className="text-sm font-bold text-gray-800">
                              {formatTimeOnly(session.login)}
                            </p>
                          </div>
                        </div>

                        {/* Duration Line */}
                        {session.logout && (
                          <div className="flex items-center gap-2 my-2 pl-[19px]">
                            <div className="h-6 w-0.5 bg-indigo-200"></div>
                            {session.duration && (
                              <span className="text-xs font-mono text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded shadow-sm">
                                Duration: {Math.floor(session.duration / 3600000)}h {Math.floor((session.duration % 3600000) / 60000)}m
                              </span>
                            )}
                          </div>
                        )}

                        {/* Clock Out */}
                        <div className="flex items-center gap-3">
                          <div className={`p-1.5 rounded-lg ${session.logout ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-400'}`}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14" /><path d="m19 12-7 7-7-7" /></svg>
                          </div>
                          <div>
                            <p className="text-xs text-gray-400 font-semibold uppercase">Clock Out</p>
                            <p className={`text-sm font-bold ${session.logout ? 'text-gray-800' : 'text-emerald-600 italic'}`}>
                              {session.logout
                                ? formatTimeOnly(session.logout)
                                : "Currently Working..."}
                            </p>
                            {/* Auto Clock Out Reason Display */}
                            {session.logout && (session.reason || session.logout_reason) && (() => {
                              const r = session.reason || session.logout_reason;
                              const display = r.includes('|') ? r.split('|').pop().trim() : r;
                              // Only show if it matches interesting reasons (Breaks, Idle, System)
                              // Hide generic status "On Time", "Late"
                              if (["On Time", "Late", "Present"].includes(display)) return null;
                              return (
                                <p className="text-xs text-orange-600 font-medium mt-1 bg-orange-50 px-2 py-0.5 rounded border border-orange-100 inline-block">
                                  {display}
                                </p>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500">No session details available.</p>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
      {/* CORRECTION APPROVAL POPUP/MODAL */}
      {isModalOpen && selectedRequest && createPortal(
        <div className="fixed top-0 left-0 right-0 bottom-0 bg-black/50 z-[9999] flex items-center justify-center backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in slide-in-from-bottom-5">
            <div className="flex justify-between items-center p-6 border-b bg-slate-50">
              <h3 className="text-xl font-bold text-slate-800">Attendance Correction Request</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors"
              >
                <X size={20} className="text-slate-500" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Date</label>
                  <div className="text-gray-800 font-medium">{formatDateOnly(selectedRequest.date)}</div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Employee</label>
                  <div className="text-gray-800 font-medium">
                    {selectedRequest.employee_name}
                    <span className="text-gray-500 font-normal ml-1 text-xs">
                      ({selectedRequest.requester_role ? selectedRequest.requester_role.charAt(0).toUpperCase() + selectedRequest.requester_role.slice(1) : 'Employee'})
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Reason</label>
                <div className="w-full p-4 bg-gray-50 border border-gray-100 rounded-xl text-gray-700 text-sm">
                  {selectedRequest.reason}
                </div>
              </div>
            </div>

            <div className="p-6 border-t bg-slate-50 flex flex-col gap-3">
              {String(selectedRequest.id).startsWith("leave_") ? (
                <div className="w-full flex gap-3">
                  <button
                    onClick={() => handleApproveReject(selectedRequest.id, "APPROVE", "Normal Day")}
                    className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 transition-all text-sm"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => handleApproveReject(selectedRequest.id, "REJECT")}
                    className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-lg shadow-red-200 transition-all text-sm"
                  >
                    Reject
                  </button>
                </div>
              ) : showTypeSelect === selectedRequest.id ? (
                <div className="w-full flex gap-3 animate-in fade-in zoom-in duration-200">
                  <button
                    onClick={() => handleApproveReject(selectedRequest.id, "APPROVE", "Half Day Leave")}
                    className="flex-1 py-3 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl shadow-lg shadow-orange-200 transition-all text-sm"
                  >
                    Half Day Leave
                  </button>
                  <button
                    onClick={() => handleApproveReject(selectedRequest.id, "APPROVE", "Full Day")}
                    className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 transition-all text-sm"
                  >
                    Full Day
                  </button>
                  <button
                    onClick={() => setShowTypeSelect(null)}
                    className="py-3 px-4 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl shadow-md transition-all text-sm"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="w-full flex gap-3">
                  <button
                    onClick={() => setShowTypeSelect(selectedRequest.id)}
                    className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 transition-all"
                  >
                    Change Type of Work
                  </button>
                  <button
                    onClick={() => handleApproveReject(selectedRequest.id, "REJECT")}
                    className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-lg shadow-red-200 transition-all"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
      {/* ALL PENDING REQUESTS LIST MODAL */}
      {isListModalOpen && createPortal(
        <div className="fixed top-0 left-0 right-0 bottom-0 bg-black/50 z-[9999] flex items-center justify-center backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[85vh] animate-in slide-in-from-bottom-5">
            <div className="flex justify-between items-center p-6 border-b bg-slate-50">
              <h3 className="text-xl font-bold text-slate-800">Pending Correction Requests</h3>
              <button
                onClick={() => setIsListModalOpen(false)}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors"
              >
                <X size={20} className="text-slate-500" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-4">
              {overrideRequests.length === 0 ? (
                <div className="text-center text-gray-500 py-8">No pending requests</div>
              ) : (
                <div className="grid gap-4">
                  {overrideRequests.map((req) => (
                    <div key={req.id} className="bg-white border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800">
                              {req.employee_name}
                              <span className="text-gray-500 font-normal ml-1 text-sm">
                                ({req.requester_role ? req.requester_role.charAt(0).toUpperCase() + req.requester_role.slice(1) : 'Employee'})
                              </span>
                            </span>
                            <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">{formatDateOnly(req.date)}</span>
                          </div>
                          <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded-lg mt-2">{req.reason}</p>
                        </div>
                        <div className="flex gap-2 shrink-0 flex-wrap justify-end">
                          {String(req.id).startsWith("leave_") ? (
                            <>
                              <button
                                onClick={() => handleApproveReject(req.id, "APPROVE", "Normal Day")}
                                className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleApproveReject(req.id, "REJECT")}
                                className="bg-red-100 text-red-700 hover:bg-red-200 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors"
                              >
                                Reject
                              </button>
                            </>
                          ) : showTypeSelect === req.id ? (
                            <>
                              <button
                                onClick={() => handleApproveReject(req.id, "APPROVE", "Half Day Leave")}
                                className="bg-orange-100 text-orange-700 hover:bg-orange-200 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors"
                              >
                                Half Day Leave
                              </button>
                              <button
                                onClick={() => handleApproveReject(req.id, "APPROVE", "Full Day")}
                                className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors"
                              >
                                Full Day
                              </button>
                              <button
                                onClick={() => setShowTypeSelect(null)}
                                className="bg-gray-100 text-gray-600 hover:bg-gray-200 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors"
                              >
                                X
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => setShowTypeSelect(req.id)}
                                className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors"
                              >
                                Change Type of Work
                              </button>
                              <button
                                onClick={() => handleApproveReject(req.id, "REJECT")}
                                className="bg-red-100 text-red-700 hover:bg-red-200 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
      {/* ADMIN OWN REQUEST MODAL (Identical to Employee) */}
      {isOverrideModalOpen && createPortal(
        <div className="fixed top-0 left-0 right-0 bottom-0 bg-black/50 z-[9999] flex items-center justify-center backdrop-blur-sm p-4">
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
        </div>,
        document.body
      )}

      {/* ═══════════════════════════════════════════════════════════════
           REPORT POPUP MODAL
          ═══════════════════════════════════════════════════════════════ */}
      {isReportOpen && reportUser && createPortal(
        <div className="fixed inset-0 bg-black/60 z-[10000] flex items-center justify-center backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]">

            {/* Header */}
            <div className="flex justify-between items-center px-6 py-4 border-b bg-gradient-to-r from-indigo-600 to-purple-600">
              <div className="flex items-center gap-3">
                <BarChart2 size={20} className="text-white" />
                <div>
                  <h3 className="text-lg font-bold text-white">Attendance Report</h3>
                  <p className="text-indigo-100 text-xs">{reportUser.name} · {String(reportUser.role || "").toUpperCase()}</p>
                </div>
              </div>
              <button
                onClick={closeReportModal}
                className="p-2 hover:bg-white/20 rounded-full transition text-white"
              >
                <X size={20} />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b bg-gray-50">
              {["weekly", "monthly", "yearly"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => { setReportTab(tab); setReportData(null); setReportError(""); }}
                  className={`flex-1 py-3 text-sm font-semibold capitalize transition-colors
                    ${ reportTab === tab
                      ? "border-b-2 border-indigo-600 text-indigo-700 bg-white"
                      : "text-gray-500 hover:text-indigo-600 hover:bg-gray-100"}`}
                >
                  {tab === "weekly" ? "Weekly" : tab === "monthly" ? "Monthly" : "Yearly"}
                </button>
              ))}
            </div>

            {/* Controls */}
            <div className="px-6 py-4 bg-gray-50 border-b">
              {reportTab === "weekly" && (
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Start Date (Monday)</label>
                    <input
                      type="date"
                      value={reportWeekStart}
                      onChange={(e) => handleWeekStartChange(e.target.value)}
                      className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-200 outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">End Date (Sunday)</label>
                    <input
                      type="date"
                      value={reportWeekEnd}
                      readOnly
                      className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-100 text-gray-500 cursor-not-allowed outline-none"
                    />
                  </div>
                </div>
              )}

              {reportTab === "monthly" && (
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Select Month</label>
                  <input
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value)}
                    className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-200 outline-none w-48"
                  />
                </div>
              )}

              {reportTab === "yearly" && (
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Select Year</label>
                  <select
                    value={reportYear}
                    onChange={(e) => setReportYear(e.target.value)}
                    className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-200 outline-none w-36 bg-white"
                  >
                    {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(y => (
                      <option key={y} value={String(y)}>{y}</option>
                    ))}
                  </select>
                </div>
              )}

              <button
                onClick={fetchReport}
                disabled={reportLoading}
                className="mt-4 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-sm transition-colors disabled:opacity-60 shadow"
              >
                {reportLoading ? "Generating Report…" : "Generate Report"}
              </button>
            </div>

            {/* Report Results */}
            <div className="overflow-y-auto px-6 py-5 flex-1">
              {reportError && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
                  {reportError}
                </div>
              )}

              {reportLoading && (
                <div className="flex flex-col items-center justify-center py-10">
                  <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-3" />
                  <p className="text-gray-500 text-sm">Calculating report…</p>
                </div>
              )}

              {reportData && !reportLoading && (() => {
                const d = reportData;
                const expectedHrs = fmtSecs(d.expectedSeconds);
                const workedHrs = d.totalWorkingHours;
                const isGreen = !d.belowExpected;

                return (
                  <div className="space-y-4">
                    {/* Period Info */}
                    <div className="bg-indigo-50 rounded-xl p-3 border border-indigo-100">
                      <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide mb-1">Report Period</p>
                      <p className="text-sm font-medium text-indigo-900">
                        {formatDateOnly(d.startDate)} → {formatDateOnly(d.endDate)}
                      </p>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 gap-3">
                      {/* Total Working Days */}
                      <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                        <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide">Total Working Days</p>
                        <p className="text-2xl font-bold text-gray-800 mt-1">{d.totalWorkingDays}</p>
                      </div>

                      {/* Full Days */}
                      <div className="bg-green-50 rounded-xl p-4 border border-green-100">
                        <p className="text-xs text-green-600 font-semibold uppercase tracking-wide">Full Days</p>
                        <p className="text-2xl font-bold text-green-700 mt-1">{d.fullDays}</p>
                      </div>

                      {/* Half Days */}
                      <div className="bg-orange-50 rounded-xl p-4 border border-orange-100">
                        <p className="text-xs text-orange-600 font-semibold uppercase tracking-wide">Half Days</p>
                        <p className="text-2xl font-bold text-orange-700 mt-1">{d.halfDays}</p>
                      </div>

                      {/* Leave Count */}
                      <div className="bg-red-50 rounded-xl p-4 border border-red-100">
                        <p className="text-xs text-red-600 font-semibold uppercase tracking-wide">Leave Days</p>
                        <p className="text-2xl font-bold text-red-700 mt-1">{d.leaveCount}</p>
                      </div>

                      {/* Comp Off */}
                      <div className="bg-purple-50 rounded-xl p-4 border border-purple-100">
                        <p className="text-xs text-purple-600 font-semibold uppercase tracking-wide">Comp Off</p>
                        <p className="text-2xl font-bold text-purple-700 mt-1">{d.compOffCount}</p>
                      </div>

                      {/* Total Working Hours — colour-coded */}
                      <div className={`rounded-xl p-4 border ${ isGreen ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200' }`}>
                        <p className={`text-xs font-semibold uppercase tracking-wide ${ isGreen ? 'text-emerald-600' : 'text-red-600' }`}>Total Working Hours</p>
                        <p className={`text-2xl font-bold mt-1 ${ isGreen ? 'text-emerald-700' : 'text-red-700' }`}>{workedHrs}</p>
                      </div>
                    </div>

                    {/* Hours comparison bar */}
                    <div className="rounded-xl p-4 border border-gray-100 bg-gray-50">
                      <div className="flex justify-between text-xs font-semibold text-gray-500 mb-2">
                        <span>Hours Progress</span>
                        <span>{workedHrs} / {expectedHrs} expected</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, (d.totalWorkedSeconds / (d.expectedSeconds || 1)) * 100).toFixed(1)}%` }}
                          className={`h-3 rounded-full transition-all ${ isGreen ? 'bg-emerald-500' : 'bg-red-500' }`}
                        />
                      </div>
                      <p className={`text-xs font-semibold mt-2 ${ isGreen ? 'text-emerald-600' : 'text-red-600' }`}>
                        {isGreen
                          ? `✅ On track (${Math.round((d.totalWorkedSeconds / (d.expectedSeconds || 1)) * 100)}% of expected)`
                          : `⚠️ Below expected (${Math.round((d.totalWorkedSeconds / (d.expectedSeconds || 1)) * 100)}% of expected)`}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {!reportData && !reportLoading && !reportError && (
                <div className="flex flex-col items-center justify-center py-10 text-gray-400">
                  <BarChart2 size={40} className="mb-3 opacity-30" />
                  <p className="text-sm">Select a period and click "Generate Report"</p>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
