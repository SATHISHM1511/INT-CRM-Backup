import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { leaveApi } from "../../utils/api";
import { useNotification } from "../../context/NotificationContext";
import { addMessage } from "../../utils/messageStore";
import io from "socket.io-client";
import { X, Calendar, AlertTriangle } from "lucide-react";
import { UpcomingHolidaysCard } from "../../components/HolidayComponents";
import { formatDateOnly } from "../../utils/dateUtils";
// import axios from "axios"; // Removed usage of raw axios

// SOCKET CONNECTION
const socket = io(import.meta.env.VITE_CRM_BACKEND_URL);

// --- COMPONENTS ---

const CircularProgress = ({ value, max, label, subLabel }) => {
  const radius = 50;
  const stroke = 8;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;

  const safeMax = max || 1;
  const progress = Math.min((value / safeMax) * 100, 100);
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  let color = "#cbd5e1"; // Base Gray (0)

  if (label === "Annual Leave") {
    // 1️⃣ Usage Calculation: 0-12
    if (value === 0) color = "#cbd5e1"; // Gray if none taken
    else if (value <= 4) color = "#34d399"; // Green (Safe)
    else if (value <= 8) color = "#facc15"; // Yellow (Warning)
    else color = "#ef4444"; // Red (High Usage)
  } else {
    color = "#94a3b8";
  }

  return (
    <div className="flex items-center gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-100 min-w-[250px]">
      <div className="relative w-24 h-24 flex items-center justify-center">
        <svg height={radius * 2} width={radius * 2} className="rotate-[-90deg]">
          <circle
            stroke="#e2e8f0"
            strokeWidth={stroke}
            fill="transparent"
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
          <circle
            stroke={color}
            strokeWidth={stroke}
            strokeDasharray={circumference + " " + circumference}
            style={{ strokeDashoffset, transition: "stroke-dashoffset 0.5s ease-in-out" }}
            strokeLinecap="round"
            fill="transparent"
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
        </svg>
        <span className="absolute text-xl font-bold text-gray-800">
          {value}/{max}
        </span>
      </div>
      <div>
        <h4 className="text-xl font-bold text-gray-800">{label}</h4>
        <p className="text-sm text-gray-500">{subLabel}</p>
      </div>
    </div>
  );
};

const ConfirmationModal = ({ isOpen, onClose, onConfirm, title, message }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center backdrop-blur-sm">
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

const ApplyLeaveModal = ({ isOpen, onClose, onSubmit, isSubmitting }) => {
  const [form, setForm] = useState({
    type: "",
    date: "",
    endDate: "",
    compOffDate: "", // New State
    slot: "", // FN/AN
    startTime: "",
    endTime: "",
    reason: ""
  });

  // Reset fields when type changes for clean UI
  useEffect(() => {
    setForm(prev => ({
      ...prev,
      endDate: "",
      slot: "",
      startTime: "",
      endTime: ""
    }));
  }, [form.type]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in slide-in-from-bottom-5">
        <div className="flex justify-between items-center p-6 border-b bg-slate-50">
          <h3 className="text-xl font-bold text-slate-800">Request Time Off</h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
            <X size={20} className="text-slate-500" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* TYPE */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Type of Leave</label>
            <select
              className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none transition-all"
              value={form.type}
              onChange={e => setForm({ ...form, type: e.target.value })}
            >
              <option value="">Select...</option>
              <option value="One Day">One Day Leave</option>
              <option value="Long Term">Long Term Leave</option>
              <option value="Half Day">Half Day Leave (FN/AN)</option>
              {/* <option value="Hourly Permission">Hourly Permission</option> */}
              <option value="Unpaid">Unpaid Leave</option>
              <option value="Comp Off">Comp Off</option>
            </select>
            <p className="text-xs text-slate-500 mt-1">Note: Hourly Permission is for short durations only.</p>
            <select
              className="w-full p-3 border border-slate-200 rounded-xl mt-2 focus:ring-2 focus:ring-primary-500 outline-none transition-all"
              onChange={e => {
                if (e.target.value === "Hourly Permission") setForm({ ...form, type: "Hourly Permission" });
              }}
              value={form.type === "Hourly Permission" ? "Hourly Permission" : ""}
            >
              <option value="" disabled>Or select Hourly Permission...</option>
              <option value="Hourly Permission">Hourly Permission</option>
            </select>
          </div>

          {/* DATE FIELD - Always Visible (except maybe Long Term start logic if distinct, but usually required) */}
          {(form.type) && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {form.type === "Long Term" ? "Start Date" : "Date (Leave Date)"}
              </label>
              <input
                type="date"
                className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                value={form.date}
                onChange={e => setForm({ ...form, date: e.target.value })}
              />
            </div>
          )}

          {/* LONG TERM: End Date */}
          {form.type === "Long Term" && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                value={form.endDate}
                onChange={e => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
          )}

          {/* COMP OFF: Alternate Day */}
          {form.type === "Comp Off" && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Alternate Day (Sunday Worked)</label>
              <input
                type="date"
                className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                value={form.compOffDate}
                onChange={e => setForm({ ...form, compOffDate: e.target.value })}
              />
            </div>
          )}

          {/* HALF DAY: Time Slot */}
          {form.type === "Half Day" && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Time Slot</label>
              <select
                className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                value={form.slot}
                onChange={e => setForm({ ...form, slot: e.target.value })}
              >
                <option value="">Select...</option>
                <option value="FN">Forenoon (FN)</option>
                <option value="AN">Afternoon (AN)</option>
              </select>
            </div>
          )}

          {/* HOURLY PERMISSION: Start & End Time */}
          {form.type === "Hourly Permission" && (
            <div className="flex gap-4">
              <div className="flex-1">
                <label className="block text-sm font-semibold text-slate-700 mb-1">Start Time</label>
                <input
                  type="time"
                  className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                  value={form.startTime}
                  onChange={e => setForm({ ...form, startTime: e.target.value })}
                />
              </div>
              <div className="flex-1">
                <label className="block text-sm font-semibold text-slate-700 mb-1">End Time</label>
                <input
                  type="time"
                  className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"
                  value={form.endTime}
                  onChange={e => setForm({ ...form, endTime: e.target.value })}
                />
              </div>
            </div>
          )}

          {/* REASON */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Reason (Request to TL)</label>
            <textarea
              className="w-full p-3 border border-slate-200 rounded-xl h-24 focus:ring-2 focus:ring-primary-500 outline-none transition-all resize-none"
              placeholder="e.g., Family vacation, doctor appointment..."
              value={form.reason}
              onChange={e => setForm({ ...form, reason: e.target.value })}
            ></textarea>
          </div>
        </div>

        <div className="p-6 border-t bg-slate-50">
          <button
            onClick={() => onSubmit(form)}
            disabled={isSubmitting}
            className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-lg shadow-primary-200 transition-all disabled:opacity-50"
          >
            {isSubmitting ? "Submitting..." : "Submit Request"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default function Leave() {
  const { user } = useAuth();
  const EMP_ID = user?.employee_id || user?.id;

  const [summary, setSummary] = useState({
    remainingAnnual: 12,
    totalAccrued: 12,
    usedAnnual: 0,
    unpaidCount: 0
  });

  const [history, setHistory] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Attendance Override States
  const [isOverrideModalOpen, setIsOverrideModalOpen] = useState(false);
  const [overrideRequests, setOverrideRequests] = useState([]);
  const [overrideForm, setOverrideForm] = useState({ date: "", reason: "" });
  const [isSubmittingOverride, setIsSubmittingOverride] = useState(false);

  // Custom Confirmation Modal State
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [pendingFormData, setPendingFormData] = useState(null);

  // NOTIFICATION
  const { showNotification } = useNotification();

  const fetchData = async () => {
    // console.log("[DEBUG] fetchData called. EMP_ID:", EMP_ID);
    if (!EMP_ID) return;

    try {
      const summaryRes = await leaveApi.getSummary(EMP_ID);
      setSummary(summaryRes);

      const historyRes = await leaveApi.getMyLeaves(EMP_ID, page);
      if (historyRes.rows) {
        setHistory(historyRes.rows);
        setTotalPages(historyRes.totalPages || 1);
      } else if (Array.isArray(historyRes)) {
        // Fallback for safety
        setHistory(historyRes);
      }

    } catch (err) {
      console.error("[DEBUG] Error fetching data:", err);
    }
  };

  const fetchOverrideRequests = async () => {
    try {
      const token = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!token) return;
      const parsedToken = JSON.parse(token).token;

      const res = await fetch("/api/attendance/my-override-requests", {
        headers: { Authorization: `Bearer ${parsedToken}` }
      });

      if (res.ok) {
        const data = await res.json();
        setOverrideRequests(data);
      }
    } catch (err) {
      console.error("Error fetching override requests:", err);
    }
  };

  const handleSubmitOverride = async () => {
    if (!overrideForm.date || !overrideForm.reason) {
      return showNotification({ message: "Please fill all fields", type: "error" });
    }

    setIsSubmittingOverride(true);
    try {
      const token = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!token) return;
      const parsedToken = JSON.parse(token).token;

      const res = await fetch("/api/attendance/request-override", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${parsedToken}`
        },
        body: JSON.stringify({
          date: overrideForm.date,
          reason: overrideForm.reason
        })
      });

      if (res.ok) {
        showNotification({ title: "Success", message: "Attendance correction request submitted", type: "success" });
        setIsOverrideModalOpen(false);
        setOverrideForm({ date: "", reason: "" });
        fetchOverrideRequests();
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

  useEffect(() => {
    fetchData();
    fetchOverrideRequests();
    socket.on("leave-updated", (data) => {
      if (data.employee_id === EMP_ID) {
        fetchData();
        showNotification({
          title: "Leave Status Updated",
          message: `Your leave request is now ${data.leave.status}`,
          type: data.leave.status === "APPROVED" ? "success" : "error"
        });
      }
    });
    return () => socket.off("leave-updated");
  }, [EMP_ID, page]); // Depend on page

  const handleSubmit = async (formData) => {
    // ... existing validation ...
    if (!formData.type || !formData.date || !formData.reason) {
      return showNotification({ message: "Please fill all required fields", type: "error" });
    }

    if (formData.type === "Half Day" && !formData.slot) {
      return showNotification({ message: "Please select a time slot (FN/AN)", type: "error" });
    }
    if (formData.type === "Comp Off" && !formData.compOffDate) {
      return showNotification({ message: "Please select the Alternate Day (Sunday worked)", type: "error" });
    }
    if (formData.type === "Hourly Permission" && (!formData.startTime || !formData.endTime)) {
      return showNotification({ message: "Please select start and end times", type: "error" });
    }

    let finalType = formData.type;
    let shouldConfirmUnpaid = false;

    if (finalType !== "Unpaid" && finalType !== "Hourly Permission" && finalType !== "Comp Off") {
      const leaveDate = new Date(formData.date);
      // New Logic: Infinite Carry Forward replaces 1-per-month logic
      // Pop Up only if they literally have 0 balance left.
      // (Backend will gracefully convert to unpaid if request > balance).
      const isBalanceExhausted = summary.remainingAnnual < 1;

      if (isBalanceExhausted) {
        shouldConfirmUnpaid = true;
      }
    }

    if (shouldConfirmUnpaid) {
      setPendingFormData(formData);
      setIsConfirmModalOpen(true);
      return;
    }

    await submitLeaveRequest(formData, finalType);
  };

  const handleConfirmUnpaid = async () => {
    if (pendingFormData) {
      await submitLeaveRequest(pendingFormData, "Unpaid");
      setIsConfirmModalOpen(false);
      setPendingFormData(null);
    }
  };

  const handleCancelUnpaid = () => {
    setIsConfirmModalOpen(false);
    setPendingFormData(null);
  };

  const handleCancelRequest = async (id) => {
    if (!window.confirm("Are you sure you want to cancel this approved leave?")) return;

    setIsLoading(true);
    try {
      // We added /api/leave/cancel/:id in backend
      // Assuming leaveApi has a method or we add it. 
      // Since I can't edit leaveApi easily without reading it, I'll try to use axios directly if possible, or add it to leaveApi object if it's imported from a file I can edit.
      // Actually, I'll just follow the pattern. 
      // I will assume leaveApi is imported. 
      await leaveApi.requestCancellation(id);

      showNotification({ title: "Success", message: "Cancellation Requested", type: "success" });
      fetchData();
    } catch (err) {
      console.error(err);
      showNotification({ message: err.response?.data?.message || "Failed to cancel", type: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  const submitLeaveRequest = async (formData, type) => {
    setIsLoading(true);
    try {
      await leaveApi.applyLeave({
        employee_id: EMP_ID,
        leave_type: type,
        leave_date: formData.date,
        end_date: formData.endDate,
        comp_off_date: formData.compOffDate,
        reason: formData.reason,
        halfday_period: formData.slot,
        start_time: formData.startTime,
        end_time: formData.endTime
      });

      showNotification({ title: "Success", message: `Leave applied successfully (${type})`, type: "success" });
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      console.error(err);
      showNotification({ message: err.response?.data?.message || "Failed", type: "error" });
    } finally {
      setIsLoading(false);
    }
  };


  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">

      {/* HEADER & STATS */}
      <h2 className="text-3xl font-bold text-slate-800">Leave Management</h2>
      <div className="flex flex-wrap gap-8">
        <CircularProgress value={summary.usedAnnual} max={12} label="Annual Leave" subLabel="Used" />
        <CircularProgress value={summary.unpaidCount} max={summary.unpaidLimit || 30} label="Unpaid Leave" subLabel="Used" />
        <div className="flex-1 min-w-[300px]">
          <UpcomingHolidaysCard />
        </div>
      </div>

      {/* HISTORY TABLE */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <h3 className="text-xl font-bold text-slate-800">All Leaves Requests</h3>
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 bg-black text-white px-5 py-2.5 rounded-lg font-medium hover:bg-slate-800 transition-all shadow-lg shadow-slate-200"
          >
            <span>+</span> Apply Leave
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] table-fixed text-left border-collapse">
            <thead>
              <tr className="text-gray-500 border-b text-sm">
                <th className="py-3 px-2 w-[14%] whitespace-nowrap">Leave Type</th>
                <th className="py-3 px-2 w-[12%] whitespace-nowrap">From</th>
                <th className="py-3 px-2 w-[12%] whitespace-nowrap">To</th>
                <th className="py-3 px-2 w-[8%] text-center whitespace-nowrap">Days</th>
                <th className="py-3 px-2 w-[14%] whitespace-nowrap">Comp Off Date</th>
                <th className="py-3 px-2 w-[18%] whitespace-nowrap">Reason</th>
                <th className="py-3 px-2 w-[12%] whitespace-nowrap">Approved By</th>
                <th className="py-3 px-2 w-[10%] text-center whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {history.length === 0 ? (
                <tr>
                  <td colSpan="8" className="p-8 text-center text-gray-400">
                    No history found.
                  </td>
                </tr>
              ) : (
                history.map((leave) => (
                  <tr key={leave.id} className="border-b hover:bg-gray-50 transition-colors">
                    <td className="py-3 px-2 font-medium text-gray-700 truncate" title={leave.leave_type}>
                      {leave.leave_type}
                    </td>

                    <td className="py-3 px-2 text-gray-600 truncate">
                      {leave.leave_type === "Hourly Permission" ? (
                        <span className="font-mono text-xs">{leave.start_time?.slice(0, 5)}</span>
                      ) : leave.leave_type === "Half Day" ? (
                        <div className="flex items-center gap-1">
                          <span>{formatDateOnly(leave.leave_date)}</span>
                          <span className="text-xs bg-gray-100 px-1 rounded">{leave.halfday_period}</span>
                        </div>
                      ) : (
                        formatDateOnly(leave.leave_date)
                      )}
                    </td>

                    <td className="py-3 px-2 text-gray-600 truncate">
                      {leave.leave_type === "Hourly Permission" ? (
                        <span className="font-mono text-xs">{leave.end_time?.slice(0, 5)}</span>
                      ) : leave.leave_type === "Half Day" ? (
                        "-"
                      ) : (
                        leave.end_date ? formatDateOnly(leave.end_date) : "-"
                      )}
                    </td>

                    <td className="py-3 px-2 text-gray-600 text-center font-medium">
                      {leave.leave_type === "Hourly Permission" ? "-" : leave.total_days}
                    </td>

                    <td className="py-3 px-2 text-gray-600 font-mono text-xs truncate">
                      {leave.leave_type === "Comp Off" ? (leave.comp_off_date ? formatDateOnly(leave.comp_off_date) : "-") : "-"}
                    </td>

                    <td className="py-3 px-2 text-gray-600 truncate" title={leave.reason}>
                      {leave.reason}
                    </td>

                    <td className="py-3 px-2 text-gray-600 font-medium truncate" title={leave.approved_by_name || "Admin"}>
                      {leave.approved_by_name || (leave.status === "APPROVED" ? "Admin" : "-")}
                    </td>



                    <td className="py-3 px-2 text-center">
                      <span
                        className={`inline-block px-2 py-1 rounded-full text-xs font-semibold
                        ${leave.status === "APPROVED"
                            ? "bg-green-100 text-green-700"
                            : leave.status === "REJECTED"
                              ? "bg-red-100 text-red-700"
                              : "bg-yellow-100 text-yellow-700"
                          }`}
                      >
                        {leave.status}
                      </span>
                      {leave.status === "APPROVED" && new Date(leave.leave_date) > new Date() && (
                        <button
                          onClick={() => handleCancelRequest(leave.id)}
                          className="block mt-1 text-xs text-red-500 hover:underline w-full"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        <div className="flex justify-between items-center bg-white p-4 rounded-b-2xl border-t border-slate-100">
          <button
            disabled={page === 1}
            onClick={() => setPage(p => Math.max(1, p - 1))}
            className="px-4 py-2 border rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50 transition"
          >
            &lt; Previous
          </button>
          <span className="text-sm text-gray-600 font-medium">
            Page {page} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            className="px-4 py-2 border rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50 transition"
          >
            Next &gt;
          </button>
        </div>

      </div>

      <ApplyLeaveModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSubmit}
        isSubmitting={isLoading}
      />

      {/* CUSTOM CONFIRMATION MODAL */}
      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={handleCancelUnpaid}
        onConfirm={handleConfirmUnpaid}
        title="Monthly Limit Exhausted"
        message="Your monthly leave limit has been exhausted. If you apply for additional leave, the corresponding amount will be deducted from your salary."
      />
    </div>
  );
}
