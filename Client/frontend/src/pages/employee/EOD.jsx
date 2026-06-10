// src/pages/employee/EOD.jsx
import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNotification } from "../../context/NotificationContext";
import { addMessage } from "../../utils/messageStore";
import { Filter, Edit, Check, X, Trash2 } from "lucide-react";
import UserAvatar from "../../components/common/meet/UserAvatar";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

export default function EmpEOD() {
  const { user } = useAuth();
  const { showNotification } = useNotification();

  const [work, setWork] = useState("");
  const [startTime, setStartTime] = useState("9:00 AM");
  const [endTime, setEndTime] = useState("6:00 PM");
  const [status, setStatus] = useState("Completed");
  const [eodList, setEodList] = useState([]);

  // Filter & Pagination State
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Edit State
  const [editingId, setEditingId] = useState(null);
  const [editStatus, setEditStatus] = useState("");
  const [editWork, setEditWork] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [currentProfile, setCurrentProfile] = useState(null);

  const formatTime12Hour = (timeStr) => {
    if (!timeStr) return "";
    if (timeStr.toLowerCase().includes('am') || timeStr.toLowerCase().includes('pm')) return timeStr;
    const [hours, minutes] = timeStr.split(':');
    const h = parseInt(hours, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${minutes} ${ampm}`;
  };

  const handleSaveEdit = async (id) => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const res = await fetch(`/api/eod/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ status: editStatus, work: editWork })
      });

      if (res.ok) {
        setEodList(prev => prev.map(e => e.id === id ? { ...e, status: editStatus, work_description: editWork } : e));
        setEditingId(null);
        showNotification({ title: "Updated", message: "EOD updated successfully", type: "success" });
      } else {
        showNotification({ title: "Error", message: "Failed to update EOD", type: "error" });
      }
    } catch (err) {
      console.error(err);
      showNotification({ title: "Error", message: "Something went wrong", type: "error" });
    }
  };

  const handleDeleteEOD = async (id) => {
    if (!window.confirm("Are you sure you want to delete this EOD report?")) return;

    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const res = await fetch(`/api/eod/${id}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      if (res.ok) {
        setEodList(prev => prev.filter(e => e.id !== id));
        showNotification({ title: "Deleted", message: "EOD report deleted", type: "success" });
      } else {
        showNotification({ title: "Error", message: "Failed to delete EOD", type: "error" });
      }
    } catch (err) {
      console.error(err);
      showNotification({ title: "Error", message: "Something went wrong", type: "error" });
    }
  };

  // Filter Logic
  const filteredEODs = eodList.filter(eod => {
    const matchesStatus = statusFilter === "All" || (eod.status || "Completed") === statusFilter;

    let matchesDate = true;
    if (dateFilter) {
      const reportDate = new Date(eod.created_at).toISOString().split('T')[0];
      matchesDate = reportDate === dateFilter;
    }

    return matchesStatus && matchesDate;
  });


  // Pagination Logic
  const totalPages = Math.ceil(filteredEODs.length / itemsPerPage);
  const paginatedEODs = filteredEODs.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const timeOptions = [
    "6:00 AM", "6:30 AM", "7:00 AM", "7:30 AM",
    "8:00 AM", "8:30 AM", "9:00 AM", "9:30 AM",
    "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
    "12:00 PM", "12:30 PM", "1:00 PM", "1:30 PM",
    "2:00 PM", "2:30 PM", "3:00 PM", "3:30 PM",
    "4:00 PM", "4:30 PM", "5:00 PM", "5:30 PM",
    "6:00 PM", "6:30 PM", "7:00 PM", "7:30 PM",
    "8:00 PM"
  ];

  const fetchProfile = async () => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const res = await fetch("/api/profile/me", {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        setCurrentProfile(data);
        // Also update AuthContext if beneficial? No, keep it local to avoid complexity.
      }
    } catch (err) {
      console.error("Failed to fetch profile", err);
    }
  };

  // Fetch EODs on mount
  useEffect(() => {
    fetchEODs();
    fetchProfile();
  }, []);

  const fetchEODs = async () => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const res = await fetch("/api/eod", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEodList(data);
      }
    } catch (err) {
      console.error("Failed to fetch EODs", err);
    }
  };

  const handleSubmit = async () => {
    if (!work.trim()) {
      try {
        showNotification({
          title: "Validation",
          message: "Please enter today's work",
          type: "error",
          duration: 4000,
          icon: "⚠️",
        });
      } catch (err) { }
      return;
    }

    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) {
        showNotification({ title: "Auth Error", message: "Please log in", type: "error" });
        return;
      }
      const { token } = JSON.parse(storedUser);

      const res = await fetch("/api/eod", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          work,
          startTime,
          endTime,
          status
        })
      });

      if (!res.ok) throw new Error("Failed to submit");

      const newEOD = await res.json();

      // Update list locally
      setEodList([newEOD, ...eodList]);

      try {
        showNotification({
          title: "EOD Submitted",
          message: "Your end-of-day report was submitted.",
          type: "eod",
          duration: 4000,
          icon: "📄",
        });
        addMessage({
          type: "eod",
          title: "EOD Submitted",
          description: `EOD submitted by ${user?.fullName || 'Employee'}`,
          icon: "📄",
        });
      } catch (err) { }

      setWork("");
      setStartTime("9:00 AM");
      setEndTime("6:00 PM");
      setStatus("Completed");
      setShowForm(false); // Hide form after success

    } catch (error) {
      console.error("Submit EOD error:", error);
      showNotification({
        title: "Error",
        message: "Failed to submit EOD",
        type: "error"
      });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* HEADER + ADD BUTTON */}
      <div className="flex justify-end">
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-indigo-700 transition shadow-sm flex items-center gap-2"
          >
            <span>+</span> Add EOD
          </button>
        )}
      </div>
      {/* SUBMISSION FORM */}
      {showForm && (
        <div className="bg-white p-6 rounded-xl shadow-lg border border-indigo-50 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-3xl font-bold text-primary-900">Submit EOD</h2>
            <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600">
              <X size={24} />
            </button>
          </div>

          <div className="space-y-4">

            {/* WORK INPUT */}
            <div>
              <label className="font-semibold">Today's Work</label>
              <textarea
                value={work}
                onChange={(e) => setWork(e.target.value)}
                className="w-full p-3 mt-1 rounded border focus:ring focus:ring-primary-200"
                rows={4}
                placeholder="Describe your tasks..."
              />
            </div>

            {/* TIME SELECT (START + END) */}
            <div>
              <label className="font-semibold">Working Hours</label>

              <div className="grid grid-cols-2 gap-3 mt-2">
                <select
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="p-3 border rounded-lg"
                >
                  {timeOptions.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>

                <select
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="p-3 border rounded-lg"
                >
                  {timeOptions.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* STATUS */}
            <div>
              <label className="font-semibold">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full p-3 mt-1 rounded border"
              >
                <option>Completed</option>
                <option>Progress</option>
                <option>Hold</option>
                <option>Urgent</option>
              </select>
            </div>

            {/* SUBMIT BUTTON */}
            <button
              onClick={handleSubmit}
              className="w-full bg-primary-700 hover:bg-primary-800 text-white p-3 rounded-lg mt-4 transition"
            >
              Submit EOD
            </button>
          </div>
        </div>
      )}
      {/* HISTORY LIST TABLE */}
      <div className="bg-white rounded-xl shadow-lg overflow-hidden border border-gray-100">
        <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
          <h3 className="text-xl font-bold text-gray-800">Past EOD Reports</h3>

          <div className="flex items-center gap-2">
            {/* DATE FILTER */}
            <div className="relative">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => { setDateFilter(e.target.value); setCurrentPage(1); }}
                className="pl-3 pr-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm"
              />
            </div>

            {/* STATUS FILTER */}
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                className="pl-9 pr-8 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer appearance-none shadow-sm"
              >
                <option value="All">All Status</option>
                <option value="Completed">Completed</option>
                <option value="Hold">Hold</option>
                <option value="Pending">Pending</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
              <tr>
                <th className="p-4 border-b">Name</th>
                <th className="p-4 border-b w-1/3">Type of Work</th>
                <th className="p-4 border-b">Working Hours</th>
                <th className="p-4 border-b text-center">Status</th>
                <th className="p-4 border-b text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paginatedEODs.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-8 text-center text-gray-400 italic">
                    No reports found.
                  </td>
                </tr>
              ) : (
                paginatedEODs.map((eod) => (
                  <tr key={eod.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="p-4 align-top">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          user={{
                            name: eod.employee_name || user?.fullName || "Me",
                            photo: currentProfile?.photo || user?.profileImage
                          }}
                          size="sm"
                          className="bg-blue-600 text-white"
                        />
                        <div className="font-semibold text-gray-900 text-sm">
                          {eod.employee_name || user?.fullName || "Me"}
                        </div>
                      </div>
                    </td>
                    <td className="p-4 align-top">
                      {editingId === eod.id ? (
                        <textarea
                          value={editWork}
                          onChange={(e) => setEditWork(e.target.value)}
                          className="w-full text-sm p-1 border rounded"
                          rows={3}
                        />
                      ) : (
                        <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed line-clamp-2">
                          {eod.work_description || eod.work_details || "No details provided"}
                        </p>
                      )}
                    </td>
                    <td className="p-4 align-top whitespace-nowrap">
                      <div className="text-sm text-gray-900 font-medium">
                        {formatTime12Hour(eod.start_time)} - {formatTime12Hour(eod.end_time)}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {formatDateOnly(eod.created_at)}
                      </div>
                    </td>
                    <td className="p-4 align-top text-center">
                      {editingId === eod.id ? (
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="text-xs border rounded p-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <option value="Completed">Completed</option>
                          <option value="Hold">Hold</option>
                          <option value="Pending">Pending</option>
                          <option value="Urgent">Urgent</option>
                        </select>
                      ) : (
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold border
                                        ${(eod.status || "Completed") === 'Completed' ? 'bg-green-50 text-green-700 border-green-100' :
                            (eod.status) === 'Hold' ? 'bg-orange-50 text-orange-700 border-orange-100' :
                              (eod.status) === 'Urgent' ? 'bg-red-50 text-red-700 border-red-100' :
                                'bg-blue-50 text-blue-700 border-blue-100'
                          }`}>
                          {eod.status || "Completed"}
                        </span>
                      )}
                    </td>
                    <td className="p-4 align-top text-center">
                      {editingId === eod.id ? (
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => handleSaveEdit(eod.id)}
                            className="p-1 text-green-600 hover:bg-green-50 rounded transition-colors"
                            title="Save"
                          >
                            <Check size={16} />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                            title="Cancel"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => {
                              setEditingId(eod.id);
                              setEditStatus(eod.status || "Completed");
                              setEditWork(eod.work_description || eod.work_details || "");
                            }}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit"
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteEOD(eod.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-gray-100 flex justify-between items-center bg-gray-50/30">
            <span className="text-sm text-gray-500">
              Page <span className="font-bold text-gray-900">{currentPage}</span> of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1 px-3 bg-white border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm font-medium"
              >
                Prev
              </button>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1 px-3 bg-white border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm font-medium"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

