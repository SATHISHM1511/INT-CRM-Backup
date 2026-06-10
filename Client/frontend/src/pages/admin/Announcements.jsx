import React, { useEffect, useState, useRef } from "react";
import { useNotification } from "../../context/NotificationContext";
import { addMessage } from "../../utils/messageStore";
import { useSocket } from "../../context/SocketContext";
import { Bell, Globe, Lock, Check, X, Megaphone, Edit } from "lucide-react";

export default function Announcements() {
  const [ann, setAnn] = useState([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [status, setStatus] = useState("info");

  // Audience State
  const [audienceList, setAudienceList] = useState([]); // [{id, name, type, compositeId}]
  const [isAudienceOpen, setIsAudienceOpen] = useState(false);
  const [selectedAudience, setSelectedAudience] = useState(["ALL"]); // Stores 'ALL' or compositeIds
  const dropdownRef = useRef(null);

  // Notify Super Admin State
  const [isNotifyModalOpen, setIsNotifyModalOpen] = useState(false);
  const [notifyForm, setNotifyForm] = useState({
    title: "",
    message: "",
    // name removed
    company: "",
    status: "Active",
    priority: "Info"
  });

  // Edit State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({ id: null, title: "", message: "" });
  const [currentUserEmail, setCurrentUserEmail] = useState("");

  const { showNotification } = useNotification();
  const socket = useSocket();

  useEffect(() => {
    // Get current user email for edit permission check
    const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
    if (storedUser) {
      const { email } = JSON.parse(storedUser);
      setCurrentUserEmail(email);
    }
  }, []);

  useEffect(() => {
    fetchData();

    if (socket) {
      const handleUpdate = (data) => {
        if (data.type === "announcement_created") {
          fetchAnnouncements();
        }
      };
      socket.on("dashboard-update", handleUpdate);
      const interval = setInterval(fetchAnnouncements, 3 * 60 * 1000);
      return () => {
        socket.off("dashboard-update", handleUpdate);
        clearInterval(interval);
      };
    }
  }, [socket]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsAudienceOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchData = async () => {
    const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
    if (!storedUser) return;
    const { token } = JSON.parse(storedUser);
    const headers = { Authorization: `Bearer ${token}` };

    setLoading(true);

    try {
      const [annRes, empRes, adminRes] = await Promise.all([
        fetch("/api/announcements/all", { headers }),
        fetch("/api/admin/employees", { headers }),
        fetch("/api/admin/admins", { headers })
      ]);

      if (annRes.ok) {
        const data = await annRes.json();
        const mapped = data.map(a => {
          const dateObj = new Date(a.created_at);
          let userCount = 0;
          if (Array.isArray(a.audience_users)) {
            userCount = a.audience_users.length;
          }

          return {
            id: a.id,
            title: a.title,
            text: a.message,
            status: a.priority || "general",
            published_by: a.created_by_name || "Admin",
            creator_email: a.created_by,
            audience_type: a.audience_type || 'all',
            audience_users: a.audience_users || [],
            userCount,
            date: dateObj.toLocaleDateString('en-GB') + ", " + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          };
        });
        setAnn(mapped);
      }

      let users = [];
      if (empRes.ok) {
        const emps = await empRes.json();
        users = [...users, ...emps.map(e => ({
          id: e.id || e.employee_id,
          name: e.name || e.employee_name,
          type: 'employee',
          compositeId: `employee:${e.id || e.employee_id}`
        }))];
      }
      if (adminRes.ok) {
        const admins = await adminRes.json();
        users = [...users, ...admins.map(a => ({
          id: a.id,
          name: a.name,
          type: 'admin',
          compositeId: `admin:${a.id}`
        }))];
      }
      setAudienceList(users);

    } catch (err) {
      console.error("fetchData Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAnnouncements = async () => {
    const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
    if (!storedUser) return;
    const { token } = JSON.parse(storedUser);
    try {
      const res = await fetch("/api/announcements/all", { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        const mapped = data.map(a => {
          const dateObj = new Date(a.created_at);
          let userCount = 0;
          if (Array.isArray(a.audience_users)) {
            userCount = a.audience_users.length;
          }
          return {
            id: a.id,
            title: a.title,
            text: a.message,
            status: a.priority || "general",
            published_by: a.created_by_name || "Admin",
            creator_email: a.created_by,
            audience_type: a.audience_type || 'all',
            audience_users: a.audience_users || [],
            userCount,
            date: dateObj.toLocaleDateString('en-GB') + ", " + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          };
        });
        setAnn(mapped);
      }
    } catch (e) { }
  };

  const handleAudienceSelect = (val) => {
    if (val === 'ALL') {
      // If ALL is clicked:
      // If currently selected, deselect everything (empty).
      // If not selected, select ONLY ALL.
      if (selectedAudience.includes('ALL')) {
        setSelectedAudience([]);
      } else {
        setSelectedAudience(['ALL']);
      }
    } else {
      // If a specific user is clicked:
      let newSelection = [...selectedAudience];

      // If 'ALL' was previously selected, clear it first
      if (newSelection.includes('ALL')) {
        newSelection = [];
      }

      // Toggle selection
      if (newSelection.includes(val)) {
        newSelection = newSelection.filter(x => x !== val);
      } else {
        newSelection.push(val);
      }

      setSelectedAudience(newSelection);
    }
  };

  const handleCreate = async () => {
    if (!title.trim() || !text.trim()) {
      showNotification({ title: "Validation", message: "Please fill all fields", type: "error", icon: "⚠️" });
      return;
    }

    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      const { token } = JSON.parse(storedUser);

      // Construct Payload - STRICTLY "audience_type" and "audience_users"
      // If selectedAudience includes "ALL", it is PUBLIC.
      // If it has specific users, it is PRIVATE.
      // If empty, it's invalid.

      const isAudienceAll = selectedAudience.includes("ALL");
      let payloadAudienceType;
      let payloadAudienceUsers = null;

      if (isAudienceAll) {
        payloadAudienceType = 'all';
        payloadAudienceUsers = null;
      } else {
        if (selectedAudience.length === 0) {
          showNotification({ title: "Validation", message: "Please select an audience", type: "error", icon: "⚠️" });
          return;
        }
        payloadAudienceType = 'private';

        // Map to array of objects {id, role, name}
        payloadAudienceUsers = selectedAudience.map(cid => {
          const user = audienceList.find(u => u.compositeId === cid);
          // Ensure we send 'role' matching backend expectation (employee|admin) AND name for target table
          return user ? { id: user.id, name: user.name, role: user.type } : null;
        }).filter(Boolean);
      }

      console.log("Sending Payload:", {
        title,
        audience_type: payloadAudienceType,
        audience_users: payloadAudienceUsers
      });

      const res = await fetch("/api/announcements/create", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({
          title: title.trim(),
          message: text.trim(),
          status: status,
          audience_type: payloadAudienceType, // 'all' | 'private'
          audience_users: payloadAudienceUsers // null | [{id, role}, ...]
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to publish");
      }

      fetchAnnouncements();
      setTitle("");
      setText("");
      setStatus("info");
      setSelectedAudience(["ALL"]);

      showNotification({ title: "Published", message: "Announcement published successfully", type: "announcement", icon: "📢" });

    } catch (error) {
      console.error(error);
      showNotification({ title: "Error", message: error.message || "Failed to publish", type: "error", icon: "❌" });
    }
  };

  const getStatusStyles = (st) => {
    switch (st) {
      case "critical": return { bg: "bg-red-50", border: "border-red-200", badge: "bg-red-100 text-red-800", icon: "text-red-500" };
      case "info": return { bg: "bg-blue-50", border: "border-blue-200", badge: "bg-blue-100 text-blue-800", icon: "text-blue-500" };
      default: return { bg: "bg-green-50", border: "border-green-200", badge: "bg-green-100 text-green-800", icon: "text-green-500" };
    }
  };

  const handleNotifySuperAdmin = async () => {
    if (!notifyForm.title || !notifyForm.message || !notifyForm.company) {
      showNotification({ title: "Validation", message: "Please fill all fields", type: "error", icon: "⚠️" });
      return;
    }

    const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
    if (!storedUser) {
      showNotification({ title: "Error", message: "User not authenticated", type: "error", icon: "❌" });
      return;
    }
    const { token } = JSON.parse(storedUser);

    try {
      const res = await fetch("/api/announcements/notify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          title: notifyForm.title,
          message: notifyForm.message,
          company_name: notifyForm.company, // Changed key to match backend expectation
          status: notifyForm.status,
          priority: notifyForm.priority
        })
      });

      if (res.ok) {
        showNotification({ title: "Success", message: "Super Admin Notified Successfully", type: "success", icon: "🚀" });
        setIsNotifyModalOpen(false);
        setNotifyForm({ title: "", message: "", company: "", status: "Active", priority: "Info" });
      } else {
        throw new Error("Failed to notify");
      }
    } catch (err) {
      showNotification({ title: "Error", message: "Failed to notify Super Admin", type: "error", icon: "❌" });
    }
  };

  const openEditModal = (a) => {
    setEditForm({ id: a.id, title: a.title, message: a.text });
    setIsEditModalOpen(true);
  };

  const handleUpdateAnnouncement = async () => {
    if (!editForm.title.trim() || !editForm.message.trim()) {
      showNotification({ title: "Validation", message: "Title and message cannot be empty", type: "error", icon: "⚠️" });
      return;
    }

    const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
    if (!storedUser) return;
    const { token } = JSON.parse(storedUser);

    try {
      const res = await fetch(`/api/announcements/update/${editForm.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          title: editForm.title,
          message: editForm.message
        })
      });

      const data = await res.json();

      if (res.ok) {
        showNotification({ title: "Success", message: "Announcement updated successfully", type: "success", icon: "✅" });
        setIsEditModalOpen(false);
        fetchAnnouncements(); // Refresh list
      } else {
        throw new Error(data.error || "Failed to update");
      }
    } catch (err) {
      console.error(err);
      showNotification({ title: "Error", message: err.message, type: "error", icon: "❌" });
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow space-y-10 relative">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold text-primary-800">Company Announcements</h2>
        <button
          onClick={() => setIsNotifyModalOpen(true)}
          className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition shadow-sm font-medium flex items-center gap-2"
        >
          <Megaphone size={18} />
          Notify Super Admin
        </button>
      </div>

      {isNotifyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden transform transition-all scale-100">
            <div className="px-6 py-4 border-b flex justify-between items-center bg-gray-50">
              <h3 className="text-lg font-bold text-gray-800">Notify Super Admin</h3>
              <button onClick={() => setIsNotifyModalOpen(false)} className="text-gray-400 hover:text-red-500 transition">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Announcement Title</label>
                <input
                  type="text"
                  className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-purple-200 focus:border-purple-500 outline-none transition"
                  placeholder="e.g. System Maintenance Update"
                  value={notifyForm.title}
                  onChange={e => setNotifyForm({ ...notifyForm, title: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                <textarea
                  className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-purple-200 focus:border-purple-500 outline-none h-24 transition resize-none"
                  placeholder="Enter details..."
                  value={notifyForm.message}
                  onChange={e => setNotifyForm({ ...notifyForm, message: e.target.value })}
                ></textarea>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Company Name</label>
                  <input
                    type="text"
                    className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-purple-200 focus:border-purple-500 outline-none transition"
                    value={notifyForm.company}
                    onChange={e => setNotifyForm({ ...notifyForm, company: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-purple-200 focus:border-purple-500 outline-none bg-white"
                    value={notifyForm.status}
                    onChange={e => setNotifyForm({ ...notifyForm, status: e.target.value })}
                  >
                    <option value="Active">Active</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Draft">Draft</option>
                    <option value="Expired">Expired</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Priority / Type</label>
                  <select
                    className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-purple-200 focus:border-purple-500 outline-none bg-white"
                    value={notifyForm.priority}
                    onChange={e => setNotifyForm({ ...notifyForm, priority: e.target.value })}
                  >
                    <option value="Info">Info</option>
                    <option value="Critical">Critical</option>
                    <option value="General">General</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Audience</label>
                <input type="text" value="ALL (Fixed)" disabled className="w-full p-2.5 border rounded-lg bg-gray-100 text-gray-500 cursor-not-allowed" />
              </div>

            </div>

            <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3">
              <button
                onClick={() => setIsNotifyModalOpen(false)}
                className="px-4 py-2 rounded-lg text-gray-600 hover:bg-gray-200 transition font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleNotifySuperAdmin}
                className="px-6 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-700 transition shadow-lg hover:shadow-xl font-medium"
              >
                Publish Announcement
              </button>
            </div>
          </div>
        </div>
      )}

      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden transform transition-all scale-100">
            <div className="px-6 py-4 border-b flex justify-between items-center bg-gray-50">
              <h3 className="text-lg font-bold text-gray-800">Edit Announcement</h3>
              <button onClick={() => setIsEditModalOpen(false)} className="text-gray-400 hover:text-red-500 transition">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-purple-200 outline-none"
                  value={editForm.title}
                  onChange={e => setEditForm({ ...editForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                <textarea
                  className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-purple-200 outline-none h-32 resize-none"
                  value={editForm.message}
                  onChange={e => setEditForm({ ...editForm, message: e.target.value })}
                ></textarea>
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3">
              <button onClick={() => setIsEditModalOpen(false)} className="px-4 py-2 rounded-lg text-gray-600 hover:bg-gray-200 transition">Cancel</button>
              <button onClick={handleUpdateAnnouncement} className="px-6 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition shadow-lg">Save Changes</button>
            </div>
          </div>
        </div>
      )}

      <div className="p-5 border rounded-lg bg-gray-50 space-y-4">
        <h3 className="text-lg font-semibold text-gray-700">Create New Announcement</h3>

        <input
          type="text"
          placeholder="Enter announcement title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full p-3 border rounded focus:ring focus:ring-primary-200"
        />

        <textarea
          placeholder="Enter announcement message"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full p-3 border rounded h-24 focus:ring focus:ring-primary-200"
        ></textarea>

        <div className="flex gap-4">
          <div className="w-1/3">
            <label className="text-sm font-medium text-gray-600 block mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full p-2 border rounded"
            >
              <option value="critical">Critical</option>
              <option value="info">Info</option>
              <option value="general">General</option>
            </select>
          </div>

          <div className="w-2/3 relative" ref={dropdownRef}>
            <label className="text-sm font-medium text-gray-600 block mb-1">Audience</label>

            <div
              className="w-full p-2 border rounded bg-white cursor-pointer min-h-[42px] flex flex-wrap gap-2 items-center"
              onClick={() => setIsAudienceOpen(!isAudienceOpen)}
            >
              {selectedAudience.includes("ALL") ? (
                <span className="bg-primary-100 text-primary-800 text-xs font-semibold px-2 py-1 rounded-full">Public (All Users)</span>
              ) : selectedAudience.length > 0 ? (
                selectedAudience.map(cid => {
                  const u = audienceList.find(x => x.compositeId === cid);
                  return u ? (
                    <span key={cid} className="bg-gray-200 text-gray-800 text-xs px-2 py-1 rounded-full flex items-center gap-1">
                      {u.name}
                      <X size={12} className="cursor-pointer hover:text-red-600" onClick={(e) => { e.stopPropagation(); handleAudienceSelect(cid); }} />
                    </span>
                  ) : null;
                })
              ) : (
                <span className="text-gray-400 text-sm">Select Audience...</span>
              )}
            </div>

            {isAudienceOpen && (
              <div className="absolute top-full left-0 w-full mt-1 bg-white border rounded shadow-lg z-10 max-h-60 overflow-y-auto">
                <div
                  className={`p-2 hover:bg-gray-50 cursor-pointer flex items-center justify-between border-b ${selectedAudience.includes("ALL") ? "bg-primary-50" : ""}`}
                  onClick={() => handleAudienceSelect('ALL')}
                >
                  <span className="font-semibold text-sm">All Employees & Admins</span>
                  {selectedAudience.includes("ALL") && <Check size={16} className="text-primary-600" />}
                </div>

                <div className="bg-gray-100 px-2 py-1 text-xs font-bold text-gray-500">EMPLOYEES</div>
                {audienceList.filter(u => u.type === 'employee').map(u => (
                  <div
                    key={u.compositeId}
                    className={`p-2 hover:bg-gray-50 cursor-pointer flex items-center justify-between ${selectedAudience.includes(u.compositeId) ? "bg-blue-50" : ""}`}
                    onClick={() => handleAudienceSelect(u.compositeId)}
                  >
                    <span className="text-sm">{u.name}</span>
                    {selectedAudience.includes(u.compositeId) && <Check size={16} className="text-blue-600" />}
                  </div>
                ))}

                <div className="bg-gray-100 px-2 py-1 text-xs font-bold text-gray-500">ADMINS</div>
                {audienceList.filter(u => u.type === 'admin').map(u => (
                  <div
                    key={u.compositeId}
                    className={`p-2 hover:bg-gray-50 cursor-pointer flex items-center justify-between ${selectedAudience.includes(u.compositeId) ? "bg-blue-50" : ""}`}
                    onClick={() => handleAudienceSelect(u.compositeId)}
                  >
                    <span className="text-sm">{u.name}</span>
                    {selectedAudience.includes(u.compositeId) && <Check size={16} className="text-blue-600" />}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          onClick={handleCreate}
          className="bg-primary-600 text-white px-5 py-2 rounded hover:bg-primary-700 transition"
        >
          Publish Announcement
        </button>
      </div>

      <div className="space-y-4">
        {loading ? <p>Loading announcements...</p> : ann.length > 0 ? ann.map((a) => {
          const styles = getStatusStyles(a.status);
          const isPublic = a.audience_type === 'all';
          return (
            <div key={a.id} className={`p-5 rounded-lg border ${styles.bg} ${styles.border} shadow-sm transition hover:shadow-md relative group`}>

              {/* Edit Option - Visible ONLY to Creator */}
              {currentUserEmail && a.creator_email === currentUserEmail && (
                <button
                  onClick={() => openEditModal(a)}
                  className="absolute top-4 right-4 p-1.5 rounded-full bg-white/50 hover:bg-white text-gray-500 hover:text-blue-600 transition shadow-sm opacity-0 group-hover:opacity-100"
                  title="Edit Announcement"
                >
                  <Edit size={16} />
                </button>
              )}

              <div className="flex items-start gap-3 mb-3">
                <Bell className={`w-6 h-6 mt-1 flex-shrink-0 ${styles.icon}`} />
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-gray-800 leading-tight">{a.title}</h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm text-gray-600">
                    <span className="font-medium">Published By: <span className="text-gray-900">{a.published_by}</span></span>

                    <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wide flex items-center gap-1 ${isPublic ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                      {isPublic ? <Globe size={12} /> : <Lock size={12} />}
                      {isPublic ? "Public" : `Private • ${a.userCount} Users`}
                    </span>

                    <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wide ${styles.badge}`}>{a.status}</span>
                    <span className="text-gray-500">Date & Time: {a.date}</span>
                  </div>
                  {!isPublic && a.audience_users && a.audience_users.length > 0 && (
                    <div className="mt-2 text-xs text-gray-500">
                      <span className="font-semibold">Recipients:</span> {a.audience_users.map(u => u.name).join(", ")}
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-2 pl-9 text-gray-700 leading-relaxed whitespace-pre-wrap">{a.text}</div>
            </div>
          );
        }) : <p className="text-gray-500">No announcements found.</p>}
      </div>
    </div>
  );
}
