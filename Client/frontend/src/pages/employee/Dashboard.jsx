import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import UserAvatar from "../../components/common/meet/UserAvatar";
import { addMessage } from "../../utils/messageStore";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

export default function Dashboard() {
  const nav = useNavigate();
  const socket = useSocket();
  const { user, authReady } = useAuth();

  // Dashboard Data State
  const [stats, setStats] = useState({
    attendanceToday: { status: "Absent", punchIn: "-" },
    attendanceHistory: [],
    absenteesList: [],
    projectSummary: { total: 0, inProgress: 0, completed: 0 },
    recentTasks: [],
    recentAnnouncements: [],
    upcomingMeetings: [],
    recentMessages: []
  });

  const [loading, setLoading] = useState(true);

  // Dropdown States
  const [showAttendance, setShowAttendance] = useState(false);
  const [showAbsentees, setShowAbsentees] = useState(false);

  const getStatusClass = (status) => {
    if (status === "Present") return "text-green-700";
    if (status === "Late") return "text-yellow-600";
    if (status === "Absent") return "text-red-600";
    return "text-gray-700";
  };

  const getBadgeClass = (status) => {
    if (status === "Present") return "bg-green-100 text-green-700";
    if (status === "Late") return "bg-yellow-100 text-yellow-700";
    if (status === "Absent") return "bg-red-100 text-red-700";
    return "bg-gray-100 text-gray-700";
  };

  const getTaskStatusClass = (status) => {
    if (status === "Completed") return "bg-green-100 text-green-700";
    if (status === "In Progress") return "bg-blue-100 text-blue-700";
    return "bg-yellow-100 text-yellow-700"; // Pending
  };

  useEffect(() => {
    // Wait until auth restore is complete before making any API calls.
    // This prevents empty dashboard after page reload / tab close / browser reopen.
    if (!authReady) return;

    const fetchStats = async () => {
      try {
        if (!user) {
          setLoading(false);
          return;
        }

        const employeeId = user.employee_id || user.id;

        if (!employeeId) {
          console.error("No employee ID found in user object");
          setLoading(false);
          return;
        }

        const res = await api.get(`/employees/dashboard-stats?employeeId=${employeeId}`);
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
        // Filter: Only add if I am in the participants list
        const myEmail = user?.email;
        const isParticipant = mtg.participants && mtg.participants.some(p => p.email === myEmail);

        if (!isParticipant) return;

        setStats(prev => ({
          ...prev,
          upcomingMeetings: [{
            title: mtg.title,
            date: mtg.start_time,
            time: formatTimeOnly(mtg.start_time),
            created_by: mtg.created_by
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
          redirect_url: newMsg.redirect_url // persisted or from socket
        });

        // Filter out meeting messages from Widget
        if (newMsg.type === 'meeting') return;

        setStats(prev => ({
          ...prev,
          recentMessages: [{
            ...newMsg,
            created_at: newMsg.created_at || new Date()
          }, ...prev.recentMessages].slice(0, 5)
        }));
      };

      const handleAnnouncement = (ann) => {
        setStats(prev => ({
          ...prev,
          recentAnnouncements: [ann, ...prev.recentAnnouncements].slice(0, 5)
        }));
      };

      const handleTaskAssigned = (newTask) => {
        setStats(prev => ({
          ...prev,
          recentTasks: [newTask, ...prev.recentTasks].slice(0, 5)
        }));
      };

      socket.on("dashboard-update", handleProjectUpdate);
      socket.on("project:update", handleProjectUpdate);
      socket.on("meeting:created", handleMeetingCreated);
      socket.on("message:new", handleNewMessage);
      socket.on("receive-notification", handleNewMessage);
      socket.on("announcement:new", handleAnnouncement);
      socket.on("task:assigned", handleTaskAssigned);

      // Fallback: Auto-refresh every 5 minutes
      const intervalId = setInterval(fetchStats, 5 * 60 * 1000);

      return () => {
        socket.off("dashboard-update", handleProjectUpdate);
        socket.off("project:update", handleProjectUpdate);
        socket.off("meeting:created", handleMeetingCreated);
        socket.off("message:new", handleNewMessage);
        socket.off("receive-notification", handleNewMessage);
        socket.off("announcement:new", handleAnnouncement);
        socket.off("task:assigned", handleTaskAssigned);
        clearInterval(intervalId);
      };
    }
  }, [socket, user, authReady]);

  if (loading) return <div className="p-6">Loading dashboard...</div>;

  const { attendanceToday, attendanceHistory, absenteesList, projectSummary, recentTasks, recentAnnouncements, upcomingMeetings, recentMessages } = stats;

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------------- */}
      {/* ROW 1: Attendance + Absentees */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* ATTENDANCE DROPDOWN */}
        <div className="bg-white rounded-xl shadow-md hover:shadow-lg transition min-h-[170px]">
          <div
            className="border-t-4 border-emerald-500 rounded-t-xl p-6 cursor-pointer"
            onClick={() => {
              setShowAttendance(prev => !prev);
            }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-700 font-semibold text-xl">
                  Attendance Today
                </p>

                <div className="flex items-center gap-3 mt-2">
                  <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getBadgeClass(attendanceToday.status)}`}>
                    {attendanceToday.status}
                  </span>
                  <span className="text-sm text-gray-500">
                    Punch In: {attendanceToday.punchIn}
                  </span>
                </div>
              </div>

              {/* Correct arrow */}
              <span className="text-xl">
                {showAttendance ? "▲" : "▼"}
              </span>
            </div>
          </div>

          {showAttendance && (
            <div className="p-6 pt-0">
              <div className="bg-gray-50 rounded-xl p-3 space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                {attendanceHistory.length > 0 ? attendanceHistory.map((a, i) => (
                  <div
                    key={i}
                    className="flex justify-between items-center bg-white p-3 rounded shadow-sm"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium text-gray-900">{a.label}</span>
                      {a.duration && (
                        <span className="text-[10px] text-gray-400 font-medium mt-1">
                          Duration: {a.duration}
                        </span>
                      )}
                    </div>

                    <div className="text-right">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold mb-1 ${getBadgeClass(a.status)}`}>
                        {a.displayStatus || a.status}
                      </span>

                      <div className="flex flex-col items-end text-xs space-y-1">
                        {/* Clock In */}
                        <div className="flex items-center gap-1 text-gray-700">
                          <span className="text-green-600 font-bold">↑</span>
                          <span>{a.inTime}</span>
                        </div>

                        {/* Clock Out */}
                        <div className="flex items-center gap-1 text-gray-700">
                          <span className="text-red-600 font-bold">↓</span>
                          <span>{a.outTime}</span>
                          {a.reason && (
                            <span className="text-orange-600 font-medium ml-1">
                              ({a.reason})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )) : <p className="text-gray-500 text-sm">No history available</p>}
              </div>

              <button
                onClick={() => nav("/employee/attendance")}
                className="text-sm text-green-700 font-semibold mt-4 hover:underline"
              >
                View full attendance →
              </button>
            </div>
          )}
        </div>

        {/* ABSENTEES DROPDOWN */}
        <div className="bg-white rounded-xl shadow-md hover:shadow-lg transition min-h-[170px]">
          <div
            className="border-t-4 border-red-500 rounded-t-xl p-6 cursor-pointer"
            onClick={() => {
              setShowAbsentees(prev => !prev);
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="text-4xl text-red-500 mr-3">❌</div>
                <div>
                  <p className="text-gray-700 font-semibold text-xl">
                    Absentees Today
                  </p>
                  <p className="text-4xl font-bold text-primary-900">
                    {absenteesList.length}
                  </p>
                </div>
              </div>

              {/* FIXED ARROW */}
              <span className="text-xl">
                {showAbsentees ? "▲" : "▼"}
              </span>
            </div>
          </div>

          {showAbsentees && (
            <div className="p-6 pt-0">
              <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
                {absenteesList.length > 0 ? absenteesList.map((a, i) => (
                  <div
                    key={i}
                    className={`flex items-center justify-between py-3 ${i < absenteesList.length - 1 ? "border-b border-gray-200" : ""
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <UserAvatar user={{ name: a.name, photo: a.photo }} size="sm" />
                      <span className="font-medium">{a.name}</span>
                    </div>
                    <span className="text-sm text-gray-600">{a.reason}</span>
                  </div>
                )) : <p className="text-gray-500 text-sm">No absentees today!</p>}
              </div>
            </div>
          )}
        </div>

      </div>
      {/* ------------------------------------------------------------- */}
      {/* ROW 2: PROJECT SUMMARY */}
      {/* ------------------------------------------------------------- */}
      <div
        onClick={() => nav("/employee/projects")}
        className="cursor-pointer bg-white rounded-2xl shadow-lg border-t-4 border-orange-500 p-6 hover:shadow-xl transition"
      >
        <h2 className="text-xl font-bold mb-4">Project Summary</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="p-4 bg-orange-50 rounded-xl flex justify-between">
            <span>Total Projects</span>
            <span className="font-bold text-orange-700 text-xl">{projectSummary.total}</span>
          </div>

          <div className="p-4 bg-blue-50 rounded-xl flex justify-between">
            <span>In Progress</span>
            <span className="font-bold text-blue-700 text-xl">{projectSummary.inProgress}</span>
          </div>

          <div className="p-4 bg-green-50 rounded-xl flex justify-between">
            <span>Completed</span>
            <span className="font-bold text-green-700 text-xl">{projectSummary.completed}</span>
          </div>
        </div>
      </div>
      {/* ------------------------------------------------------------- */}
      {/* ROW 3: ANNOUNCEMENTS + TASKS + MEETINGS (Grid 2x2) */}
      {/* ------------------------------------------------------------- */}
      {/* ------------------------------------------------------------- */}
      {/* ROW 3: MESSAGES + ANNOUNCEMENTS + MEETINGS + TASKS (Grid 4 cols) */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

        {/* 1. RECENT MESSAGES */}
        <div
          className="bg-white p-6 rounded-xl shadow-md border-t-4 border-blue-500 hover:shadow-xl transition relative"
        >
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-xl font-semibold cursor-pointer" onClick={() => nav("/employee/messages")}>Recent Messages</h3>
            <button onClick={() => nav("/employee/messages")} className="text-xs text-blue-600 hover:underline">View All</button>
          </div>

          <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
            {recentMessages && recentMessages.length > 0 ? recentMessages.map((m, i) => {
              let link = "/employee/messages";
              let label = "Msg";
              let bgColor = "bg-gray-50";

              // Determine styling and link based on type
              // Determine styling and link based on type
              if (m.redirect_url) {
                link = m.redirect_url;
              } else if (m.type === 'project') {
                link = m.projectId ? `/employee/projects/${m.projectId}` : "/employee/projects";
                bgColor = "bg-orange-50 border-l-4 border-orange-400";
              } else if (m.type === 'message' || m.chat_type) {
                link = "/employee/chat";
                bgColor = "bg-blue-50 border-l-4 border-blue-400";
              } else if (m.type === 'task') {
                link = "/employee/tasks";
                bgColor = "bg-yellow-50 border-l-4 border-yellow-400";
              }

              return (
                <div
                  key={i}
                  className={`p-3 rounded cursor-pointer hover:opacity-90 transition ${bgColor}`}
                  onClick={() => nav(link)}
                >
                  <div className="text-sm font-medium text-gray-800 line-clamp-3 leading-snug">
                    {m.message} — <span className="text-gray-500 font-normal">By {m.created_by_name || m.sender_name || "System"} • {formatTimeOnly(m.created_at || new Date())}</span>
                  </div>
                </div>
              );
            }) : (
              <div onClick={() => nav("/employee/messages")} className="text-gray-400 text-sm italic cursor-pointer p-4 text-center">
                No recent messages
              </div>
            )}
          </div>
        </div>

        {/* 2. RECENT ANNOUNCEMENTS */}
        <div
          onClick={() => nav("/employee/announcements")}
          className="cursor-pointer bg-white p-6 rounded-xl shadow-md border-t-4 border-indigo-500 hover:shadow-xl transition"
        >
          <h3 className="text-xl font-semibold">Recent Announcements</h3>

          <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
            {recentAnnouncements && recentAnnouncements.length > 0 ? recentAnnouncements.map((a, i) => (
              <div key={i} className="p-3 bg-gray-50 rounded flex justify-between">
                <span className="font-medium">{a.title}</span>
                <span className="text-xs text-gray-500">{formatDateOnly(a.date || a.created_at)}</span>
              </div>
            )) : <p className="text-gray-400 text-sm">No announcements</p>}
          </div>
        </div>

        {/* 3. UPCOMING MEETINGS */}
        <div
          onClick={() => nav("/employee/video")}
          className="cursor-pointer bg-white p-6 rounded-xl shadow-md border-t-4 border-green-500 hover:shadow-xl transition"
        >
          <h3 className="text-xl font-semibold">Upcoming Meetings</h3>

          <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
            {upcomingMeetings.length > 0 ? upcomingMeetings.map((m, i) => (
              <div key={i} className="p-3 bg-gray-50 rounded flex flex-col">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-gray-800">{m.title}</span>
                  <button className="py-1 px-3 bg-green-600 text-white rounded-full text-xs">Join</button>
                </div>
                <span className="text-xs text-gray-500 mt-1">
                  Scheduled by {m.created_by || "Admin"} — Starts at {m.time}
                </span>
              </div>
            )) : <p className="text-gray-400 text-sm">No upcoming meetings</p>}
          </div>
        </div>

        {/* 4. RECENT TASKS */}
        <div
          onClick={() => nav("/employee/tasks")}
          className="cursor-pointer bg-white p-6 rounded-xl shadow-md border-t-4 border-yellow-500 hover:shadow-xl transition"
        >
          <h3 className="text-xl font-semibold">Recent Tasks</h3>

          <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
            {recentTasks.length > 0 ? recentTasks.map((t, i) => (
              <div key={i} className="p-3 bg-gray-50 rounded flex justify-between items-center">
                <div>
                  <span className="font-medium block">{t.title}</span>
                  <span className="text-xs text-gray-500">{formatDateOnly(t.date)}</span>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full font-bold ${getTaskStatusClass(t.status)}`}>
                  {t.status || 'Pending'}
                </span>
              </div>
            )) : <p className="text-gray-400 text-sm">No recent tasks</p>}
          </div>
        </div>

      </div>
    </div>
  );
}

