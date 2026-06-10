// src/pages/admin/Leave.jsx
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNotification } from "../../context/NotificationContext";
import { addMessage } from "../../utils/messageStore";
import api, { leaveApi } from "../../utils/api";
import { UpcomingHolidaysCard } from "../../components/HolidayComponents";
import { X, Check, Info, Calendar, Search, ChevronLeft, ChevronRight, Eye, AlertTriangle } from "lucide-react";
import UserAvatar from "../../components/common/meet/UserAvatar";
import { useSidebar } from "../../context/SidebarContext";
import { useSocket } from "../../context/SocketContext";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

// ─── Circular Progress (reused from employee Leave.jsx) ─────────────────────
const CircularProgress = ({ value, max, label, subLabel }) => {
  const radius = 50;
  const stroke = 8;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const safeMax = max || 1;
  const progress = Math.min((value / safeMax) * 100, 100);
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  let color = "#cbd5e1";
  if (label === "Annual Leave") {
    if (value === 0) color = "#cbd5e1";
    else if (value <= 4) color = "#34d399";
    else if (value <= 8) color = "#facc15";
    else color = "#ef4444";
  } else {
    color = "#94a3b8";
  }

  return (
    <div className="flex items-center gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-100 min-w-[220px]">
      <div className="relative w-24 h-24 flex items-center justify-center">
        <svg height={radius * 2} width={radius * 2} className="rotate-[-90deg]">
          <circle stroke="#e2e8f0" strokeWidth={stroke} fill="transparent" r={normalizedRadius} cx={radius} cy={radius} />
          <circle
            stroke={color} strokeWidth={stroke}
            strokeDasharray={circumference + " " + circumference}
            style={{ strokeDashoffset, transition: "stroke-dashoffset 0.5s ease-in-out" }}
            strokeLinecap="round" fill="transparent" r={normalizedRadius} cx={radius} cy={radius}
          />
        </svg>
        <span className="absolute text-xl font-bold text-gray-800">{value}/{max}</span>
      </div>
      <div>
        <h4 className="text-xl font-bold text-gray-800">{label}</h4>
        <p className="text-sm text-gray-500">{subLabel}</p>
      </div>
    </div>
  );
};

// ─── Confirmation Modal (copied from employee Leave.jsx) ───────────────────
const ConfirmationModal = ({ isOpen, onClose, onConfirm, title, message }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-[80] flex items-center justify-center backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 flex flex-col items-center text-center space-y-4">
          <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
            <AlertTriangle className="text-yellow-600" size={24} />
          </div>
          <h3 className="text-xl font-bold text-slate-800">{title}</h3>
          <p className="text-slate-600 leading-relaxed">
            {message}
          </p>
        </div>
        <div className="flex border-t border-slate-100 bg-slate-50">
          <button
            onClick={onClose}
            className="flex-1 py-4 text-slate-600 font-semibold hover:bg-slate-100 transition-colors border-r border-slate-200"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-4 text-primary-600 font-bold hover:bg-primary-50 transition-colors"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Apply Leave Modal (identical to employee) ───────────────────────────────
const ApplyLeaveModal = ({ isOpen, onClose, onSubmit, isSubmitting }) => {
  const [form, setForm] = useState({ type: "", date: "", endDate: "", compOffDate: "", slot: "", startTime: "", endTime: "", reason: "" });

  useEffect(() => {
    setForm(prev => ({ ...prev, endDate: "", slot: "", startTime: "", endTime: "" }));
  }, [form.type]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-[70] flex items-center justify-center backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in slide-in-from-bottom-5">
        <div className="flex justify-between items-center p-6 border-b bg-slate-50">
          <h3 className="text-xl font-bold text-slate-800">Request Time Off</h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
            <X size={20} className="text-slate-500" />
          </button>
        </div>
        <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
          {/* TYPE */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Type of Leave</label>
            <select className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none transition-all"
              value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
              <option value="">Select...</option>
              <option value="One Day">One Day Leave</option>
              <option value="Long Term">Long Term Leave</option>
              <option value="Half Day">Half Day Leave (FN/AN)</option>
              <option value="Unpaid">Unpaid Leave</option>
              <option value="Comp Off">Comp Off</option>
            </select>
            <p className="text-xs text-slate-500 mt-1">Note: Hourly Permission is for short durations only.</p>
            <select className="w-full p-3 border border-slate-200 rounded-xl mt-2 focus:ring-2 focus:ring-primary-500 outline-none"
              onChange={e => { if (e.target.value === "Hourly Permission") setForm({ ...form, type: "Hourly Permission" }); }}
              value={form.type === "Hourly Permission" ? "Hourly Permission" : ""}>
              <option value="" disabled>Or select Hourly Permission...</option>
              <option value="Hourly Permission">Hourly Permission</option>
            </select>
          </div>

          {form.type && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {form.type === "Long Term" ? "Start Date" : "Date (Leave Date)"}
              </label>
              <input type="date" className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
            </div>
          )}
          {form.type === "Long Term" && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">End Date</label>
              <input type="date" className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} />
            </div>
          )}
          {form.type === "Comp Off" && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Alternate Day (Sunday Worked)</label>
              <input type="date" className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                value={form.compOffDate} onChange={e => setForm({ ...form, compOffDate: e.target.value })} />
            </div>
          )}
          {form.type === "Half Day" && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Time Slot</label>
              <select className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                value={form.slot} onChange={e => setForm({ ...form, slot: e.target.value })}>
                <option value="">Select...</option>
                <option value="FN">Forenoon (FN)</option>
                <option value="AN">Afternoon (AN)</option>
              </select>
            </div>
          )}
          {form.type === "Hourly Permission" && (
            <div className="flex gap-4">
              <div className="flex-1">
                <label className="block text-sm font-semibold text-slate-700 mb-1">Start Time</label>
                <input type="time" className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                  value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} />
              </div>
              <div className="flex-1">
                <label className="block text-sm font-semibold text-slate-700 mb-1">End Time</label>
                <input type="time" className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                  value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} />
              </div>
            </div>
          )}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Reason (Request to Admin)</label>
            <textarea className="w-full p-3 border border-slate-200 rounded-xl h-24 focus:ring-2 focus:ring-primary-500 outline-none resize-none"
              placeholder="e.g., Family vacation, doctor appointment..."
              value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} />
          </div>
        </div>
        <div className="p-6 border-t bg-slate-50">
          <button onClick={() => onSubmit(form)} disabled={isSubmitting}
            className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-lg shadow-primary-200 transition-all disabled:opacity-50">
            {isSubmitting ? "Submitting..." : "Submit Request"}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Main Component ──────────────────────────────────────────────────────────
export default function AdminLeave() {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const { markAsRead } = useSidebar();
  const socket = useSocket();
  const [admin_leave_notification, setAdmin_leave_notification] = useState(false);

  // ── Employee leave table state ──────────────────────────────────────────
  const [leaves, setLeaves] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Employee detail popup state
  const [selectedEmpId, setSelectedEmpId] = useState(null);
  const [selectedEmpName, setSelectedEmpName] = useState("");
  const [empSummary, setEmpSummary] = useState(null);
  const [empHistory, setEmpHistory] = useState([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [popupPage, setPopupPage] = useState(1);

  // ── Admin leave state ───────────────────────────────────────────────────
  const [adminSummary, setAdminSummary] = useState({ remainingAnnual: 12, yearlyLimit: 12, unpaidCount: 0, unpaidLimit: 30 });
  const [adminLeaves, setAdminLeaves] = useState([]);
  const [isAdminLeavePopupOpen, setIsAdminLeavePopupOpen] = useState(false);
  const [isApplyLeaveOpen, setIsApplyLeaveOpen] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [adminLeavePopupPage, setAdminLeavePopupPage] = useState(1);
  const [adminLeaveFilter, setAdminLeaveFilter] = useState("all"); // "all" or "my"
  const ADMIN_POPUP_PER_PAGE = 10;

  // ── Check if current admin is the leave applicant (self-action block) ────
  const isSelf = useCallback((leave) => {
    if (!user) return false;
    return String(leave.admin_id) === String(user.id) || String(leave.admin_id) === String(user.employee_id) || (leave.Employee && leave.Employee.email === user.email);
  }, [user]);

  // ── Admin leave popup filter & pagination ───────────────────────────────
  const filteredAdminRecords = useMemo(() => {
    if (adminLeaveFilter === "my") {
      return adminLeaves.filter(l => isSelf(l));
    }
    return adminLeaves;
  }, [adminLeaves, adminLeaveFilter, isSelf]);

  const adminLeaveTotalPages = Math.ceil(filteredAdminRecords.length / ADMIN_POPUP_PER_PAGE);
  const currentAdminLeaves = useMemo(() => {
    const start = (adminLeavePopupPage - 1) * ADMIN_POPUP_PER_PAGE;
    return filteredAdminRecords.slice(start, start + ADMIN_POPUP_PER_PAGE);
  }, [filteredAdminRecords, adminLeavePopupPage]);

  // Custom Confirmation Modal State for Admin Leave
  const [isAdminConfirmModalOpen, setIsAdminConfirmModalOpen] = useState(false);
  const [adminPendingFormData, setAdminPendingFormData] = useState(null);

  // ── Fetch employee leaves (main table) ──────────────────────────────────
  const fetchData = useCallback(async () => {
    try {
      const leavesRes = await api.get("/leave/status");
      const sorted = leavesRes.data.sort((a, b) => {
        if (a.status === "PENDING" && b.status !== "PENDING") return -1;
        if (a.status !== "PENDING" && b.status === "PENDING") return 1;
        return new Date(b.leave_date) - new Date(a.leave_date);
      });
      setLeaves(sorted);
    } catch (err) {
      console.error("Error fetching admin leave data:", err);
    }
  }, []);

  // ── Fetch admin summary (own balance) ───────────────────────────────────
  const fetchAdminSummary = useCallback(async () => {
    try {
      const res = await api.get("/leave/admin-summary");
      setAdminSummary(res.data);
    } catch (err) {
      console.error("Error fetching admin summary:", err);
    }
  }, []);

  // ── Fetch admin leave list (for popup) ──────────────────────────────────
  const fetchAdminLeaves = useCallback(async () => {
    try {
      const res = await api.get("/leave/admin-leaves");
      setAdminLeaves(res.data);
    } catch (err) {
      console.error("Error fetching admin leaves:", err);
    }
  }, []);

  // ── Fetch employee details (popup) ──────────────────────────────────────
  const fetchEmployeeDetails = useCallback(async (empId) => {
    try {
      const [summaryRes, historyRes] = await Promise.all([
        leaveApi.getSummary(empId),
        leaveApi.getMyLeaves(empId, 1, 1000)
      ]);
      setEmpSummary(summaryRes);
      let historyList = [];
      if (historyRes.rows) historyList = historyRes.rows;
      else if (Array.isArray(historyRes)) historyList = historyRes;
      historyList.sort((a, b) => new Date(b.created_at || b.leave_date) - new Date(a.created_at || a.leave_date));
      setEmpHistory(historyList);
    } catch (err) {
      console.error("Error fetching employee details:", err);
    }
  }, []);

  // ── Fetch admin leave notification status ────────────────────────────────
  const fetchAdminNotificationStatus = useCallback(async () => {
    try {
      if (user?.role === 'admin') {
        const res = await api.get("/leave/admin-notification-status");
        if (res.data && res.data.admin_leave_unread) {
          setAdmin_leave_notification(true);
        } else {
          setAdmin_leave_notification(false);
        }
      }
    } catch (err) {
      console.error("Error fetching admin leave notification status", err);
    }
  }, [user]);

  // ── Polling (every 5s) ──────────────────────────────────────────────────
  useEffect(() => {
    fetchData();
    fetchAdminSummary();
    fetchAdminLeaves();
    fetchAdminNotificationStatus();

    const interval = setInterval(() => {
      fetchData();
      fetchAdminSummary();
      fetchAdminLeaves();
      fetchAdminNotificationStatus();
      if (selectedEmpId) fetchEmployeeDetails(selectedEmpId);
    }, 5000);
    return () => clearInterval(interval);
  }, [fetchData, fetchAdminSummary, fetchAdminLeaves, selectedEmpId, fetchEmployeeDetails, fetchAdminNotificationStatus]);

  // ── Socket listener for admin leave events ──────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const handleAdminLeaveEvent = (data) => {
      // Avoid highlighting for self actions
      if (data && data.admin_id && String(data.admin_id) === String(user?.id)) return;
      if (data && data.leave && data.leave.admin_id && String(data.leave.admin_id) === String(user?.id)) return;

      setAdmin_leave_notification(true);
      fetchAdminLeaves();
      fetchAdminSummary();
    };

    socket.on("admin-leave-request", handleAdminLeaveEvent);
    socket.on("admin-leave-updated", handleAdminLeaveEvent);

    return () => {
      socket.off("admin-leave-request", handleAdminLeaveEvent);
      socket.off("admin-leave-updated", handleAdminLeaveEvent);
    };
  }, [socket, fetchAdminLeaves, fetchAdminSummary, user?.id]);

  // ── Employee popup open/close ────────────────────────────────────────────
  const handleEmployeeClick = async (empId, empName) => {
    setSelectedEmpId(empId);
    setSelectedEmpName(empName);
    setIsLoadingDetail(true);
    setPopupPage(1);
    setEmpSummary(null);
    setEmpHistory([]);
    await fetchEmployeeDetails(empId);
    setIsLoadingDetail(false);
  };

  const handleClosePopup = () => {
    setSelectedEmpId(null);
    setSelectedEmpName("");
    setEmpSummary(null);
    setEmpHistory([]);
  };

  // ── Employee leave action ────────────────────────────────────────────────
  async function handleAction(leaveId, action) {
    const newStatus = action === "approve" ? "APPROVED" : "REJECTED";
    try {
      await api.put(`/leave/${leaveId}`, {
        status: newStatus,
        approved_by: user.id || user.employee_id,
        approved_by_name: user.name || user.employee_name || "Admin"
      });
      showNotification({ title: `Leave ${newStatus}`, message: `Leave request has been ${newStatus.toLowerCase()}.`, type: newStatus === "APPROVED" ? "success" : "error", duration: 4000 });
      fetchData();
      if (selectedEmpId) fetchEmployeeDetails(selectedEmpId);
    } catch (err) {
      console.error("Error updating leave:", err);
      showNotification({ message: "Failed to update leave status.", type: "error" });
    }
  }

  // ── Admin leave action (approve/reject another admin's leave) ────────────
  async function handleAdminLeaveAction(leaveId, action) {
    const status = action === "approve" ? "APPROVED" : "REJECTED";
    try {
      await api.put(`/leave/admin-approve/${leaveId}`, {
        status,
        approved_by_name: user.name || user.employee_name || "Admin"
      });
      showNotification({ title: `Leave ${status}`, message: `Admin leave has been ${status.toLowerCase()}.`, type: status === "APPROVED" ? "success" : "error" });
      fetchAdminLeaves();
      fetchAdminSummary();
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to update status";
      showNotification({ message: msg, type: "error" });
    }
  }

  // ── Admin apply leave logic ──────────────────────────────────────────────
  const submitAdminLeave = async (formData, finalType) => {
    setIsApplying(true);
    try {
      let days = undefined;
      // Provide explicit days calculation for mapping types to Annual/Unpaid
      if (formData.type === "Half Day") days = 0.5;
      else if (formData.type === "One Day") days = 1;
      else if (formData.type === "Hourly Permission") days = 0;
      else if (formData.type === "Long Term" && formData.endDate) {
        const diff = new Date(formData.endDate).getTime() - new Date(formData.date).getTime();
        days = Math.floor(diff / (1000 * 60 * 60 * 24)) + 1;
      }

      await api.post("/leave/admin-apply", {
        leave_type: finalType, // Store appropriately
        leave_date: formData.date,
        end_date: formData.endDate || null,
        comp_off_date: formData.compOffDate || null,
        reason: formData.reason,
        halfday_period: formData.slot || null,
        start_time: formData.startTime || null,
        end_time: formData.endTime || null,
        total_days: days
      });
      showNotification({ title: "Success", message: "Leave applied. Awaiting approval from another admin.", type: "success" });
      setIsApplyLeaveOpen(false);
      fetchAdminLeaves();
      fetchAdminSummary();
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to apply leave";
      showNotification({ message: msg, type: "error" });
    } finally {
      setIsApplying(false);
    }
  };

  const handleAdminApplyLeave = async (formData) => {
    if (!formData.type || !formData.date || !formData.reason) {
      return showNotification({ message: "Please fill all required fields", type: "error" });
    }
    if (formData.type === "Half Day" && !formData.slot) {
      return showNotification({ message: "Please select a time slot (FN/AN)", type: "error" });
    }

    const isPaidLeave = ["One Day", "Half Day", "Long Term", "Annual Leave"].includes(formData.type);

    if (isPaidLeave) {
      setIsApplying(true);
      try {
        const countRes = await api.post("/leave/admin-check-limit", { leave_date: formData.date });
        setIsApplying(false);
        const { limitExhausted } = countRes.data;

        if (limitExhausted) {
          setAdminPendingFormData(formData);
          setIsAdminConfirmModalOpen(true);
          return;
        } else {
          await submitAdminLeave(formData, "Annual Leave");
          return;
        }
      } catch (err) {
        setIsApplying(false);
        showNotification({ message: "Failed to check monthly limit", type: "error" });
        return;
      }
    }

    // Default for Unpaid, Comp Off, Hourly Permission
    await submitAdminLeave(formData, formData.type);
  };

  const handleConfirmAdminUnpaid = async () => {
    if (adminPendingFormData) {
      await submitAdminLeave(adminPendingFormData, "Unpaid Leave");
      setIsAdminConfirmModalOpen(false);
      setAdminPendingFormData(null);
    }
  };

  const handleCancelAdminUnpaid = () => {
    setIsAdminConfirmModalOpen(false);
    setAdminPendingFormData(null);
  };

  // ── Date format helpers ──────────────────────────────────────────────────
  const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    return formatDateOnly(dateStr);
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return "-";
    return formatUserTimezone(dateStr);
  };

  // ── Main table filter & pagination ──────────────────────────────────────
  const filteredLeaves = useMemo(() => {
    return leaves.filter(l => {
      const empName = l.Employee?.employee_name || l.employee_name || "";
      const matchesSearch = empName.toLowerCase().includes(searchTerm.toLowerCase());
      let matchesDate = true;
      if (filterDate) {
        const fDate = new Date(filterDate); fDate.setHours(0, 0, 0, 0);
        const start = new Date(l.leave_date); start.setHours(0, 0, 0, 0);
        const end = l.end_date ? new Date(l.end_date) : new Date(l.leave_date); end.setHours(0, 0, 0, 0);
        matchesDate = fDate >= start && fDate <= end;
      }
      return matchesSearch && matchesDate;
    });
  }, [leaves, searchTerm, filterDate]);

  const totalPages = Math.ceil(filteredLeaves.length / ITEMS_PER_PAGE);
  const currentTableData = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredLeaves.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredLeaves, currentPage]);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, filterDate]);

  // ── Popup history pagination ─────────────────────────────────────────────
  const popupTotalPages = Math.ceil(empHistory.length / ITEMS_PER_PAGE);
  const currentPopupHistory = useMemo(() => {
    const start = (popupPage - 1) * ITEMS_PER_PAGE;
    return empHistory.slice(start, start + ITEMS_PER_PAGE);
  }, [empHistory, popupPage]);

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm min-h-screen animate-in fade-in duration-500">
      <style>
        {`
          .highlight-admin-leave-btn {
            box-shadow: 0 0 15px rgba(99, 102, 241, 0.6) !important;
            animation: pulseHighlight 1.5s infinite !important;
            border-color: rgba(99, 102, 241, 0.8) !important;
          }
          @keyframes pulseHighlight {
            0% { transform: scale(1); box-shadow: 0 0 15px rgba(99, 102, 241, 0.6); }
            50% { transform: scale(1.02); box-shadow: 0 0 25px rgba(99, 102, 241, 1); }
            100% { transform: scale(1); box-shadow: 0 0 15px rgba(99, 102, 241, 0.6); }
          }
        `}
      </style>

      {/* ── HEADER ── */}
      <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-6">
        <div>
          <h2 className="text-3xl font-bold text-slate-800">Employee Leave Management</h2>
          <p className="text-slate-500 mt-1">Manage and approve employee leave requests.</p>
        </div>
        <div className="w-full md:w-auto">
          <UpcomingHolidaysCard adminMode={true} titleOverride="Manage Holidays" />
        </div>
      </div>

      {/* ── ADMIN LEAVE SUMMARY CARDS + VIEW BUTTON ── */}
      <div className="flex flex-wrap items-center gap-4 mb-8 p-4 bg-slate-50 rounded-xl border border-slate-200">
        <CircularProgress
          value={adminSummary.usedAnnual ?? 0}
          max={12}
          label="Annual Leave"
          subLabel="Used"
        />
        <CircularProgress
          value={adminSummary.unpaidCount ?? 0}
          max={adminSummary.unpaidLimit || 30}
          label="Unpaid Leave"
          subLabel="Used"
        />
        <button
          id="admin-view-leave-btn"
          onClick={async () => {
            setIsAdminLeavePopupOpen(true);
            setAdminLeavePopupPage(1);
            markAsRead("leave");
            setAdmin_leave_notification(false);
            try {
              await api.patch("/leave/admin-mark-read");
            } catch (err) {
              console.error(err);
            }
          }}
          className={`flex items-center gap-2 px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md transition-all ml-auto border border-transparent ${admin_leave_notification ? "highlight-admin-leave-btn" : ""
            }`}
        >
          <Eye size={18} />
          View Admin Leaves
        </button>
      </div>

      {/* ── FILTER CONTROLS ── */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input type="text" placeholder="Search Employee..."
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none transition-all"
            value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
        </div>
        <div className="relative w-full sm:w-auto">
          <input type="date"
            className="px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none text-slate-600"
            value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
        </div>
      </div>

      {/* ── MAIN EMPLOYEE LEAVE TABLE ── */}
      <div className="overflow-x-auto border rounded-xl shadow-sm bg-white min-h-[400px]">
        <table className="w-full min-w-[1000px] table-fixed text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b text-slate-600 text-xs font-bold uppercase tracking-wider">
              <th className="p-4 w-[15%]">Employee Name</th>
              <th className="p-4 w-[10%]">Leave Type</th>
              <th className="p-4 w-[10%]">From Date</th>
              <th className="p-4 w-[10%]">To Date</th>
              <th className="p-4 w-[5%] text-center">Days</th>
              <th className="p-4 w-[12%]">Comp Off Date</th>
              <th className="p-4 w-[23%]">Reason</th>
              <th className="p-4 w-[15%] text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {currentTableData.length === 0 ? (
              <tr>
                <td colSpan="8" className="p-12 text-center text-slate-400">
                  <div className="flex flex-col items-center gap-2">
                    <Info size={24} className="text-slate-300" />
                    <p>No leave requests found matching your filters.</p>
                  </div>
                </td>
              </tr>
            ) : (
              currentTableData.map((l) => {
                const isPending = l.status === "PENDING";
                const empName = l.Employee?.employee_name || l.employee_name || `ID: ${l.employee_id}`;
                const isCompOff = l.leave_type?.toLowerCase() === "comp off";
                return (
                  <tr key={l.id} className={`hover:bg-slate-50 transition-colors ${isPending ? "bg-yellow-50/20" : ""}`}>
                    <td className="p-4 cursor-pointer hover:underline truncate" title={empName}
                      onClick={() => handleEmployeeClick(l.employee_id, empName)}>
                      <div className="flex items-center gap-2">
                        <UserAvatar user={{ name: empName, photo: l.Employee?.photo }} size="sm" />
                        <span className="font-bold text-primary-700">{empName}</span>
                      </div>
                    </td>
                    <td className="p-4 font-medium text-slate-700 truncate">{l.leave_type}</td>
                    <td className="p-4 text-slate-600 whitespace-nowrap">
                      {l.leave_type === "Half Day" ? (
                        <div className="flex flex-col">
                          <span>{formatDate(l.leave_date)}</span>
                          <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wide">{l.halfday_period} Slot</span>
                        </div>
                      ) : formatDate(l.leave_date)}
                    </td>
                    <td className="p-4 text-slate-600 whitespace-nowrap">
                      {l.leave_type === "One Day" || l.leave_type === "Half Day" ? "-" : formatDate(l.end_date)}
                    </td>
                    <td className="p-4 text-center font-mono font-medium text-slate-700">
                      {l.leave_type === "Hourly Permission" ? "Hrs" : (l.total_days || l.leave_hours)}
                    </td>
                    <td className="p-4 text-slate-600 whitespace-nowrap">{isCompOff ? formatDate(l.comp_off_date) : "-"}</td>
                    <td className="p-4 text-slate-600 truncate" title={l.reason}>{l.reason}</td>
                    <td className="p-4 text-center">
                      {isPending ? (
                        <div className="flex justify-center gap-2">
                          <button onClick={() => handleAction(l.id, "approve")}
                            className="p-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors" title="Approve">
                            <Check size={18} strokeWidth={3} />
                          </button>
                          <button onClick={() => handleAction(l.id, "reject")}
                            className="p-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors" title="Reject">
                            <X size={18} strokeWidth={3} />
                          </button>
                        </div>
                      ) : (
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide
                          ${l.status === "APPROVED" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                          {l.status}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── MAIN PAGINATION ── */}
      {totalPages > 1 && (
        <div className="flex justify-between items-center mt-4 px-2">
          <p className="text-sm text-slate-500">Page <span className="font-bold text-slate-700">{currentPage}</span> of {totalPages}</p>
          <div className="flex gap-2">
            <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}
              className="p-2 border rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"><ChevronLeft size={20} /></button>
            <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}
              className="p-2 border rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"><ChevronRight size={20} /></button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          ADMIN LEAVE POPUP
      ═══════════════════════════════════════════════════════════════ */}
      {isAdminLeavePopupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col">

            {/* Header */}
            <div className="p-5 border-b flex justify-between items-center bg-slate-50 rounded-t-2xl shrink-0">
              <div>
                <h3 className="text-xl font-bold text-slate-800">Admin Leave Records</h3>
                <p className="text-sm text-slate-500">Company admin leave requests — approve/reject others' leaves</p>
              </div>
              
              <div className="flex items-center gap-4">
                {/* ── FILTER DROPDOWN ── */}
                <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-4 py-2 shadow-sm min-w-[160px]">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Show:</span>
                  <select 
                    className="text-sm font-bold text-slate-700 outline-none bg-transparent cursor-pointer flex-1"
                    value={adminLeaveFilter}
                    onChange={(e) => {
                      setAdminLeaveFilter(e.target.value);
                      setAdminLeavePopupPage(1);
                    }}
                  >
                    <option value="all">All Admins</option>
                    <option value="my">My Records</option>
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    id="admin-apply-leave-btn"
                    onClick={() => setIsApplyLeaveOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-black hover:bg-slate-800 text-white font-semibold rounded-xl transition-all text-sm shadow"
                  >
                    <span>+</span> Apply Leave
                  </button>
                  <button onClick={() => setIsAdminLeavePopupOpen(false)}
                    className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                    <X size={22} className="text-slate-500" />
                  </button>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-y-auto p-5">
              <div className="border rounded-xl overflow-x-auto shadow-sm bg-white">
                <table className="w-full text-sm text-left min-w-[900px]">
                  <thead className="bg-slate-50 border-b text-xs text-slate-600 font-bold uppercase tracking-wider sticky top-0">
                    <tr>
                      <th className="p-3">Admin Name</th>
                      <th className="p-3">Leave Type</th>
                      <th className="p-3">From Date</th>
                      <th className="p-3">To Date</th>
                      <th className="p-3 text-center">Days</th>
                      <th className="p-3">Comp Off</th>
                      <th className="p-3">Reason</th>
                      <th className="p-3">Approved By</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentAdminLeaves.length === 0 ? (
                      <tr>
                        <td colSpan="10" className="p-8 text-center text-slate-400">
                          No admin leave records found. Apply leave to get started.
                        </td>
                      </tr>
                    ) : (
                      currentAdminLeaves.map((l) => {
                        const adminName = l.admin_name || l.Employee?.employee_name || l.employee_name || "Admin";
                        const isCompOff = l.leave_type?.toLowerCase() === "comp off";
                        const selfLeave = isSelf(l);

                        return (
                          <tr key={l.id} className={`hover:bg-slate-50 transition-colors ${l.status === "PENDING" ? "bg-yellow-50/30" : ""}`}>
                            <td className="p-3 font-semibold text-slate-800">
                              <div className="flex items-center gap-2">
                                <UserAvatar user={{ name: adminName, photo: l.admin_photo }} size="xs" />
                                <span>{adminName}</span>
                                {selfLeave && <span className="text-[9px] bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded-full font-bold">YOU</span>}
                              </div>
                            </td>
                            <td className="p-3 text-slate-700 font-medium">{l.leave_type}</td>
                            <td className="p-3 text-slate-600 whitespace-nowrap">
                              {l.leave_type === "Half Day" ? (
                                <div><div>{formatDate(l.leave_date)}</div><div className="text-[10px] text-slate-400">{l.halfday_period}</div></div>
                              ) : formatDate(l.leave_date)}
                            </td>
                            <td className="p-3 text-slate-600 whitespace-nowrap">
                              {["One Day", "Half Day"].includes(l.leave_type) ? "-" : formatDate(l.end_date)}
                            </td>
                            <td className="p-3 text-center font-mono font-medium text-slate-700">
                              {l.leave_type === "Hourly Permission" ? "Hrs" : (l.total_days || "-")}
                            </td>
                            <td className="p-3 text-slate-500 text-xs">{isCompOff ? formatDate(l.comp_off_date) : "-"}</td>
                            <td className="p-3 text-slate-600 max-w-[150px] truncate text-xs italic" title={l.reason}>{l.reason}</td>
                            <td className="p-3 text-slate-600 text-xs font-medium">
                              {l.status === "PENDING" ? "-" : (l.approved_by_name || "Admin")}
                            </td>
                            <td className="p-3 text-center">
                              <span className={`inline-block px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide
                                ${l.status === "APPROVED" ? "bg-green-100 text-green-700" :
                                  l.status === "REJECTED" ? "bg-red-100 text-red-700" :
                                    "bg-yellow-100 text-yellow-700"}`}>
                                {l.status}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              {/* SELF-APPROVAL BLOCKED: hide buttons for own leave */}
                              {l.status === "PENDING" && !selfLeave ? (
                                <div className="flex justify-center gap-2">
                                  <button onClick={() => handleAdminLeaveAction(l.id, "approve")}
                                    className="p-1.5 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors" title="Approve">
                                    <Check size={16} strokeWidth={3} />
                                  </button>
                                  <button onClick={() => handleAdminLeaveAction(l.id, "reject")}
                                    className="p-1.5 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors" title="Reject">
                                    <X size={16} strokeWidth={3} />
                                  </button>
                                </div>
                              ) : (
                                <span className="text-slate-500 font-bold">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Admin popup pagination */}
              {adminLeaveTotalPages > 1 && (
                <div className="flex justify-between items-center mt-4">
                  <p className="text-xs text-slate-500">Page <span className="font-bold">{adminLeavePopupPage}</span> of {adminLeaveTotalPages}</p>
                  <div className="flex gap-1 items-center">
                    <button onClick={() => setAdminLeavePopupPage(p => Math.max(1, p - 1))} disabled={adminLeavePopupPage === 1}
                      className="p-1 px-2 border rounded text-xs hover:bg-slate-50 disabled:opacity-50 text-slate-600 font-bold">{"<"}</button>
                    {Array.from({ length: adminLeaveTotalPages }, (_, i) => i + 1).map(num => {
                      if (adminLeaveTotalPages <= 5 || num === 1 || num === adminLeaveTotalPages || (num >= adminLeavePopupPage - 1 && num <= adminLeavePopupPage + 1)) {
                        return (
                          <button
                            key={num}
                            onClick={() => setAdminLeavePopupPage(num)}
                            className={`px-2.5 py-1 border rounded text-xs font-bold transition-colors ${adminLeavePopupPage === num ? "bg-indigo-600 text-white border-indigo-600" : "hover:bg-slate-50 text-slate-600"}`}
                          >
                            {num}
                          </button>
                        );
                      } else if (num === adminLeavePopupPage - 2 || num === adminLeavePopupPage + 2) {
                        return <span key={num} className="text-slate-400 text-xs px-1 font-bold">...</span>;
                      }
                      return null;
                    })}
                    <button onClick={() => setAdminLeavePopupPage(p => Math.min(adminLeaveTotalPages, p + 1))} disabled={adminLeavePopupPage === adminLeaveTotalPages}
                      className="p-1 px-2 border rounded text-xs hover:bg-slate-50 disabled:opacity-50 text-slate-600 font-bold">{">"}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          EMPLOYEE DETAIL POPUP (existing – unchanged logic)
      ═══════════════════════════════════════════════════════════════ */}
      {selectedEmpId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[140vh] flex flex-col">
            <div className="p-6 border-b flex justify-between items-center bg-slate-50 rounded-t-2xl shrink-0">
              <div>
                <h3 className="text-xl font-bold text-slate-800">{selectedEmpName}</h3>
                <p className="text-sm text-slate-500">Employee Leave Details</p>
              </div>
              <button onClick={handleClosePopup} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                <X size={24} className="text-slate-500" />
              </button>
            </div>

            {!isLoadingDetail && (
              <div className="p-6 bg-white border-b shadow-sm shrink-0 z-10">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-gradient-to-br from-indigo-50 to-white border border-indigo-100 p-5 rounded-xl shadow-sm flex items-center justify-between hover:shadow-md transition-shadow">
                    <div>
                      <p className="text-xs font-bold text-indigo-900 uppercase tracking-wider mb-1">Annual Leave</p>
                      <p className="text-3xl font-bold text-indigo-700">{empSummary?.remainingAnnual ?? "-"}<span className="text-lg text-indigo-400 font-normal">/{empSummary?.yearlyLimit || 12}</span></p>
                      <p className="text-[10px] text-indigo-500 mt-1 font-medium">Remaining this year</p>
                    </div>
                    <div className="p-3 bg-indigo-100 rounded-full text-indigo-600"><Calendar size={24} /></div>
                  </div>
                  <div className="bg-gradient-to-br from-orange-50 to-white border border-orange-100 p-5 rounded-xl shadow-sm flex items-center justify-between hover:shadow-md transition-shadow">
                    <div>
                      <p className="text-xs font-bold text-orange-900 uppercase tracking-wider mb-1">Unpaid Leave</p>
                      <p className="text-3xl font-bold text-orange-700">{empSummary?.unpaidCount ?? "-"}<span className="text-lg text-orange-400 font-normal">/{empSummary?.unpaidLimit || 30}</span></p>
                      <p className="text-[10px] text-orange-500 mt-1 font-medium">Taken so far</p>
                    </div>
                    <div className="p-3 bg-orange-100 rounded-full text-orange-600"><Info size={24} /></div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6 bg-slate-50/30 scroll-smooth">
              {isLoadingDetail ? (
                <div className="flex items-center justify-center h-40">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                </div>
              ) : (
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                      Leave History
                      <span className="text-xs bg-slate-200 text-slate-600 px-2 py-1 rounded-full">{empHistory.length} Records</span>
                    </h4>
                  </div>
                  <div className="border rounded-xl shadow-sm bg-white overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-slate-600 border-b sticky top-0 z-0">
                        <tr>
                          <th className="p-3 font-semibold w-[15%]">Leave Type</th>
                          <th className="p-3 font-semibold w-[15%]">Requested On</th>
                          <th className="p-3 font-semibold w-[15%]">From - To</th>
                          <th className="p-3 font-semibold text-center w-[5%]">Days</th>
                          <th className="p-3 font-semibold w-[10%]">Comp Off</th>
                          <th className="p-3 font-semibold w-[20%]">Reason</th>
                          <th className="p-3 font-semibold text-center w-[10%]">Status</th>
                          <th className="p-3 font-semibold w-[10%]">Action By</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {currentPopupHistory.length === 0 ? (
                          <tr><td colSpan="8" className="p-8 text-center text-slate-400">No leave history found.</td></tr>
                        ) : (
                          currentPopupHistory.map((h) => {
                            const createdDate = h.created_at ? formatDateTime(h.created_at) : (h.updated_at ? formatDateTime(h.updated_at) : "-");
                            return (
                              <tr key={h.id} className="hover:bg-slate-50 transition-colors">
                                <td className="p-3 font-bold text-slate-700">{h.leave_type}</td>
                                <td className="p-3 text-slate-500 text-xs leading-tight">{createdDate}</td>
                                <td className="p-3 text-slate-600 text-xs font-medium whitespace-nowrap">
                                  {h.leave_type === "One Day" || h.leave_type === "Half Day" ?
                                    formatDate(h.leave_date) :
                                    `${formatDate(h.leave_date)} - ${formatDate(h.end_date)}`
                                  }
                                </td>
                                <td className="p-3 text-center font-bold text-slate-800">{h.leave_type === "Hourly Permission" ? "Hrs" : (h.total_days || h.leave_hours)}</td>
                                <td className="p-3 text-slate-500 text-xs">{h.leave_type === 'Comp Off' ? formatDate(h.comp_off_date) : '-'}</td>
                                <td className="p-3 text-slate-500 truncate max-w-[150px] text-xs italic" title={h.reason}>{h.reason}</td>
                                <td className="p-3 text-center">
                                  <span className={`inline-block px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide
                                    ${h.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                                      h.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                                        'bg-yellow-100 text-yellow-700'}`}>
                                    {h.status}
                                  </span>
                                </td>
                                <td className="p-3 text-xs text-slate-500">
                                  <div className="font-bold text-slate-700">{h.approved_by_name || (h.status !== 'PENDING' ? 'Admin' : '-')}</div>
                                  {h.updated_at && h.status !== 'PENDING' && (<div className="text-[10px] text-slate-400">{formatDateTime(h.updated_at)}</div>)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {popupTotalPages > 1 && (
                    <div className="flex justify-between items-center mt-4 pt-4 border-t border-slate-200">
                      <p className="text-xs text-slate-500">Page <span className="font-bold text-slate-700">{popupPage}</span> of {popupTotalPages}</p>
                      <div className="flex gap-2">
                        <button onClick={() => setPopupPage(p => Math.max(1, p - 1))} disabled={popupPage === 1}
                          className="p-1 px-3 border rounded hover:bg-slate-50 disabled:opacity-50 text-xs font-medium">Prev</button>
                        <button onClick={() => setPopupPage(p => Math.min(popupTotalPages, p + 1))} disabled={popupPage === popupTotalPages}
                          className="p-1 px-3 border rounded hover:bg-slate-50 disabled:opacity-50 text-xs font-medium">Next</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── APPLY LEAVE MODAL (for admin) ── */}
      <ApplyLeaveModal
        isOpen={isApplyLeaveOpen}
        onClose={() => setIsApplyLeaveOpen(false)}
        onSubmit={handleAdminApplyLeave}
        isSubmitting={isApplying}
      />

      <ConfirmationModal
        isOpen={isAdminConfirmModalOpen}
        onClose={handleCancelAdminUnpaid}
        onConfirm={handleConfirmAdminUnpaid}
        title="Monthly Limit Exhausted"
        message="Your monthly leave limit has been exhausted. If you apply for additional leave, the corresponding amount will be deducted from your salary."
      />
    </div>
  );
}
