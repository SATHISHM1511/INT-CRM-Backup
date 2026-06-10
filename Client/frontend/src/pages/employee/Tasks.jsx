
import React, { useState, useEffect, useRef } from "react";
import { taskApi } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import { useNotification } from "../../context/NotificationContext";
import { useSocket } from "../../context/SocketContext";
import { useAccessibility } from "../../context/AccessibilityContext";
import UserAvatar from "../../components/common/meet/UserAvatar";
import { AlertCircle, Calendar, MessageSquare, User, CheckCircle, X, FileText, Plus, Search, Trash2 } from "lucide-react";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

// --- Sub-Component: TaskTable with Search ---
const TaskTable = ({ tasks, type, onView, currentUserEmail }) => {
  const { darkMode } = useAccessibility();
  const [searchTerm, setSearchTerm] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("");

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "All" || (task.status || "Pending") === statusFilter;
    
    let matchesDate = true;
    if (dateFilter) {
      const targetDate = type === 'priority' ? task.deadline : task.created_at;
      if (targetDate) {
        // Format targetDate to YYYY-MM-DD for comparison with HTML5 date input
        const formattedTargetDate = new Date(targetDate).toISOString().split('T')[0];
        matchesDate = formattedTargetDate === dateFilter;
      } else {
        matchesDate = false;
      }
    }

    return matchesSearch && matchesStatus && matchesDate;
  });

  // SORTING: Latest Conversation Message First
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    const getLastTime = (t) => {
      const times = [new Date(t.created_at || 0).getTime()];
      if (t.updated_at) times.push(new Date(t.updated_at).getTime());
      if (t.comments && t.comments.length > 0) {
        const lastComment = t.comments[t.comments.length - 1];
        times.push(new Date(lastComment.timestamp || 0).getTime());
      }
      return Math.max(...times);
    };
    return getLastTime(b) - getLastTime(a);
  });

  const paginatedTasks = sortedTasks; // No pagination, show all filtered

  // --- GROUP BY DATE ---
  const groupedTasks = paginatedTasks.reduce((groups, task) => {
    const getLastTime = (t) => {
      const times = [new Date(t.created_at || 0).getTime()];
      if (t.updated_at) times.push(new Date(t.updated_at).getTime());
      if (t.comments && t.comments.length > 0) {
        const lastComment = t.comments[t.comments.length - 1];
        times.push(new Date(lastComment.timestamp || 0).getTime());
      }
      return Math.max(...times);
    };
    const dateValue = getLastTime(task);
    const dateKey = formatDateOnly(dateValue);
    if (!groups[dateKey]) groups[dateKey] = [];
    groups[dateKey].push(task);
    return groups;
  }, {});

  const sortedDateKeys = Object.keys(groupedTasks).sort((a, b) => {
    const parseDate = (d) => {
      const parts = d.split('/');
      return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`).getTime();
    };
    return parseDate(b) - parseDate(a);
  });


  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col h-[650px] relative z-0">
      {/* HEADER */}
      <div className={`p-3 sm:p-4 border-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 ${type === 'priority' ? 'bg-red-50/50' : 'bg-blue-50/50'}`}>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <h3 className={`font-bold text-base sm:text-lg flex items-center gap-2 ${type === 'priority' ? 'text-red-700' : 'text-blue-700'}`}>
            {type === 'priority' ? <AlertCircle size={18} className="sm:w-5 sm:h-5" /> : <FileText size={18} className="sm:w-5 sm:h-5" />}
            {type === 'priority' ? 'Priority Tasks (Assigned)' : 'My Tasks'}
          </h3>
          <span className={`px-2 py-1 rounded text-xs font-bold ${type === 'priority' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
            {filteredTasks.length}
          </span>
        </div>

        {/* CONTROLS: Filter + Search */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* STATUS FILTER */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`py-1.5 px-3 border rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-opacity-50 transition-all font-semibold cursor-pointer
              ${type === 'priority' ? 'focus:ring-red-500 border-red-100 bg-red-50/50 text-red-700' : 'focus:ring-blue-500 border-blue-100 bg-blue-50/50 text-blue-700'}`}
          >
            <option value="All">All</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>

          {/* DATE FILTER */}
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className={`py-1.5 px-2 border rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-opacity-50 transition-all font-semibold cursor-pointer
                ${type === 'priority' ? 'focus:ring-red-500 border-red-100 bg-red-50/50 text-red-700' : 'focus:ring-blue-500 border-blue-100 bg-blue-50/50 text-blue-700'}`}
            />
            {dateFilter && (
              <button 
                onClick={() => setDateFilter("")}
                className="p-1 hover:bg-gray-200 rounded-full transition-colors"
                title="Clear date"
              >
                <X size={14} className="text-gray-400" />
              </button>
            )}
          </div>

          {/* SEARCH BAR */}
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search tasks..."
              className={`pl-9 pr-4 py-1.5 border rounded-full text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-opacity-50 transition-all w-full sm:w-48
              ${type === 'priority' ? 'focus:ring-red-500 border-red-100 bg-red-50/30' : 'focus:ring-blue-500 border-blue-100 bg-blue-50/30'}`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>
      {/* TABLE */}
      <div className="flex-1 overflow-auto light-scrollbar">
        <div className="min-w-[900px]">
          <table className="w-full text-left border-collapse table-fixed">
            <thead className="bg-white z-10 text-[12px] sm:text-sm font-semibold text-gray-400 uppercase tracking-wider sticky top-0">
              <tr>
                <th className={`p-3 font-bold text-gray-500 text-sm uppercase tracking-wider text-left ${type === 'priority' ? 'w-[200px]' : 'w-[250px]'}`}>Task Name</th>
                {type === 'priority' ? (
                  <>
                    <th className="p-3 w-[180px] font-bold text-gray-500 text-sm uppercase tracking-wider whitespace-nowrap text-left">Assigned By</th>
                    <th className="p-3 w-[180px] font-bold text-gray-500 text-sm uppercase tracking-wider whitespace-nowrap text-left">Assigned To</th>
                  </>
                ) : (
                  <th className="p-3 w-[310px] font-bold text-gray-500 text-sm uppercase tracking-wider whitespace-nowrap text-left">Submitted on</th>
                )}
                <th className={`p-3 font-bold text-gray-500 text-sm uppercase tracking-wider text-left w-[120px]`}>{type === 'priority' ? 'Deadline' : 'Date'}</th>
                <th className="p-3 font-bold text-gray-500 text-sm uppercase tracking-wider text-center w-[120px]">Status</th>
                <th className="p-3 font-bold text-gray-500 text-sm uppercase tracking-wider text-center w-[100px]">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {sortedDateKeys.length === 0 ? (
                <tr>
                  <td colSpan={type === 'priority' ? 6 : 5} className="p-8 text-center text-gray-400 italic">
                    {searchTerm ? "No matching tasks found." : "No tasks found."}
                  </td>
                </tr>
              ) : (
                sortedDateKeys.map(dateKey => (
                  <React.Fragment key={dateKey}>
                    {/* DATE HEADER ROW */}
                    <tr className={`border-y border-gray-100 ${type === 'priority' ? 'bg-red-50/30' : 'bg-blue-50/30'}`}>
                      <td colSpan={type === 'priority' ? 6 : 5} className="p-2 px-4 shadow-sm relative">
                        <div className="flex items-center gap-3">
                           <div className={`w-1 h-3 rounded-full ${type === 'priority' ? 'bg-red-400' : 'bg-blue-400'}`}></div>
                           <h4 className="text-[13px] font-black text-gray-500 tracking-wider uppercase flex items-center gap-2">
                             <Calendar size={12} className={type === 'priority' ? 'text-red-400' : 'text-blue-400'} />
                              {dateKey} Tasks
                             <span className={`ml-2 px-2 py-0.5 rounded-full text-[12px] font-bold ${type === 'priority' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
                               {groupedTasks[dateKey].length}
                             </span>
                           </h4>
                        </div>
                      </td>
                    </tr>
                    {groupedTasks[dateKey].map(task => {
                      return (
                        <tr
                          key={task.id}
                          className="transition-colors border-b border-gray-50 last:border-none task-row relative"
                          style={{
                            backgroundColor: task.unread_by_employee
                              ? (task.is_priority
                                ? (darkMode ? "rgba(220,38,38,0.15)" : "#fff1f0")
                                : (darkMode ? "rgba(37,99,235,0.12)" : "#f0f5ff"))
                              : (darkMode ? "transparent" : "white")
                          }}
                        >
                          <td className="p-3 font-medium text-gray-700 text-base truncate pr-2 border-r border-transparent">
                            <span className="truncate" title={task.title}>{task.title}</span>
                          </td>
                          {type === 'priority' ? (
                            <>
                              <td className="p-3 text-base text-gray-500 truncate align-middle text-left">
                                <div className="flex items-center gap-2">
                                  <UserAvatar
                                    user={{ name: task.created_by_name || task.assigned_by || "Admin", photo: task.created_by_photo || task.profileImage }}
                                    size="xs"
                                    className="bg-purple-500 text-white"
                                  />
                                  <span className="truncate">{task.created_by_name || task.assigned_by || "Admin"}</span>
                                </div>
                              </td>
                              <td className="p-3 text-base text-gray-500 align-middle text-left">
                                <div className="flex items-center gap-2">
                                  {task.assigned_to && Array.isArray(task.assigned_to) && task.assigned_to.length > 0 ? (
                                    <>
                                      <UserAvatar
                                        user={{ name: task.assigned_to[0].email === currentUserEmail ? "You" : task.assigned_to[0].employee_name, photo: task.assigned_to[0].photo || task.assigned_to[0].profile_picture || task.assigned_to[0].profileImage }}
                                        size="xs"
                                        className="bg-blue-500 text-white flex-shrink-0"
                                      />
                                      <span className="truncate">{task.assigned_to[0].email === currentUserEmail ? "You" : task.assigned_to[0].employee_name}</span>
                                      {task.assigned_to.length > 1 && (
                                        <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-semibold flex-shrink-0">
                                          +{task.assigned_to.length - 1}
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <>
                                      <UserAvatar user={{ name: task.assigned_to_name || "Unknown" }} size="xs" className="flex-shrink-0" />
                                      <span className="truncate">{task.assigned_to_name || "Unknown"}</span>
                                    </>
                                  )}
                                </div>
                              </td>
                            </>
                          ) : (
                            <td className="p-3 text-base text-gray-500 truncate align-middle text-left">
                              {formatDateOnly(task.created_at)}
                            </td>
                          )}
                          <td className="p-3 text-base text-gray-500 align-middle text-left">
                            {task.deadline ? formatDateOnly(task.deadline) : '-'}
                          </td>
                          <td className="p-3 align-middle text-center">
                            <span className={`inline-block px-3 py-1 rounded-md text-sm font-bold whitespace-nowrap
                                  ${task.status === 'Completed' ? 'bg-green-100 text-green-700' :
                                task.status === 'In Progress' ? 'bg-blue-100 text-blue-700' : 'bg-yellow-100 text-yellow-700'}
                                `}>
                              {task.status || 'Pending'}
                            </span>
                          </td>
                          <td className="p-3 text-center align-middle">
                            <button
                              onClick={() => onView(task)}
                              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded shadow-sm transition-all"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default function EmployeeTasks() {
  const socket = useSocket();
  const { showNotification } = useNotification();

  // User Context
  const { user: currentUser } = useAuth();

  // Data State
  const [priorityTasks, setPriorityTasks] = useState([]);
  const [myTasks, setMyTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  // UI State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState(null);
  const selectedTask = activeTaskId ? [...priorityTasks, ...myTasks].find(t => String(t.id) === String(activeTaskId)) : null;

  const [replyText, setReplyText] = useState("");
  const conversationRef = useRef(null);

  // Status Dropdown State: Click Only
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const statusDropdownRef = useRef(null);

  // Click Outside Listener
  useEffect(() => {
    function handleClickOutside(event) {
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(event.target)) {
        setIsStatusDropdownOpen(false);
      }
    }
    if (isStatusDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isStatusDropdownOpen]);

  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    deadline: "",
    status: "Pending"
  });

  // Helper to update local state without refetch
  const updateTaskInState = (taskId, updates) => {
    setPriorityTasks(prev => prev.map(t => String(t.id) === String(taskId) ? { ...t, ...updates } : t));
    setMyTasks(prev => prev.map(t => String(t.id) === String(taskId) ? { ...t, ...updates } : t));
  };

  // --- 1. Fetch Data ---
  const fetchData = async () => {
    if (!currentUser) return;

    try {
      const data = await taskApi.getAllTasks();
      const allTasks = data.tasks || [];

      // Filter Logic
      // Priority Tasks: assigned to me OR created by me if priority
      const pTasks = allTasks.filter(t => {
        if (!t.is_priority) return false;
        const isAssignee = t.assigned_to && Array.isArray(t.assigned_to)
          ? t.assigned_to.some(u => u.email === currentUser.email)
          : (t.assigned_to_email === currentUser.email);
        return isAssignee;
      });

      // Normal Tasks: created by me AND NOT priority
      const nTasks = allTasks.filter(t => {
        if (t.is_priority) return false;
        return t.employee_email === currentUser.email;
      });

      setPriorityTasks(pTasks);
      setMyTasks(nTasks);
      setLoading(false);
    } catch (err) {
      console.error("Failed to fetch tasks", err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    if (socket) {
      const handleUpdate = () => fetchData();

      const handleTaskMessage = ({ taskId, company_name, unread_by_employee }) => {
        console.log("🔔 [SOCKET RECEIVED] EmployeeTasks: 'task_message_received'", { taskId, unread_by_employee });

        if (activeTaskId && String(activeTaskId) === String(taskId)) {
          console.log("👀 Currently viewing task. Skipping Blink Update.");
          return;
        }

        // Use the actual value from the server!
        updateTaskInState(taskId, { unread_by_employee });

        // Refresh data to update sorting
        fetchData();
      };


      socket.on("dashboard-update", handleUpdate);
      socket.on("task:assigned", handleUpdate);
      socket.on("notification", handleUpdate);
      socket.on("task_message_received", handleTaskMessage);

      return () => {
        socket.off("dashboard-update", handleUpdate);
        socket.off("task:assigned", handleUpdate);
        socket.off("notification", handleUpdate);
        socket.off("task_message_received", handleTaskMessage);
      };
    }
  }, [socket, currentUser?.email, activeTaskId, currentUser?.company_name]);

  // Auto-scroll to bottom of conversation
  useEffect(() => {
    if (activeTaskId && conversationRef.current) {
      conversationRef.current.scrollTop = conversationRef.current.scrollHeight;
    }
  }, [activeTaskId, selectedTask?.comments]);

  const handleStatusUpdate = async (newStatus) => {
    if (!selectedTask) return;
    try {
      updateTaskInState(selectedTask.id, { status: newStatus });

      await taskApi.updateStatus(selectedTask.id, newStatus);
      setIsStatusDropdownOpen(false); // Close dropdown
      showNotification({ title: "Status Updated", message: `Task marked as ${newStatus}`, type: "success" });
    } catch (err) {
      console.error("Status update failed", err);
      showNotification({ title: "Error", message: "Failed to update status", type: "error" });
    }
  };

  // --- 2. Actions ---
  const handleView = async (task) => {
    setActiveTaskId(task.id);

    // Mark as Read Logic
    if (task.unread_by_employee) {
      console.log("📖 Marking task as read:", task.id);
      updateTaskInState(task.id, { unread_by_employee: false });
      try {
        await taskApi.markAsRead(task.id);
      } catch (err) {
        console.error("Failed to mark task read", err);
      }
    }
  };

  const handleDeleteTask = async () => {
    if (!selectedTask) return;
    if (!window.confirm("Are you sure you want to delete this task? This cannot be undone.")) return;

    try {
      await taskApi.deleteTask(selectedTask.id);
      setActiveTaskId(null);
      fetchData();
      showNotification({ title: "Task Deleted", message: "Task has been removed.", type: "success" });
    } catch (err) {
      console.error("Failed to delete task", err);
      showNotification({ title: "Error", message: "Failed to delete task", type: "error" });
    }
  };

  const handleCreateTask = async () => {
    if (!newTask.title || !newTask.description) {
      showNotification({ title: "Validation Error", message: "Please fill title and description", type: "error" });
      return;
    }

    try {
      await taskApi.createTask({
        ...newTask,
        assigned_to: [], // Normal tasks are self-submitted/unassigned
        is_priority: false
      });

      setIsCreateModalOpen(false);
      setNewTask({ title: "", description: "", deadline: "", status: "Pending" });
      fetchData();
      showNotification({ title: "Task Submitted", message: "Your task has been created", type: "success" });
    } catch (err) {
      console.error("Failed to create task", err);
      showNotification({ title: "Error", message: "Failed to create task", type: "error" });
    }
  };

  const handleReply = async () => {
    if (!replyText.trim() || !selectedTask) return;
    try {
      await taskApi.addComment(selectedTask.id, { text: replyText, from: "employee" });
      setReplyText("");
    } catch (err) {
      console.error("Failed to reply", err);
    }
  };

  return (
    <div className="min-h-screen flex flex-col p-2 sm:p-4 lg:p-6 bg-[#f4f6f9] overflow-y-auto light-scrollbar">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 sm:mb-6 shrink-0 gap-3 sm:gap-0">
        <h1 className="text-xl sm:text-3xl font-bold text-gray-800 tracking-tight">My Task Panel</h1>
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-3 sm:px-5 py-2 sm:py-2.5 rounded-xl shadow-md flex items-center gap-2 font-bold text-xs sm:text-base transition-transform hover:scale-105 w-full sm:w-auto justify-center"
        >
          <Plus size={16} className="sm:w-[18px] sm:h-[18px]" />
          Create New Task
        </button>
      </div>
      {/* CONTENT GRID - Vertical Stack (No shared scroll) */}
      <div className="flex-1 flex flex-col gap-8 pb-10 px-1">
        <div className="flex-none">
          <TaskTable
            tasks={priorityTasks}
            type="priority"
            onView={handleView}
            currentUserEmail={currentUser?.email}
          />
        </div>
        <div className="flex-none">
          <TaskTable
            tasks={myTasks}
            type="normal"
            onView={handleView}
            currentUserEmail={currentUser?.email}
          />
        </div>
      </div>
      {/* --- CREATE MODAL (Normal Task) --- */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in-up">
            <div className="p-5 border-b bg-gray-50 flex justify-between items-center">
              <h2 className="text-xl font-bold text-blue-600 flex items-center gap-2">
                <Plus size={20} /> Create New Task
              </h2>
              <button onClick={() => setIsCreateModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-full transition"><X size={20} /></button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Task Title <span className="text-red-500">*</span></label>
                <input
                  className="w-full border rounded-xl p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                  value={newTask.title}
                  onChange={e => setNewTask({ ...newTask, title: e.target.value })}
                  placeholder="e.g. Weekly Report"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Today's date</label>
                  <input
                    type="date"
                    className="w-full border rounded-xl p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                    value={newTask.deadline}
                    onChange={e => setNewTask({ ...newTask, deadline: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Status</label>
                  <select
                    className="w-full border rounded-xl p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                    value={newTask.status}
                    onChange={e => setNewTask({ ...newTask, status: e.target.value })}
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Description <span className="text-red-500">*</span></label>
                <textarea
                  className="w-full border rounded-xl p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                  rows={3}
                  value={newTask.description}
                  onChange={e => setNewTask({ ...newTask, description: e.target.value })}
                  placeholder="Task details..."
                />
              </div>
            </div>

            <div className="p-5 border-t bg-gray-50 flex justify-end gap-3">
              <button onClick={() => setIsCreateModalOpen(false)} className="px-5 py-2 rounded-xl text-gray-600 font-medium hover:bg-gray-200">Cancel</button>
              <button onClick={handleCreateTask} className="px-5 py-2 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 shadow-lg">Submit Task</button>
            </div>
          </div>
        </div>
      )}
      {/* --- VIEW MODAL --- */}
      {activeTaskId && selectedTask && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-scale-in flex flex-col max-h-[90vh]">
            <div className="p-6 border-b bg-gray-50 flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {selectedTask.is_priority && <span className="text-[10px] font-black tracking-wider text-white bg-red-600 px-1.5 py-0.5 rounded">PRIORITY</span>}
                  <h2 className="text-2xl font-bold text-gray-900 leading-tight">{selectedTask.title}</h2>
                </div>

                <div className="text-sm text-gray-500 mt-2 space-y-1">
                  {selectedTask.is_priority ? (
                    <>
                      <p>Assigned By: <span className="font-semibold text-gray-800">{selectedTask.created_by_name || selectedTask.assigned_by || "Admin"}</span></p>
                      <p>Assigned To: <span className="font-semibold text-gray-800">
                        {selectedTask.assigned_to && Array.isArray(selectedTask.assigned_to)
                          ? selectedTask.assigned_to.map(u => u.email === currentUser?.email ? "You" : u.employee_name).join(", ")
                          : (selectedTask.assigned_to_name || "Unknown")
                        }
                      </span></p>
                    </>
                  ) : (
                    <>
                      <p>Submitted On: <span className="font-semibold text-gray-800">{formatDateOnly(selectedTask.created_at)}</span></p>
                      <p>Status: <span className={`font-semibold ${selectedTask.status === 'Completed' ? 'text-green-600' : 'text-blue-600'}`}>{selectedTask.status}</span></p>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {selectedTask && !selectedTask.is_priority && (selectedTask.employee_email === currentUser?.email || selectedTask.assigned_by === currentUser?.email) && (
                  <button onClick={handleDeleteTask} className="p-2 text-red-500 hover:bg-red-50 rounded-full transition flex-shrink-0" title="Delete Task">
                    <Trash2 size={24} />
                  </button>
                )}
                <button onClick={() => setActiveTaskId(null)} className="p-2 hover:bg-gray-200 rounded-full transition"><X size={24} /></button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1 light-scrollbar">
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                  <span className="text-xs font-bold text-gray-400 uppercase">{selectedTask.is_priority ? 'Deadline' : 'Date'}</span>
                  <p className="font-semibold text-gray-800 flex items-center gap-2 mt-1">
                    <Calendar size={16} className={selectedTask.is_priority ? "text-red-500" : "text-blue-500"} />
                    {formatDateOnly(selectedTask.deadline)}
                  </p>
                </div>
                {/* Status Box only if Priority, or if we want duplicate info. Previous code showed status box always. */}
                <div className="bg-gray-50 p-3 rounded-xl border border-gray-100" ref={statusDropdownRef}>
                  <span className="text-xs font-bold text-gray-400 uppercase">Status (Click to Change)</span>
                  <div className="relative mt-1">
                    <button
                      onClick={() => setIsStatusDropdownOpen(!isStatusDropdownOpen)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold w-full justify-between transition-colors
                          ${selectedTask.status === 'Completed' ? 'bg-green-100 text-green-700 hover:bg-green-200' :
                          selectedTask.status === 'In Progress' ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
                        }`}>
                      {selectedTask.status || 'Pending'}
                      <div className={`opacity-50 transition-transform ${isStatusDropdownOpen ? 'rotate-180' : ''}`}>▼</div>
                    </button>

                    {/* Click-Based Dropdown */}
                    {isStatusDropdownOpen && (
                      <div className="absolute top-full left-0 w-full bg-white border border-gray-100 shadow-xl rounded-lg mt-1 z-20 overflow-hidden animate-fade-in-up">
                        {['Pending', 'In Progress', 'Completed'].map(s => (
                          <div
                            key={s}
                            onClick={() => handleStatusUpdate(s)}
                            className="px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer border-b last:border-none hover:font-semibold"
                          >
                            {s}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mb-8">
                <h4 className="font-bold text-gray-900 mb-2">Description</h4>
                <p className="text-gray-600 leading-relaxed text-sm bg-gray-50 p-4 rounded-xl border border-gray-100">
                  {selectedTask.description || "No description provided."}
                </p>
              </div>

              {/* Conversation */}
              <div className="border-t pt-6">
                <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <MessageSquare size={18} /> Conversation
                </h4>

                <div ref={conversationRef} className="space-y-4 mb-4 max-h-60 overflow-y-auto pr-2 light-scrollbar p-1">
                  {(!selectedTask.comments || selectedTask.comments.length === 0) && (
                    <p className="text-center text-gray-400 italic text-sm py-4">No comments yet.</p>
                  )}
                  {selectedTask.comments?.map((c, idx) => (
                    <div key={idx} className={`flex gap-3 ${c.from === 'employee' ? 'flex-row-reverse' : ''}`}>
                      <UserAvatar
                        user={{
                          name: c.name || (c.from === 'employee' ? 'Employee' : 'Admin'),
                          photo: c.photo
                        }}
                        size="sm"
                        className={c.from === 'employee' ? 'bg-blue-500 text-white' : 'bg-purple-500 text-white'}
                      />
                      <div className={`flex flex-col ${c.from === 'employee' ? 'items-end' : 'items-start'} max-w-[80%]`}>
                        <span className="text-[11px] font-bold text-gray-400 mb-0.5 px-1 truncate max-w-full">
                          {c.name || (c.from === 'employee' ? 'Me' : 'Admin')}
                        </span>
                        <div className={`p-3 rounded-2xl text-sm shadow-sm
                            ${c.from === 'employee' ? 'bg-blue-50 text-blue-900 rounded-tr-none' : 'bg-white border text-gray-700 rounded-tl-none'}`
                        }>
                          {c.text}
                          <div className="text-[10px] opacity-50 mt-1 text-right">
                            {c.timestamp ? formatTimeOnly(c.timestamp) : ''}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 bg-gray-50 p-2 rounded-xl border">
                  <input
                    className="flex-1 bg-transparent border-none outline-none text-sm px-2"
                    placeholder="Type a message..."
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleReply()}
                  />
                  <button
                    onClick={handleReply}
                    className="bg-purple-600 hover:bg-purple-700 text-white p-2 rounded-lg transition"
                  >
                    <CheckCircle size={18} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
