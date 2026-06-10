import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";
import { useSocket } from "../../context/SocketContext";
import { useAuth } from "../../context/AuthContext";
import UserAvatar from "../../components/common/meet/UserAvatar";
import { addMessage } from "../../utils/messageStore";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

export default function AdminDashboard() {
  const nav = useNavigate();
  const socket = useSocket();
  const { authReady } = useAuth();

  // Dashboard Data State
  const [stats, setStats] = useState({
    attendance: { present: [], absentees: [], total: 0 },
    tasks: { total: 0, today: 0, pending: 0, completed: 0 },
    projects: { total: 0, in_progress: 0, completed: 0 },
    recentAnnouncements: [],
    upcomingMeetings: [],
    recentEod: [],
    recentMessages: []
  });

  const [loading, setLoading] = useState(true);

  // Independent dropdown states
  const [showPresent, setShowPresent] = useState(false);
  const [showAbsentees, setShowAbsentees] = useState(false);
  // const [openCard, setOpenCard] = useState(null);

  useEffect(() => {
    // Wait until auth restore is complete before making any API calls.
    // This prevents empty dashboard after page reload / tab close / browser reopen.
    if (!authReady) return;

    const fetchStats = async () => {
      try {
        const res = await api.get("/admin/dashboard-stats");
        setStats(res.data);
      } catch (err) {
        console.error("Failed to fetch dashboard stats", err);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();

    // Real-time updates via Socket.IO
    if (socket) {
      const handleProjectUpdate = () => fetchStats();

      const handleMeetingCreated = (mtg) => {
        // Update upcoming meetings immediately
        setStats(prev => ({
          ...prev,
          upcomingMeetings: [{
            id: mtg.id,
            title: mtg.title,
            created_by: mtg.created_by,
            date: mtg.start_time, // Ensure date format matches
            time: formatTimeOnly(mtg.start_time)
          }, ...prev.upcomingMeetings].slice(0, 5)
        }));
      };

      const handleNewMessage = (newMsg) => {
        addMessage({
          title: newMsg.title,
          description: newMsg.message,
          type: newMsg.type || 'project',
          timestamp: newMsg.created_at || new Date(),
          projectId: newMsg.projectId,
          chat_id: newMsg.chat_id,
          chat_type: newMsg.chat_type,
          redirect_url: newMsg.redirect_url
        });

        if (newMsg.type === 'meeting') return;

        setStats(prev => ({
          ...prev,
          recentMessages: [{
            sender_name: newMsg.created_by_name || "System",
            created_at: newMsg.created_at || new Date(),
            ...newMsg
          }, ...prev.recentMessages].slice(0, 5)
        }));
      };

      const handleNewAnnouncement = (ann) => {
        setStats(prev => ({
          ...prev,
          recentAnnouncements: [ann, ...prev.recentAnnouncements].slice(0, 5)
        }));
      };

      socket.on("dashboard-update", handleProjectUpdate);
      socket.on("project:update", handleProjectUpdate);
      socket.on("meeting:created", handleMeetingCreated);
      socket.on("message:new", handleNewMessage);
      socket.on("receive-notification", handleNewMessage); // Backward compat
      socket.on("announcement:new", handleNewAnnouncement);

      return () => {
        socket.off("dashboard-update", handleProjectUpdate);
        socket.off("project:update", handleProjectUpdate);
        socket.off("meeting:created", handleMeetingCreated);
        socket.off("message:new", handleNewMessage);
        socket.off("receive-notification", handleNewMessage);
        socket.off("announcement:new", handleNewAnnouncement);
      };
    }
  }, [socket, authReady]);

  if (loading) return <div className="p-6">Loading dashboard...</div>;

  const { attendance, tasks, projects, recentAnnouncements, upcomingMeetings, recentEod, recentMessages } = stats;

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------------- */}
      {/* PRESENT + ABSENTEES ROW */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* CURRENTLY WORKING */}
        <div className="bg-white rounded-xl shadow-md hover:shadow-xl transition min-h-[170px]">

          {/* Header */}
          <div
            className="border-t-4 border-green-500 rounded-t-xl p-6 cursor-pointer"
            onClick={() => {
              setShowPresent(prev => !prev);
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="mr-3 text-4xl">👥</div>
                <div>
                  <p className="text-gray-700 font-semibold text-lg">Currently Working</p>
                  <p className="text-4xl font-bold text-primary-900">{attendance.present.length}</p>
                </div>
              </div>

              <span
                className={`text-xl transition-transform ${showPresent ? "rotate-180" : ""
                  }`}
              >
                ▼
              </span>
            </div>
          </div>

          {/* Dropdown */}
          {showPresent && (
            <div className="p-6 pt-0">
              <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
                {attendance.present.length > 0 ? (
                  attendance.present.map((p, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between bg-gray-50 p-3 rounded mb-2 shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <UserAvatar user={{ name: p.name, photo: p.photo }} size="sm" />
                        <span className="font-medium">{p.name}</span>
                      </div>
                      <span className="text-green-600 text-sm whitespace-nowrap">{p.status}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-sm">No one checked in yet.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ABSENTEES */}
        <div className="bg-white rounded-xl shadow-md hover:shadow-xl transition min-h-[170px]">

          {/* Header */}
          <div
            className="border-t-4 border-red-500 rounded-t-xl p-6 cursor-pointer"
            onClick={() => {
              setShowAbsentees(prev => !prev);
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="mr-3 text-4xl text-red-500">❌</div>
                <div>
                  <p className="text-gray-700 font-semibold text-lg">Absentees Today</p>
                  <p className="text-4xl font-bold text-primary-900">{attendance.absentees.length}</p>
                </div>
              </div>

              <span
                className={`text-xl transition-transform ${showAbsentees ? "rotate-180" : ""
                  }`}
              >
                ▼
              </span>
            </div>
          </div>

          {/* Dropdown */}
          {showAbsentees && (
            <div className="p-6 pt-0">
              <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
                {attendance.absentees.length > 0 ? (
                  attendance.absentees.map((a, i) => (
                    <div
                      key={i}
                      className={`flex items-center justify-between py-3 ${i < attendance.absentees.length - 1 ? "border-b border-gray-200" : ""
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <UserAvatar user={{ name: a.name, photo: a.photo }} size="sm" />
                        <span className="font-medium">{a.name}</span>
                      </div>
                      <span className="text-gray-600 text-sm">{a.reason}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-sm">No absentees today!</p>
                )}
              </div>
            </div>
          )}
        </div>

      </div>
      {/* ------------------------------------------------------------- */}
      {/* SECOND ROW — TASK + PROJECT */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* TASK SUMMARY */}
        <div
          onClick={() => nav("/admin/tasks")}
          className="cursor-pointer bg-white rounded-2xl shadow-lg border-t-4 border-purple-600 p-6 hover:shadow-xl transition"
        >
          <h2 className="text-xl font-bold mb-4">Task Details</h2>

          <div className="grid grid-cols-2 gap-4 text-center">
            <div className="p-4 bg-purple-50 rounded-xl">
              Total <br /><span className="text-2xl font-bold">{tasks.total}</span>
            </div>
            <div className="p-4 bg-blue-50 rounded-xl">
              Today <br /><span className="text-2xl font-bold">{tasks.today}</span>
            </div>
            <div className="p-4 bg-yellow-50 rounded-xl">
              Pending <br /><span className="text-2xl font-bold">{tasks.pending}</span>
            </div>
            <div className="p-4 bg-green-50 rounded-xl">
              Completed <br /><span className="text-2xl font-bold">{tasks.completed}</span>
            </div>
          </div>
        </div>

        {/* PROJECT SUMMARY */}
        <div
          onClick={() => nav("/admin/projects")}
          className="cursor-pointer bg-white rounded-2xl shadow-lg border-t-4 border-orange-500 p-6 hover:shadow-xl transition"
        >
          <h2 className="text-xl font-bold mb-4">Project Summary</h2>

          <div className="space-y-3">
            <div className="p-3 bg-gray-50 rounded flex justify-between">
              <span>Total Projects</span>
              <span className="font-bold text-orange-700">{projects.total}</span>
            </div>

            <div className="p-3 bg-gray-50 rounded flex justify-between">
              <span>In Progress</span>
              <span className="font-bold text-blue-700">{projects.in_progress}</span>
            </div>

            <div className="p-3 bg-gray-50 rounded flex justify-between">
              <span>Completed</span>
              <span className="font-bold text-green-700">{projects.completed}</span>
            </div>
          </div>
        </div>

      </div>
      {/* ------------------------------------------------------------- */}
      {/* THIRD ROW — MESSAGES | ANNOUNCEMENTS | MEETINGS | EOD */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

        {/* Recent Messages */}
        <div
          className="bg-white p-6 rounded-xl shadow-md border-t-4 border-blue-500 hover:shadow-xl transition relative"
        >
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-xl font-semibold cursor-pointer" onClick={() => nav("/admin/messages")}>Recent Messages</h3>
            <button onClick={() => nav("/admin/messages")} className="text-xs text-blue-600 hover:underline">View All</button>
          </div>

          <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
            {recentMessages.length > 0 ? recentMessages.map((m, i) => {
              let link = "/admin/messages";
              let label = "Msg";
              let bgColor = "bg-gray-50";

              // Determine styling and link based on type
              // Determine styling and link based on type
              if (m.redirect_url) {
                link = m.redirect_url;
              } else if (m.type === 'project') {
                link = m.projectId ? `/admin/projects/${m.projectId}` : "/admin/projects";
                bgColor = "bg-orange-50 border-l-4 border-orange-400";
              } else if (m.type === 'message' || m.chat_type) {
                link = "/admin/chat";
                bgColor = "bg-blue-50 border-l-4 border-blue-400";
              } else if (m.type === 'task') {
                link = "/admin/tasks";
                bgColor = "bg-yellow-50 border-l-4 border-yellow-400";
              }

              return (
                <div
                  key={i}
                  className={`p-3 rounded cursor-pointer hover:opacity-90 transition ${bgColor}`}
                  onClick={() => nav(link)}
                >
                  <div className="text-sm font-medium text-gray-800 line-clamp-3 leading-snug">
                    {m.message} — <span className="text-gray-500 font-normal">By {m.sender_name || m.created_by_name || "System"} • {formatTimeOnly(m.created_at || new Date())}</span>
                  </div>
                </div>
              );
            }) : (
              <div onClick={() => nav("/admin/messages")} className="text-gray-400 text-sm italic cursor-pointer p-4 text-center">
                No recent messages
              </div>
            )}
          </div>
        </div>

        {/* Recent Announcements */}
        <div
          onClick={() => nav("/admin/announcements")}
          className="cursor-pointer bg-white p-6 rounded-xl shadow-md border-t-4 border-indigo-500 hover:shadow-xl transition"
        >
          <h3 className="text-xl font-semibold">Recent Announcements</h3>
          <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
            {recentAnnouncements.length > 0 ? recentAnnouncements.map((a, i) => (
              <div key={i} className="p-3 bg-gray-50 rounded flex justify-between">
                <span>{a.title}</span>
                <span className="text-xs text-gray-500">{formatDateOnly(a.date)}</span>
              </div>
            )) : <p className="text-gray-400 text-sm">No announcements</p>}
          </div>
        </div>

        {/* Upcoming Meetings */}
        <div
          onClick={() => nav("/admin/video")}
          className="cursor-pointer bg-white p-6 rounded-xl shadow-md border-t-4 border-green-500 hover:shadow-xl transition"
        >
          <h3 className="text-xl font-semibold">Upcoming Meetings</h3>
          <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
            {upcomingMeetings.length > 0 ? upcomingMeetings.map((m, i) => (
              <div key={i} className="p-3 bg-gray-50 rounded flex flex-col">
                <span className="font-semibold text-gray-800">{m.title}</span>
                <span className="text-xs text-gray-500">
                  Scheduled by {m.created_by || "Admin"} — Starts at {m.time}
                </span>
              </div>
            )) : <p className="text-gray-400 text-sm">No upcoming meetings</p>}
          </div>
        </div>

        {/* Recent EOD Messages */}
        <div
          onClick={() => nav("/admin/eod")}
          className="cursor-pointer bg-white p-6 rounded-xl shadow-md border-t-4 border-purple-500 hover:shadow-xl transition"
        >
          <h3 className="text-xl font-semibold">Recent EOD Messages</h3>
          <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
            {recentEod.length > 0 ? recentEod.map((e, i) => (
              <div key={i} className="p-3 bg-gray-50 rounded flex justify-between">
                <span>{e.name} submitted EOD</span>
                <span className="text-xs text-gray-500">{formatTimeOnly(e.time)}</span>
              </div>
            )) : <p className="text-gray-400 text-sm">No EODs today</p>}
          </div>
        </div>

      </div>
    </div>
  );
}
