import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

const TYPE_ICONS = {
  login: "🔓",
  logout: "🔒",
  attendance: "⏱️",
  task: "✓",
  leave: "🏖️",
  meeting: "📞",
  employee: "👤",
  delete: "🗑️",
  announcement: "📢",
  eod: "📋",
  project: "📂",
  message: "💬",
};

const TYPE_COLORS = {
  login: "!bg-blue-50 !text-blue-700 dark:!bg-blue-50 dark:!text-blue-700",
  logout: "!bg-orange-50 !text-orange-700 dark:!bg-orange-50 dark:!text-orange-700",
  attendance: "!bg-orange-50 !text-orange-700 dark:!bg-orange-50 dark:!text-orange-700",
  task: "!bg-[#ECFDF3] !text-green-800 border border-green-200 dark:!bg-[#ECFDF3] dark:!text-green-800",
  leave: "!bg-purple-50 !text-purple-700 dark:!bg-purple-50 dark:!text-purple-700",
  meeting: "!bg-indigo-50 !text-indigo-700 dark:!bg-indigo-50 dark:!text-indigo-700",
  employee: "!bg-pink-50 !text-pink-700 dark:!bg-pink-50 dark:!text-pink-700",
  delete: "!bg-red-50 !text-red-700 dark:!bg-red-50 dark:!text-red-700",
  announcement: "!bg-yellow-50 !text-yellow-700 dark:!bg-yellow-50 dark:!text-yellow-700",
  eod: "!bg-cyan-50 !text-cyan-700 dark:!bg-cyan-50 dark:!text-cyan-700",
  project: "!bg-orange-50 !text-orange-700 dark:!bg-orange-50 dark:!text-orange-700",
  message: "!bg-blue-50 !text-blue-700 dark:!bg-blue-50 dark:!text-blue-700",
};

export default function EmployeeMessages() {
  const nav = useNavigate();
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchMessages = async () => {
    if (!user) return;
    try {
      setLoading(true);
      // Fetch messages for current user
      const notifResPromise = fetch(`/api/notifications?email=${user.email}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      const eodResPromise = fetch(`/api/eod`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });

      const [notifRes, eodRes] = await Promise.all([notifResPromise, eodResPromise]);

      let combined = [];

      if (notifRes.ok) {
        const data = await notifRes.json();
        console.log("🔔 Notifications Data (Emp):", data); // Debug log
        const mappedNotifs = data.notifications
          .filter(n => (n.type ? n.type.toLowerCase() : 'message') !== 'eod')
          .map(n => ({
            // For notification_targets rows: id = nt.id, notification_id = nt.notification_id
            // For self-created meetings:    id = n.id,  notification_id = n.id
            id: n.id || n.notification_id,
            deleteId: n.id || n.notification_id, // nt.id for normal, n.id for meetings
            notificationId: n.notification_id,   // always the notifications.id
            title: n.title,
            description: n.description || n.message,
            type: n.type ? n.type.toLowerCase() : 'message',
            timestamp: n.timestamp || n.created_at,
            projectId: n.project_id,
            sender: n.sender || n.created_by_name,
            redirectUrl: n.redirect_url,
            isRead: n.is_read,
            senderEmail: n.sender_email,
            targetEmail: n.target_email
          }))
          .filter(msg => msg.title || msg.description); // Remove empty messages
        combined = [...combined, ...mappedNotifs];
      }

      if (eodRes.ok) {
        const eodData = await eodRes.json();
        const mappedEod = eodData.map(e => ({
          id: `eod-${e.id}`,
          title: "EOD Report",
          description: e.work_description,
          type: 'eod',
          timestamp: e.created_at,
          sender: e.employee_name,
          status: e.status,
          startTime: e.start_time,
          endTime: e.end_time,
          isRead: true
        }));
        combined = [...combined, ...mappedEod];
      }

      combined.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setMessages(combined);
    } catch (err) {
      console.error("Failed to fetch messages", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, [user]);

  const filteredMessages =
    filter === "all"
      ? messages.filter(m => m.type !== 'announcement') // Hide announcements from 'All'
      : messages.filter((m) => m.type === filter);

  const handleNavigate = (msg) => {
    // 1. Prefer explicit redirectUrl
    if (msg.redirectUrl) {
      nav(msg.redirectUrl);
      return;
    }

    // 2. Fallback logic
    if (msg.type === 'project') {
      nav(msg.projectId ? `/employee/projects` : '/employee/projects');
      return;
    }
    if (msg.type === 'message' || msg.chat_type) {
      nav('/employee/chat');
      return;
    }

    const routes = {
      task: user.role === 'admin' ? "/admin/tasks" : "/employee/tasks",
      leave: "/employee/leave",
      meeting: "/employee/video",
      announcement: "/employee/announcements",
      eod: "/employee/eod",
    };

    if (routes[msg.type]) nav(routes[msg.type]);
  };

  const handleDelete = async (id, e, deleteId) => {
    e.stopPropagation();

    // Snapshot for rollback if API fails
    const snapshot = messages.find(m => m.id === id);

    // Optimistically remove from UI
    setMessages(prev => prev.filter(m => m.id !== id));

    try {
      let type, rawId;
      if (String(id).startsWith('eod-')) {
        type = 'eod';
        rawId = String(id).replace('eod-', '');
      } else {
        type = 'notif';
        rawId = deleteId || id;
      }

      const res = await fetch(`/api/notifications/${type}/${rawId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user.token}` }
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.error('[Employee Messages] Delete failed:', err.error || res.status);
        // Restore item in UI — DB delete failed, message must stay
        if (snapshot) {
          setMessages(prev => {
            const updated = [...prev, snapshot];
            return updated.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
          });
        }
      }
    } catch (err) {
      console.error('[Employee Messages] Delete request error:', err);
      // Restore on network error
      if (snapshot) {
        setMessages(prev => {
          const updated = [...prev, snapshot];
          return updated.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        });
      }
    }
  };


  return (
    <div className="p-6 bg-white rounded-lg shadow">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold text-gray-800">
          Messages & Notifications
        </h2>
        <button onClick={fetchMessages} className="text-sm text-indigo-600 hover:underline">Refresh</button>
      </div>
      {/* Filter Buttons */}
      <div className="flex gap-2 mb-6 flex-wrap">
        <button
          onClick={() => setFilter("all")}
          className={`px-4 py-2 rounded-lg font-medium transition ${filter === "all"
            ? "bg-primary-600 text-white"
            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
        >
          All
        </button>

        {["project", "message", "attendance", "task", "meeting", "announcement", "eod"].map(
          (t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-4 py-2 rounded-lg font-medium transition capitalize ${filter === t
                ? "bg-primary-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
            >
              {t}
            </button>
          )
        )}
      </div>
      {/* Messages List */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-6 text-center text-gray-500">Loading messages...</div>
        ) : filteredMessages.length === 0 ? (
          <div className="p-6 text-center text-gray-500 bg-gray-50 rounded-lg">
            No messages
          </div>
        ) : (
          filteredMessages.map((msg) => (
            <div
              key={msg.id}
              onClick={() => handleNavigate(msg)}
              className={`p-4 rounded-lg border-l-4 cursor-pointer transition hover:shadow-md ${TYPE_COLORS[msg.type] || "!bg-gray-50 !text-gray-700 dark:!bg-gray-50 dark:!text-gray-700"
                }`}
              style={{ colorScheme: 'light' }}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  <span className="text-2xl">
                    {TYPE_ICONS[msg.type] || "•"}
                  </span>

                  <div>
                    {/* EOD Specific Layout */}
                    {msg.type === 'eod' ? (
                      <div className="w-full">
                        <div className="flex justify-between items-center">
                          <h4 className="font-bold !text-gray-800 dark:!text-gray-800">{msg.sender}</h4>
                          <span className="font-semibold text-primary-700 dark:!text-primary-700 capitalize">{msg.status}</span>
                        </div>
                        <p className="text-sm mt-1 !text-gray-800 dark:!text-gray-800"><span className="font-semibold">Task Description:</span> {msg.description}</p>
                        <p className="text-sm mt-1 !text-gray-600 dark:!text-gray-600"><span className="font-semibold">Date:</span> {formatDateOnly(msg.timestamp)}</p>
                        <div className="text-sm mt-1 !text-gray-600 dark:!text-gray-600">
                          <span className="font-semibold">Time:</span> {msg.startTime} - {msg.endTime}
                        </div>
                      </div>
                    ) : msg.type === 'announcement' ? (
                      /* Announcement Layout */
                      (<>
                        <h4 className="font-bold">Announcement Published</h4>
                        {msg.sender && (
                          <p className="text-sm font-semibold text-primary-700 dark:!text-primary-700">Published By: {msg.sender}</p>
                        )}
                        <p className="font-medium !text-gray-800 dark:!text-gray-800">{msg.title}</p>
                        <p className="text-sm opacity-75">{msg.description}</p>
                      </>)
                    ) : msg.type === 'task' ? (
                      /* Task Specific Layout */
                      (<div className="w-full">
                        <div className="flex items-center gap-2 font-bold mb-1">
                          <h3 className="!text-green-800 dark:!text-green-800">Task Submitted</h3>
                        </div>
                        {msg.sender && (
                          <div className="text-sm !text-indigo-700 dark:!text-indigo-700 font-medium mb-1">
                            Submitted By: {msg.sender}
                          </div>
                        )}
                        <div className="text-sm !text-green-900 dark:!text-green-900 mb-2">
                          {msg.description ? msg.description.replace('. Deadline:', ' – Deadline:') : ''}
                        </div>
                        <div className="text-xs !text-green-700 dark:!text-green-700 opacity-80 font-medium">
                          {(() => {
                            const d = new Date(msg.timestamp);
                            return d.toLocaleString('en-GB', {
                              day: '2-digit', month: '2-digit', year: 'numeric',
                              hour: '2-digit', minute: '2-digit', hour12: true
                            }).toUpperCase();
                          })()}
                        </div>
                      </div>)
                    ) : (
                      /* Default Layout for others */
                      (<>
                        <h4 className="font-bold !text-current dark:!text-current">{msg.title}</h4>
                        {msg.description && (
                          <p className="text-sm opacity-75">{msg.description}</p>
                        )}
                      </>)
                    )}

                    <p className="text-xs opacity-60 mt-1">
                      {msg.type !== 'task' && formatUserTimezone(msg.timestamp)}
                    </p>
                  </div>
                </div>

                <button
                  onClick={(e) => handleDelete(msg.id, e, msg.deleteId)}
                  className="text-lg hover:opacity-60 transition"
                >
                  ✕
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
