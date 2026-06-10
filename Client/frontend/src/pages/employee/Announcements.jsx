import React, { useEffect, useState } from 'react';
import { useSocket } from "../../context/SocketContext";
import { Bell, Globe, Lock } from "lucide-react";

export default function Announcements() {
  const [ann, setAnn] = useState([]);
  const [loading, setLoading] = useState(true);
  const socket = useSocket();

  useEffect(() => {
    fetchAnnouncements();

    // Socket Listener
    if (socket) {
      const handleUpdate = (data) => {
        if (data.type === "announcement_created") {
          fetchAnnouncements();
        }
      };
      socket.on("dashboard-update", handleUpdate);

      // Auto-refresh fallback
      const interval = setInterval(fetchAnnouncements, 3 * 60 * 1000);

      return () => {
        socket.off("dashboard-update", handleUpdate);
        clearInterval(interval);
      };
    }
  }, [socket]);

  const fetchAnnouncements = async () => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      const res = await fetch("/api/announcements/all", {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        // Map backend fields to frontend expected fields
        const mapped = data.map(a => {
          const dateObj = new Date(a.created_at);
          return {
            id: a.id,
            title: a.title,
            text: a.message,
            status: a.priority || "general",
            published_by: a.created_by_name || "Admin",
            audience_type: a.audience_type || 'all',
            date: dateObj.toLocaleDateString('en-GB') + ", " + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          };
        });
        setAnn(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch announcements", err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusStyles = (st) => {
    switch (st) {
      case "critical":
        return { bg: "bg-red-50", border: "border-red-200", badge: "bg-red-100 text-red-800", icon: "text-red-500" };
      case "info":
        return { bg: "bg-blue-50", border: "border-blue-200", badge: "bg-blue-100 text-blue-800", icon: "text-blue-500" };
      case "general":
      default:
        return { bg: "bg-green-50", border: "border-green-200", badge: "bg-green-100 text-green-800", icon: "text-green-500" };
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <h2 className="text-2xl font-semibold text-primary-800 mb-6">Company Announcements</h2>
      <div className="space-y-4">
        {loading ? <p>Loading announcements...</p> : ann.length > 0 ? ann.map(a => {
          const styles = getStatusStyles(a.status);
          const isPublic = a.audience_type === 'all';
          return (
            <div key={a.id} className={`p-5 rounded-lg border ${styles.bg} ${styles.border} shadow-sm transition hover:shadow-md`}>
              {/* Header: Icon + Title + Meta */}
              <div className="flex items-start gap-3 mb-3">
                <Bell className={`w-6 h-6 mt-1 flex-shrink-0 ${styles.icon}`} />

                <div className="flex-1">
                  <h3 className="text-lg font-bold text-gray-800 leading-tight">
                    {a.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm text-gray-600">
                    <span className="font-medium">
                      Published By: <span className="text-gray-900">{a.published_by}</span>
                    </span>

                    {/* AUDIENCE BADGE */}
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wide flex items-center gap-1 ${isPublic ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                      {isPublic ? <Globe size={12} /> : <Lock size={12} />}
                      {isPublic ? "Public" : "Private (You)"}
                    </span>

                    <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wide ${styles.badge}`}>
                      {a.status}
                    </span>
                    <span className="text-gray-500">
                      Date & Time: {a.date}
                    </span>
                  </div>
                </div>
              </div>

              {/* Message Content */}
              <div className="mt-2 pl-9 text-gray-700 leading-relaxed whitespace-pre-wrap">
                {a.text}
              </div>
            </div>
          )
        }) : <p className="text-gray-500">No announcements found.</p>}
      </div>
    </div>
  )
}
