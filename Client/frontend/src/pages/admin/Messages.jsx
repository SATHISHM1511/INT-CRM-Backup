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

export default function AdminMessages() {
  const nav = useNavigate();
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchMessages = async () => {
    if (!user) return;
    try {
      setLoading(true);

      // 1. Fetch Notifications
      const notifResPromise = fetch(`/api/notifications?email=${user.email}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });

      // 2. Fetch EOD Reports (Directly for full details)
      const eodResPromise = fetch(`/api/eod`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });

      // Attendance fetching removed to hide employee clock logs from Admin Messages view

      const [notifRes, eodRes] = await Promise.all([notifResPromise, eodResPromise]);

      let combined = [];

      // Process Notifications
      if (notifRes.ok) {
        const data = await notifRes.json();
        console.log("🔔 Notifications Data:", data); // Debug log
        // Filter out 'eod' type from notifications to avoid duplicates (we prefer the direct EOD fetch)
        const mappedNotifs = data.notifications
          .filter(n => (n.type ? n.type.toLowerCase() : 'message') !== 'eod')
          .map(n => ({
            id: `notif-${n.notification_id}`, // used for UI key & state filter
            deleteId: n.notification_id, // actual notifications.id to send to DELETE API
            targetId: n.target_id, // notification_targets.id (if targeted message) – sent as ?targetId=
            title: n.title,
            description: n.description || n.message,
            type: n.type ? n.type.toLowerCase() : 'message',
            timestamp: n.timestamp || n.created_at,
            projectId: n.project_id,
            sender: n.sender || n.created_by_name, // Fallback mapping
            redirectUrl: n.redirect_url,
            isRead: n.is_read,
            audienceType: n.audience_type,
            targetCount: n.target_count,
            senderEmail: n.sender_email,
            targetEmail: n.target_email
          }))
          .filter(msg => {
            // 1. Remove Empty / Invalid Messages
            if (!msg.title && !msg.description) return false;

            const userName = user?.name?.toLowerCase();
            const userEmail = user?.email?.toLowerCase();
            if (!userEmail) return true; // Safety fallback

            // 2. Admin Attendance: Show ONLY logged-in Admin's own attendance
            if (['attendance', 'login', 'logout'].includes(msg.type)) {
              const sender = msg.sender?.toLowerCase() || '';
              // Check if the message belongs to the current user (by name also fine but email better if available)
              return sender === userName || (msg.senderEmail && msg.senderEmail.toLowerCase() === userEmail);
            }

            // 3. Admin Meeting: Show ONLY relevant meetings (Created by me, or Assigned to me)
            if (msg.type === 'meeting') {
              // Created by me
              if (msg.senderEmail && msg.senderEmail.toLowerCase() === userEmail) return true;
              // Assigned to me (Target matches)
              if (msg.targetEmail && msg.targetEmail.toLowerCase() === userEmail) return true;
              // Fallback: If description involves me? (less reliable, but kept for safety if no target email)
              const desc = msg.description?.toLowerCase() || '';
              const title = msg.title?.toLowerCase() || '';
              return desc.includes(userName) || title.includes(userName) || (msg.sender && msg.sender.toLowerCase() === userName);
            }

            return true;
          });
        combined = [...combined, ...mappedNotifs];
      }

      // Process EOD Reports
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

      // Sort Descending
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
    // Optional: Poll or listen to socket here if needed
    // For now, we fetch once on mount.
  }, [user]);

  const filteredMessages =
    filter === "all" ? messages : messages.filter((m) => m.type === filter);

  // Navigation for admin
  const handleNavigate = (msg) => {
    // 1. Prefer explicit redirectUrl ONLY if it is an Admin route
    if (msg.redirectUrl && msg.redirectUrl.startsWith('/admin')) {
      nav(msg.redirectUrl);
      return;
    }

    // 2. Strict Role-Based Routing (Prevent /employee redirects)
    switch (msg.type) {
      case 'announcement':
        nav('/admin/announcements');
        break;

      case 'project':
        // Route /admin/projects/:id does not exist in App.jsx, defaulting to list view
        nav('/admin/projects');
        break;

      case 'task':
        nav('/admin/tasks');
        break;

      case 'message':
      case 'chat':
        nav('/admin/chat');
        break;

      case 'meeting':
        // User reports "already correct" usually implies /admin/meetings or /admin/video
        // We defer to existing fallback map logic which was /admin/video
        nav('/admin/video');
        break;

      case 'eod':
        nav('/admin/eod');
        break;

      case 'leave':
        nav('/admin/leave');
        break;

      case 'employee':
        nav('/admin/employees');
        break;

      default:
        console.warn(`No route defined for message type: ${msg.type}`);
        // Optional: Stay on page or go to dashboard
        break;
    }
  };

  const handleDelete = async (id, e, deleteId, targetId) => {
    e.stopPropagation();

    // Snapshot current messages for rollback if API fails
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
        rawId = deleteId || String(id).replace('notif-', '');
      }

      // Pass targetId as query param so backend can do exact nt row deletion
      let url = `/api/notifications/${type}/${rawId}`;
      if (targetId) url += `?targetId=${targetId}`;

      const res = await fetch(url, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user.token}` }
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.error('[Admin Messages] Delete failed:', err.error || res.status);
        // Restore the item in UI since DB delete failed
        if (snapshot) {
          setMessages(prev => {
            // Re-insert in original sorted position
            const updated = [...prev, snapshot];
            return updated.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
          });
        }
      }
    } catch (err) {
      console.error('[Admin Messages] Delete request error:', err);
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
        <h2 className="text-3xl font-bold text-gray-800">Admin Messages</h2>
        <button onClick={fetchMessages} className="text-sm text-indigo-600 hover:underline">Refresh</button>
      </div>
      {/* Filters */}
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

        {[
          "project",
          "message",
          "attendance",
          "task",
          "meeting",
          "announcement",
          "eod",
        ].map((t) => (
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
        ))}
      </div>
      {/* Message List */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-6 text-center text-gray-500">Loading messages...</div>
        ) : filteredMessages.length === 0 ? (
          <div className="p-6 text-center text-gray-500 bg-gray-50 rounded-lg">
            No messages available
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
                        <div className="flex justify-between items-start">
                          <h4 className="font-bold !text-current dark:!text-current">Announcement Published</h4>
                          {msg.audienceType === 'all' && (
                            <span className="!bg-green-100 !text-green-800 dark:!bg-green-100 dark:!text-green-800 text-xs px-2 py-1 rounded-full border border-green-200">
                              🌍 Public
                            </span>
                          )}
                          {msg.audienceType === 'private' && (
                            <span className="!bg-yellow-100 !text-yellow-800 dark:!bg-yellow-100 dark:!text-yellow-800 text-xs px-2 py-1 rounded-full border border-yellow-200">
                              🔒 Private • {msg.targetCount} Users
                            </span>
                          )}
                        </div>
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
                        {/* Custom Date Format: DD/MM/YYYY, HH:MM AM/PM */}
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
                  onClick={(e) => handleDelete(msg.id, e, msg.deleteId, msg.targetId)}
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
