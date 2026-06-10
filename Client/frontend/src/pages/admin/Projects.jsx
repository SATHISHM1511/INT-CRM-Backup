
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useSocket } from "../../context/SocketContext";
import { useNotification } from "../../context/NotificationContext";
import UserAvatar from "../../components/common/meet/UserAvatar";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

/* ======================================================
   PROJECT CARD COMPONENT (Premium Enterprise UI)
   Includes: Tasks, Progress, Docs, Discussion
====================================================== */
const ProjectCard = ({ project, employees, currentUser, onUpdate, onDelete, onUpload, onReply }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [draft, setDraft] = useState({ ...project });
  const [uploading, setUploading] = useState(false);
  const [showMemberSelect, setShowMemberSelect] = useState(false);
  const discussionRef = useRef(null);
  const [hasUnread, setHasUnread] = useState(project.has_unread || false);

  // Auto-scroll to bottom of discussion
  // Auto-scroll to bottom of discussion
  useEffect(() => {
    if (showDetails) {
      setTimeout(() => {
        if (discussionRef.current) {
          discussionRef.current.scrollTop = discussionRef.current.scrollHeight;
        }
      }, 100);
    }
  }, [project.replies, showDetails]);

  // Real Backend Data
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(false);

  const [newTaskName, setNewTaskName] = useState("");
  const [newTaskAssignee, setNewTaskAssignee] = useState(""); // ID
  const [showAddTask, setShowAddTask] = useState(false);

  // Edit Task State
  const [editingTask, setEditingTask] = useState(null);

  // Sync draft when project updates
  useEffect(() => {
    setDraft({ ...project });
    fetchTasks();
    if (project.has_unread !== undefined && !showDetails) setHasUnread(project.has_unread);
  }, [project]);

  // Socket Listener for Tasks
  const socket = useSocket();
  const navigate = useNavigate();
  useEffect(() => {
    if (!socket) return;

    const handleTaskUpdate = (data) => {
      if (data.projectId === project.id) {
        if (data.type === 'task_added') {
          // Verify we don't already have it (optimistic UI might have added it)
          setTasks(prev => {
            if (prev.find(t => t.id === data.task.id)) return prev;
            return [...prev, { ...data.task, daily_updates_count: 0 }]; // Add new
          });
        } else if (data.type === 'task_updated') {
          // Refetch specific task or just fetch all to be safe/easy?
          // Fetching all is safer for status/updates count sync
          fetchTasks();
        } else if (data.type === 'task_deleted') {
          setTasks(prev => prev.filter(t => t.id !== data.taskId));
        }
      }
    };

    socket.on('dashboard-update', handleTaskUpdate);
    return () => socket.off('dashboard-update', handleTaskUpdate);
  }, [socket, project.id]);

  // SOCKET: Listen for New Messages (Blink Logic)
  useEffect(() => {
    if (!socket) return;
    const handleNewMessage = (data) => {
      // Check if message belongs to this project
      if (Number(data.projectId) === Number(project.id)) {

        // EXCLUDE SENDER (Don't blink for self)
        const myId = Number(currentUser.id || currentUser.employee_id);
        const senderId = Number(data.senderId);

        if (senderId === myId) return;

        // If modal is NOT open, mark as unread to trigger blink
        if (!showDetails) {
          setHasUnread(true);
        }
      }
    };
    socket.on("new-project-message", handleNewMessage);
    return () => socket.off("new-project-message", handleNewMessage);
  }, [socket, project.id, showDetails, currentUser]);

  // Clear unread when tracking opens
  // Clear unread when tracking opens
  const markAsRead = async () => {
    try {
      await fetch(`/api/projects/${project.id}/read`, {
        method: 'PUT',
        headers: { "Authorization": `Bearer ${currentUser.token}` }
      });
    } catch (err) { console.error("Mark Read Error", err); }
  };

  useEffect(() => {
    if (showDetails) {
      setHasUnread(false);
      markAsRead();
    }
  }, [showDetails]);


  const isAdmin = currentUser.role === 'admin';
  const isTL = Number(currentUser.employee_id || currentUser.id) === Number(project.teamLeadId);
  const canManage = isAdmin || isTL;

  // -- API: Fetch Tasks --
  const fetchTasks = async () => {
    try {
      setLoadingTasks(true);
      const res = await fetch(`/api/projects/${project.id}/tasks`, {
        headers: { "Authorization": `Bearer ${currentUser.token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTasks(data);
      }
    } catch (err) {
      console.error("Failed to fetch tasks", err);
    } finally {
      setLoadingTasks(false);
    }
  };

  // -- Progress Logic (Daily Weight Calculation) --
  // 1. Calculate Project Duration in Days (Inclusive)
  const start = new Date(project.start_date || project.startDate || Date.now());
  const end = new Date(project.deadline || project.deadlineDate || Date.now());
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  const oneDay = 1000 * 60 * 60 * 24;
  let diffTime = end.getTime() - start.getTime();
  if (diffTime < 0) diffTime = 0;
  const totalDays = Math.floor(diffTime / oneDay) + 1;

  // 2. Calculate Daily Completion Ratios
  let sumDailyProgress = 0;
  if (tasks && tasks.length > 0) {
    const tasksByDate = {};
    tasks.forEach(t => {
      // Use created_at as "Assigned Date" (matches UI column)
      const dVal = t.created_at || t.assigned_date;
      if (!dVal) return;
      const dDate = new Date(dVal);
      dDate.setHours(0, 0, 0, 0);
      const dateKey = dDate.getTime();

      if (!tasksByDate[dateKey]) tasksByDate[dateKey] = { total: 0, completed: 0 };
      tasksByDate[dateKey].total++;
      // Check status (Case sensitive usually, UI uses "Completed")
      if (t.status === 'Completed') tasksByDate[dateKey].completed++;
    });

    Object.values(tasksByDate).forEach(day => {
      const ratio = day.completed / day.total;
      sumDailyProgress += ratio;
    });
  }

  // 3. Final Weighted Progress
  // Formula: (Sum of Daily Ratios / Total Project Days) * 100
  const rawProgress = totalDays > 0 ? (sumDailyProgress / totalDays) * 100 : 0;
  const progressPercentage = Math.min(100, Math.round(rawProgress));

  // Stats
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.status === "Completed").length;
  const pendingTasks = totalTasks - completedTasks;

  // -- Handlers --
  const handleChange = (field, value) => setDraft(prev => ({ ...prev, [field]: value }));

  const handleSave = () => {
    onUpdate(project.id, draft);
    setIsEditing(false);
  };

  const handleDeleteDocument = async (docId) => {
    if (!confirm("Are you sure you want to delete this file?")) return;
    try {
      const res = await fetch(`/api/projects/${project.id}/documents/${docId}`, {
        method: 'DELETE',
        headers: { "Authorization": `Bearer ${currentUser.token}` }
      });
      if (res.ok) {
        // Assuming optimistic update or refresh
        // setProject(prev => ...) but project is passed as prop?
        // Admin Page usually fetches projects.
        // onUpdate probably used.
        if (onUpdate) {
          const newDocs = project.documents.filter(d => d.id !== docId);
          onUpdate(project.id, { ...project, documents: newDocs });
        }
      }
    } catch (err) { console.error(err); }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    await onUpload(project.id, file);
    setUploading(false);
  };

  const toggleMember = (email) => {
    let currentEmails = draft.team_members_emails || project.members?.map(m => m.employee_email) || [];
    if (currentEmails.includes(email)) currentEmails = currentEmails.filter(e => e !== email);
    else currentEmails = [...currentEmails, email];
    setDraft(prev => ({ ...prev, team_members_emails: currentEmails }));
  };

  const handleTaskAction = async (taskId, action) => {
    // action: "complete"
    try {
      if (action === 'complete') {
        const res = await fetch(`/api/projects/tasks/${taskId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentUser.token}`
          },
          body: JSON.stringify({ status: 'Completed' })
        });
        if (res.ok) {
          // Optimistic UI Update
          setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'Completed' } : t));
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddTask = async () => {
    if (!newTaskName.trim()) return;
    try {
      // Default assignee logic: If not selected, force user to select? Or default to no one?
      // User prompt: "Assigned To dropdown MUST show ONLY Employees selected in Team Members"
      // I will force selection or pass null if DB allows. But table has NOT NULL assignee?
      // Create table script: assigned_employee_id INTEGER REFERENCES employees. Nullable? 
      // Script said: assigned_employee_id INTEGER REFERENCES ... (Default nullable usually unless NOT NULL specified).
      // Wait, script: assigned_employee_id INTEGER REFERENCES employees(employee_id), (no NOT NULL).
      // So nullable is fine. But user wants "Assigned To" logic.

      let assignedId = newTaskAssignee;
      if (!assignedId) {
        // Optional: Default to user or alert?
        // Alerting is safer.
        // alert("Please select an assignee."); return; 
        // Or allow unassigned.
      }

      const body = {
        task_name: newTaskName,
        assigned_employee_id: assignedId || null
      };

      if (!body.assigned_employee_id) {
        // User Requirement 3: "Assigned To (dropdown) ... On clicking Add: Task must be saved"
        // Does not strictly say assignee is mandatory but implies assignment.
        // I will alert if empty to be safe.
        alert("Please assign the task to a team member.");
        return;
      }

      const res = await fetch(`/api/projects/${project.id}/tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${currentUser.token}`
        },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        const newTask = await res.json();
        // Optimistic Add (with name lookup)
        const assignedEmp = employees.find(e => Number(e.employee_id) === Number(newTask.assigned_employee_id));
        const assignedName = assignedEmp ? (assignedEmp.employee_name || assignedEmp.name) : "Unknown";

        setTasks(prev => [...prev, { ...newTask, assigned_name: assignedName, daily_updates_count: 0 }]);

        setNewTaskName("");
        setNewTaskAssignee("");
        setShowAddTask(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // -- EDIT TASK HANDLER --
  const saveTaskEdit = async () => {
    if (!editingTask || !editingTask.id) return;
    try {
      const res = await fetch(`/api/projects/tasks/${editingTask.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${currentUser.token}`
        },
        body: JSON.stringify({
          task_name: editingTask.task_name,
          assigned_employee_id: editingTask.assigned_employee_id,
          status: editingTask.status
        })
      });

      if (res.ok) {
        const data = await res.json();
        // Optimistic Update or use returned data
        const updated = data.task || { ...editingTask };

        // Need to lookup assignee name if it changed
        if (updated.assigned_employee_id) {
          const emp = employees.find(e => Number(e.employee_id) === Number(updated.assigned_employee_id));
          updated.assigned_name = emp ? (emp.employee_name || emp.name) : "Unknown";
        }

        setTasks(prev => prev.map(t => t.id === updated.id ? { ...t, ...updated } : t));
        setEditingTask(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // -- DELETE TASK HANDLER --
  const handleDeleteTask = async () => {
    if (!editingTask || !editingTask.id) return;
    if (!confirm("Are you sure you want to delete this task? This action cannot be undone.")) return;

    try {
      const res = await fetch(`/api/projects/tasks/${editingTask.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${currentUser.token}`
        }
      });

      if (res.ok) {
        // Remove task from UI
        setTasks(prev => prev.filter(t => t.id !== editingTask.id));
        setEditingTask(null);
      } else {
        alert("Failed to delete task");
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting task");
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Completed': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'In Progress': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'Pending': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  // Logic for Members Selection in Add Task
  const projectMemberIds = project.members?.map(m => Number(m.employee_id)) || [];
  if (project.teamLeadId && !projectMemberIds.includes(Number(project.teamLeadId))) {
    projectMemberIds.push(Number(project.teamLeadId));
  }
  const eligibleAssignees = employees.filter(e => projectMemberIds.includes(Number(e.employee_id)));

  // Current selected emails for checkboxes (Manage Team)
  const currentMemberEmails = draft.team_members_emails || project.members?.map(m => m.employee_email) || [];

  return (
    <>
      {/* SUMMARY CARD */}
      <div className={`bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 transition hover:shadow-md mb-4 font-sans ${hasUnread ? "blink-card" : ""}`}>

        {/* Main Info Section */}
        <div className="flex items-start gap-4 flex-1 w-full lg:w-auto">
          {/* Status Bar Indicator */}
          <div className={`w-1.5 h-12 rounded-full flex-shrink-0 ${getStatusColor(project.status || "To Do").replace('text-', 'bg-').split(' ')[0]}`}></div>

          <div className="flex-1">
            {/* Status Badge */}
            <div className="flex items-center gap-2 mb-1">
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${getStatusColor(project.status || "To Do")}`}>
                {project.status || "To Do"}
              </span>
            </div>

            {/* Project Title */}
            <h3 className="text-lg font-bold text-gray-900 leading-tight mb-1">{project.name}</h3>

            {/* Metadata: Dates */}
            <div className="flex flex-wrap items-center gap-3 lg:gap-4 mt-2 text-xs text-gray-500 font-medium">
              <span className="flex items-center gap-1">
                📅 <span className="hidden sm:inline">Start:</span> <span className="text-gray-700">{formatDateOnly(project.startDate || Date.now())}</span>
              </span>
              <span className="flex items-center gap-1">
                🚀 <span className="hidden sm:inline">Deadline:</span> <span className="text-gray-700">{formatDateOnly(project.deadlineDate || Date.now())}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Team Lead & Progress - Responsive */}
        <div className="flex w-full lg:w-auto items-center justify-between lg:justify-end gap-4 lg:gap-8 px-0 lg:px-8 lg:border-l lg:border-r border-gray-100">
          <div className="flex items-center gap-3">
            <UserAvatar user={{ name: project.teamLeadName || "?", photo: project.teamLeadPhoto }} size="md" />
            <div>
              <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-0.5">Team Lead</div>
              <div className="text-sm font-bold text-gray-900">{project.teamLeadName || "Unassigned"}</div>
            </div>
          </div>
          <div className="text-center min-w-[60px] lg:min-w-[80px]">
            <div className="text-xl lg:text-2xl font-black text-indigo-600 tracking-tighter">{progressPercentage}%</div>
            <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Progress</div>
          </div>
        </div>

        {/* Action Button */}
        <div className="w-full lg:w-auto">
          <button
            onClick={() => setShowDetails(true)}
            className="w-full lg:w-auto px-6 py-2 bg-white border-2 border-indigo-50 text-indigo-600 font-bold rounded-xl hover:bg-indigo-50 hover:border-indigo-100 transition shadow-sm text-sm"
          >
            View Details
          </button>
        </div>
      </div>
      {/* DETAILS MODAL */}
      {showDetails && (
        <div className="fixed -top-[50vh] -left-[50vw] w-[250vw] h-[250vh] z-50 flex items-center justify-center p-4 sm:p-6 overflow-hidden animate-fade-in">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md transition-opacity" onClick={() => setShowDetails(false)}></div>
          <div className="relative w-[140vw] h-[140vh] md:w-[90vw] md:h-[125vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-scale-up">
            <button
              onClick={() => setShowDetails(false)}
              className="absolute top-4 right-4 z-50 p-2 bg-gray-50 hover:bg-gray-100 text-gray-500 rounded-full transition-all border border-gray-100 shadow-sm"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
            <div className="flex-1 overflow-y-auto custom-scrollbar">

              {/* HERO SECTION */}
              <div className="relative p-8 pb-12 bg-white border-b border-gray-100">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8 relative z-10">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <span className={`px-3 py-1 rounded-md text-xs font-bold tracking-wider border ${getStatusColor(project.status || "To Do")}`}>{project.status || "To Do"}</span>
                    </div>
                    {isEditing ? (
                      <input
                        value={draft.name}
                        onChange={(e) => handleChange('name', e.target.value)}
                        className="text-3xl font-extrabold text-gray-900 bg-transparent border-b border-gray-300 focus:border-indigo-500 outline-none w-full"
                      />
                    ) : (
                      <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight">{project.name}</h2>
                    )}
                    <div className="flex items-center gap-4 mt-3 text-gray-500 text-sm">
                      <span className="flex items-center gap-1">📅 Start: <span className="text-gray-900">{formatDateOnly(project.startDate || Date.now())}</span></span>
                      <span className="flex items-center gap-1">🚀 Deadline: <span className="text-gray-900">{formatDateOnly(project.deadlineDate || Date.now())}</span></span>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    {canManage && !isEditing && (
                      <>
                        <button onClick={() => setIsEditing(true)} className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-lg">Edit Details</button>
                        {isAdmin && <button onClick={() => onDelete(project.id)} className="px-4 py-2 bg-red-50 text-red-500 border border-red-100 rounded-lg hover:bg-red-100">Delete</button>}
                      </>
                    )}
                    {isEditing && (
                      <>
                        <button onClick={() => setIsEditing(false)} className="px-6 py-2 text-gray-500 hover:bg-gray-100 rounded-lg">Cancel</button>
                        <button onClick={handleSave} className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg">Save Changes</button>
                      </>
                    )}
                  </div>
                </div>

                {/* PROGRESS BAR */}
                <div className="relative z-10">
                  <div className="flex justify-between items-end mb-2">
                    <span className="text-sm font-bold text-gray-400 uppercase tracking-widest">Team Progress <span className="text-xs text-indigo-500 ml-2">(Total Days: {totalDays})</span></span>
                    <span className="text-3xl font-black text-gray-900">{progressPercentage}%</span>
                  </div>
                  <div className="h-4 w-full bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 shadow-lg transition-all duration-1000 ease-out"
                      style={{ width: `${progressPercentage}%` }}
                    >
                      <div className="w-full h-full opacity-30 bg-[url('https://www.transparenttextures.com/patterns/diagonal-stripes.png')]"></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* DASHBOARD GRID */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">

                {/* LEFT PANEL */}
                <div className="lg:col-span-8 p-8 border-r border-gray-100 bg-white">

                  {/* STATS */}
                  <div className="grid grid-cols-3 gap-4 mb-10">
                    <div className="p-4 bg-gray-50 border border-gray-100 rounded-2xl">
                      <h4 className="text-gray-400 text-xs font-bold uppercase mb-1">Total Tasks</h4>
                      <p className="text-2xl font-bold text-gray-900">{totalTasks}</p>
                    </div>
                    <div className="p-4 bg-gray-50 border border-gray-100 rounded-2xl">
                      <h4 className="text-gray-400 text-xs font-bold uppercase mb-1">Completed</h4>
                      <p className="text-2xl font-bold text-emerald-600">{completedTasks}</p>
                    </div>
                    <div className="p-4 bg-gray-50 border border-gray-100 rounded-2xl">
                      <h4 className="text-gray-400 text-xs font-bold uppercase mb-1">Pending</h4>
                      <p className="text-2xl font-bold text-amber-500">{pendingTasks}</p>
                    </div>
                  </div>

                  {/* TASKS TABLE */}
                  <div className="mb-12">
                    <div className="flex justify-between items-center mb-6">
                      <h3 className="text-xl font-bold text-gray-900">Project Tasks</h3>
                      {canManage && (
                        <button onClick={() => setShowAddTask(true)} className="px-4 py-2 bg-indigo-50 text-indigo-600 border border-indigo-100 rounded-lg text-sm font-bold hover:bg-indigo-100">
                          + Add Task
                        </button>
                      )}
                    </div>

                    {/* ADD TASK FORM */}
                    {showAddTask && (
                      <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-indigo-100 animate-fade-in-down">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                          <input
                            className="md:col-span-2 bg-white border border-gray-200 rounded-lg px-4 py-2 text-gray-900 focus:ring-1 focus:ring-indigo-500 outline-none"
                            placeholder="Task Name"
                            value={newTaskName}
                            onChange={(e) => setNewTaskName(e.target.value)}
                          />
                          <select
                            className="bg-white border border-gray-200 rounded-lg px-4 py-2 text-gray-900 focus:ring-1 focus:ring-indigo-500 outline-none"
                            value={newTaskAssignee}
                            onChange={(e) => setNewTaskAssignee(e.target.value)}
                          >
                            <option value="">Assign To...</option>
                            {eligibleAssignees.map(e => (
                              <option key={e.employee_id} value={e.employee_id}>{e.employee_name || e.name}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button onClick={() => setShowAddTask(false)} className="px-4 py-2 text-gray-500 hover:text-gray-900 text-sm">Cancel</button>
                          <button onClick={handleAddTask} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold">Add Task</button>
                        </div>
                      </div>
                    )}

                    <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                            <th className="p-4 font-bold">Task Name</th>
                            <th className="p-4 font-bold">Assigned To</th>
                            <th className="p-4 font-bold">Assigned Date</th>
                            <th className="p-4 font-bold">Updates</th>
                            <th className="p-4 font-bold">Status</th>
                            <th className="p-4 font-bold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {loadingTasks ? (
                            <tr><td colSpan="6" className="p-8 text-center text-gray-500">Loading tasks...</td></tr>
                          ) : tasks.length === 0 ? (
                            <tr><td colSpan="6" className="p-8 text-center text-gray-500 italic">No tasks assigned yet.</td></tr>
                          ) : (
                            tasks.map(task => (
                              <tr key={task.id} className="hover:bg-gray-50 transition">
                                <td className="p-4 font-medium text-gray-900">{task.task_name}</td>
                                <td className="p-4">
                                  <div className="flex items-center gap-2">
                                    <UserAvatar
                                      user={{
                                        name: task.assigned_name || "?",
                                        photo: task.assigned_photo
                                      }}
                                      size="xs"
                                    />
                                    <span className="text-sm text-gray-600">{task.assigned_name || "Unknown"}</span>
                                  </div>
                                </td>
                                <td className="p-4 text-sm text-gray-500">
                                  {task.created_at ? (
                                    <>
                                      {formatDateOnly(task.created_at)}
                                      <span className="text-xs text-gray-400 block">{formatTimeOnly(task.created_at)}</span>
                                    </>
                                  ) : "-"}
                                </td>
                                <td className="p-4 text-sm text-gray-500">
                                  <span className="text-indigo-600 font-bold">{task.daily_updates_count || 0}</span> updates
                                </td>
                                <td className="p-4">
                                  <span className={`px-2 py-1 rounded text-xs font-bold border ${getStatusColor(task.status)}`}>{task.status}</span>
                                </td>
                                <td className="p-4 text-right">
                                  {/* Only Assigned User Can Mark Done (Strict) */}
                                  {(Number(currentUser.employee_id || currentUser.id) === Number(task.assigned_employee_id)) && task.status !== 'Completed' && (
                                    <button onClick={() => handleTaskAction(task.id, 'complete')} className="text-xs font-bold px-3 py-1.5 bg-emerald-100 text-emerald-600 border border-emerald-200 rounded hover:bg-emerald-200 mr-2">Mark Done</button>
                                  )}

                                  {/* Edit / Undo for Admin, Team Lead, Assigned */}
                                  {(canManage || Number(currentUser.employee_id || currentUser.id) === Number(task.assigned_employee_id)) && (
                                    <button
                                      onClick={async () => {
                                        if (task.status === 'Completed') {
                                          // Undo -> Pending
                                          const res = await fetch(`/api/projects/tasks/${task.id}`, {
                                            method: 'PUT',
                                            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${currentUser.token}` },
                                            body: JSON.stringify({ status: 'Pending' })
                                          });
                                          if (res.ok) {
                                            setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: 'Pending' } : t));
                                          }
                                        } else {
                                          // Edit Modal
                                          setEditingTask(task);
                                        }
                                      }}
                                      className="text-xs font-bold px-3 py-1.5 bg-gray-100 text-gray-600 border border-gray-200 rounded hover:bg-gray-200 transition"
                                    >
                                      {task.status === 'Completed' ? "Undo" : "Edit"}
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* DISCUSSION */}
                  <div className="pt-8 border-t border-gray-100">
                    <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-6">Team Discussion</h3>
                    <div
                      id={`discussion-${project.id}`}
                      ref={discussionRef}
                      className="space-y-6 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar"
                    >
                      {project.replies?.length > 0 ? (
                        // Sort messages by createdAt ASC (oldest first, newest at bottom)
                        ([...project.replies].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).map(reply => {
                          // Determine if message is from current user
                          // Check by user_id, email, or name to ensure proper alignment
                          const currentUserId = currentUser.id || currentUser.employee_id;
                          const isCurrentUser =
                            reply.user_id === currentUserId ||
                            reply.user_name === currentUser.name ||
                            (reply.role === currentUser.role && reply.user_id === currentUserId);

                          // Format time in 12-hour format with AM/PM
                          const msgDateObj = new Date(reply.created_at);
                          const messageTime = msgDateObj.toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true
                          });
                          const messageDate = `${msgDateObj.getDate()}-${msgDateObj.getMonth() + 1}-${msgDateObj.getFullYear()}`;

                          return isCurrentUser ? (
                            // RIGHT ALIGNED - Current User's Message
                            (<div key={reply.id} className="flex gap-4 group justify-end">
                              <div className="bg-indigo-500 text-white p-4 rounded-l-2xl rounded-br-2xl max-w-[70%] group-hover:shadow-md transition">
                                <div className="flex justify-between items-center mb-1">
                                  <span className="text-xs font-bold opacity-90">You</span>
                                  <div className="flex flex-col items-end opacity-70 ml-3">
                                    <span className="text-[10px]">{messageTime}</span>
                                    <span className="text-[10px]">{messageDate}</span>
                                  </div>
                                </div>
                                <p className="text-sm leading-relaxed">{reply.message}</p>
                              </div>
                              <UserAvatar
                                user={{
                                  name: reply.user_name || currentUser.name || "You",
                                  photo: reply.user_photo || currentUser.photo
                                }}
                                size="sm"
                              />
                            </div>)
                          ) : (
                            // LEFT ALIGNED - Other User's Message
                            (<div key={reply.id} className="flex gap-4 group">
                              <UserAvatar
                                user={{
                                  name: reply.user_name || "?",
                                  photo: reply.user_photo
                                }}
                                size="sm"
                              />
                              <div className="bg-gray-50 p-4 rounded-r-2xl rounded-bl-2xl border border-gray-100 max-w-[70%] group-hover:bg-white group-hover:shadow-sm transition">
                                <div className="flex justify-between items-center mb-1">
                                  <span className="text-sm font-bold text-gray-900">{reply.user_name}</span>
                                  <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wide font-bold ml-3 ${reply.role === 'admin' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>{reply.role}</span>
                                </div>
                                <p className="text-gray-700 text-sm leading-relaxed">{reply.message}</p>
                                <div className="flex gap-2 mt-1 text-gray-400">
                                  <span className="text-xs">{messageTime}</span>
                                  <span className="text-xs">{messageDate}</span>
                                </div>
                              </div>
                            </div>)
                          );
                        }))
                      ) : (<p className="text-gray-500 italic">Start the conversation...</p>)}
                    </div>

                    {canManage && (
                      <div className="mt-6 flex gap-3">
                        <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-bold shrink-0">
                          {currentUser?.name ? currentUser.name.charAt(0) : "Me"}
                        </div>
                        <div className="flex-1 relative">
                          <input
                            id={`reply-input-${project.id}`}
                            placeholder="Type your message here..."
                            className="w-full bg-white border border-gray-200 rounded-xl px-5 py-3 text-gray-900 focus:outline-none focus:border-indigo-500 shadow-sm"
                            onKeyDown={async (e) => {
                              if (e.key === 'Enter' && !e.shiftKey && e.target.value.trim()) {
                                if (onReply) await onReply(project.id, e.target.value);
                                e.target.value = "";
                                // Auto-scroll to bottom after sending message
                                setTimeout(() => {
                                  const container = document.getElementById(`discussion-${project.id}`);
                                  if (container) container.scrollTop = container.scrollHeight;
                                }, 100);
                              }
                            }}
                          />
                          <button onClick={() => {
                            const el = document.getElementById(`reply-input-${project.id}`);
                            if (el && el.value.trim()) {
                              onReply(project.id, el.value);
                              el.value = "";
                              // Auto-scroll to bottom after sending message
                              setTimeout(() => {
                                const container = document.getElementById(`discussion-${project.id}`);
                                if (container) container.scrollTop = container.scrollHeight;
                              }, 100);
                            }
                          }} className="absolute right-2 top-2 p-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500">
                            ➤
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* RIGHT PANEL: Meta */}
                <div className="lg:col-span-4 p-8 bg-white/50">
                  <div className="mb-10">
                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4">Project Summary</h4>
                    {isEditing ? (
                      <div className="space-y-4">
                        <textarea
                          value={draft.desc}
                          onChange={(e) => handleChange('desc', e.target.value)}
                          rows={6}
                          className="w-full bg-white border border-gray-200 rounded-xl p-4 text-gray-700 focus:ring-2 focus:ring-indigo-500 outline-none"
                          placeholder="Project Overview..."
                        />
                        <div>
                          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Project Status</label>
                          <select
                            value={draft.status || "In Progress"}
                            onChange={(e) => handleChange('status', e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-lg p-2 text-gray-700 text-xs outline-none focus:border-indigo-500"
                          >
                            <option value="Pending">Pending</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Start Date</label>
                            <input
                              type="date"
                              value={draft.startDate ? new Date(draft.startDate).toISOString().split('T')[0] : ''}
                              onChange={(e) => handleChange('startDate', e.target.value)}
                              className="w-full bg-white border border-gray-200 rounded-lg p-2 text-gray-900 text-xs outline-none focus:border-indigo-500"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Deadline</label>
                            <input
                              type="date"
                              value={draft.deadlineDate ? new Date(draft.deadlineDate).toISOString().split('T')[0] : ''}
                              onChange={(e) => handleChange('deadlineDate', e.target.value)}
                              className="w-full bg-white border border-gray-200 rounded-lg p-2 text-gray-900 text-xs outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-gray-600 leading-relaxed text-sm bg-gray-50 p-5 rounded-xl border border-gray-100">
                        {project.desc || "No description provided."}
                      </p>
                    )}
                  </div>

                  <div className="mb-10">
                    <div className="flex justify-between items-center mb-4">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Team Members</h4>
                      {canManage && (
                        <button onClick={() => setShowMemberSelect(!showMemberSelect)} className="text-indigo-600 text-xs font-bold hover:text-indigo-500">
                          {showMemberSelect ? "Done" : "+ Manage Team"}
                        </button>
                      )}
                    </div>

                    {/* TEAM LEAD SECTION */}
                    <div className="mb-6">
                      <h5 className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider mb-2">Team Lead</h5>
                      {isEditing && canManage ? (
                        <select
                          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-gray-900 text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
                          value={draft.teamLeadId || ""}
                          onChange={(e) => {
                            const newId = e.target.value;
                            const emp = employees.find(ep => Number(ep.employee_id) === Number(newId));
                            setDraft(prev => ({
                              ...prev,
                              teamLeadId: newId,
                              teamLeadName: emp ? (emp.employee_name || emp.name) : prev.teamLeadName,
                              team_leader_email: emp ? emp.email : prev.team_leader_email
                            }));
                          }}
                        >
                          <option value="">Select Team Lead</option>
                          {employees.map(e => (
                            <option key={e.employee_id} value={e.employee_id}>
                              {e.employee_name || e.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="flex items-center gap-3 p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
                          <UserAvatar
                            user={{
                              name: project.teamLeadName || "Team Lead",
                              photo: project.teamLeadPhoto
                            }}
                          />
                          <div>
                            <div className="text-sm font-bold text-gray-900">{project.teamLeadName || "Unassigned"}</div>
                            <div className="text-[10px] text-gray-500">Project Manager</div>
                          </div>
                        </div>
                      )}
                    </div>

                    {showMemberSelect && (
                      <div className="bg-white border border-gray-200 rounded-xl p-3 mb-4 max-h-48 overflow-y-auto custom-scrollbar shadow-xl">
                        {employees.map(emp => (
                          <label key={emp.employee_id} className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded-lg cursor-pointer">
                            <input
                              type="checkbox"
                              className="rounded border-gray-300 text-indigo-500 focus:ring-indigo-500"
                              checked={currentMemberEmails.includes(emp.email)}
                              onChange={() => toggleMember(emp.email)}
                              disabled={Number(emp.employee_id) === Number(draft.teamLeadId)}
                            />
                            <span className="text-sm text-gray-700">{emp.employee_name || emp.name}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {/* MEMBERS LIST (CHIPS) */}
                    <div>
                      <h5 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">Members</h5>
                      <div className="flex flex-wrap gap-3">
                        {(() => {
                          const emailsToShow = draft.team_members_emails || project.members?.map(m => m.employee_email) || [];
                          const membersToDisplay = employees.filter(e =>
                            emailsToShow.includes(e.email) &&
                            Number(e.employee_id) !== Number(draft.teamLeadId)
                          );

                          if (membersToDisplay.length === 0) return <span className="text-gray-400 text-sm italic">No members assigned.</span>;

                          return membersToDisplay.map(m => (
                            <div key={m.employee_id || m.id} className="flex items-center gap-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition">
                              <UserAvatar
                                user={{
                                  name: m.employee_name || m.name,
                                  photo: m.photo
                                }}
                                size="xs"
                              />
                              <span className="text-sm font-medium text-gray-700">{m.employee_name || m.name}</span>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Project Files</h4>
                      {canManage && (
                        <label className="cursor-pointer text-xs font-bold text-indigo-500 hover:text-indigo-600 flex items-center gap-1">
                          {uploading ? "Uploading..." : "Upload New"}
                          <input type="file" className="hidden" onChange={handleFileUpload} />
                        </label>
                      )}
                    </div>
                    <div className="flex flex-col gap-3">
                      {/* NO LIST - Button Only */}
                      <button
                        onClick={() => navigate('/admin/documents')}
                        className="w-full py-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-bold rounded-xl border border-indigo-200 transition-all flex items-center justify-center gap-2"
                      >
                        View Documents
                      </button>
                      <p className="text-center text-xs text-gray-400 mt-2">
                        All project files are managed in the Documents section.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* EDIT TASK MODAL */}
              {editingTask && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                  <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-md p-6 shadow-2xl transform transition-all">
                    <h3 className="text-xl font-bold text-gray-900 mb-6">Edit Task</h3>

                    <div className="space-y-4">
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-2">Task Name</label>
                        <input
                          value={editingTask.task_name}
                          onChange={(e) => setEditingTask(prev => ({ ...prev, task_name: e.target.value }))}
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 text-gray-900 focus:ring-1 focus:ring-indigo-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-2">Assigned To</label>
                        <select
                          value={editingTask.assigned_employee_id || ""}
                          onChange={(e) => setEditingTask(prev => ({ ...prev, assigned_employee_id: e.target.value }))}
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 text-gray-900 focus:ring-1 focus:ring-indigo-500 outline-none"
                        >
                          <option value="">Unassigned</option>
                          {eligibleAssignees.map(e => (
                            <option key={e.employee_id} value={e.employee_id}>{e.employee_name || e.name}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-2">Status</label>
                        <select
                          value={editingTask.status}
                          onChange={(e) => setEditingTask(prev => ({ ...prev, status: e.target.value }))}
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 text-gray-900 focus:ring-1 focus:ring-indigo-500 outline-none"
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-between items-center mt-8">
                      {/* Delete Task Button (Left Side - Admin & TL Only) */}
                      {canManage && (
                        <button
                          onClick={handleDeleteTask}
                          className="px-5 py-2 bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 font-bold rounded-lg transition"
                        >
                          Delete Task
                        </button>
                      )}

                      {/* Action Buttons (Right Side) */}
                      <div className="flex gap-3 ml-auto">
                        <button
                          onClick={() => setEditingTask(null)}
                          className="px-5 py-2 text-gray-500 hover:text-gray-800 font-medium transition"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={saveTaskEdit}
                          className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg shadow-lg transition transform active:scale-95"
                        >
                          Save Changes
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

/* ======================================================
   ADMIN PROJECT PAGE (Main)
====================================================== */
export default function AdminProjects() {
  const [projects, setProjects] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All"); // Feature: Status Filter
  const [showCreate, setShowCreate] = useState(false);

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { showNotification } = useNotification();
  const socket = useSocket();

  // Create Form State
  const [newProject, setNewProject] = useState({
    name: "",
    desc: "",
    startDate: "",
    deadlineDate: "",
    teamLeadId: "",
  });

  // Fetch employees and projects from backend
  const fetchData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);

      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      let token = null;
      if (storedUser) {
        token = JSON.parse(storedUser).token;
      }

      // Fetch Employees
      const empRes = await fetch("/api/employees", {
        headers: token ? { "Authorization": `Bearer ${token}` } : {}
      });
      if (empRes.ok) {
        const empData = await empRes.json();
        setEmployees(empData);
      }

      // Fetch Projects
      if (token) {
        const projRes = await fetch("/api/projects", {
          headers: { "Authorization": `Bearer ${token}` }
        });

        if (projRes.ok) {
          const projData = await projRes.json();
          const mappedProjects = projData.map(p => ({
            ...p,
            id: p.id,
            name: p.title,
            desc: p.overview,
            startDate: p.start_date,
            deadlineDate: p.deadline,
            teamLeadId: p.team_leader_id,
            teamLeadName: p.team_leader_name,
            teamLeadPhoto: p.team_leader_photo,
            members: p.members || [],
            documents: p.documents || [],
            replies: p.replies || []
          }));

          // Calculate Initial Last Activity for Sorting
          const projectsWithActivity = mappedProjects.map(p => {
            // Find latest message time
            let latestMsgTime = p.created_at ? new Date(p.created_at).getTime() : 0;
            if (p.replies && p.replies.length > 0) {
              const replyTimes = p.replies.map(r => new Date(r.created_at).getTime());
              const maxReplyTime = Math.max(...replyTimes);
              if (maxReplyTime > latestMsgTime) latestMsgTime = maxReplyTime;
            }
            return { ...p, lastActivity: new Date(latestMsgTime).toISOString() };
          });

          setProjects(projectsWithActivity);

        }
      }

    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Listen for real-time updates
    if (socket) {
      const handleUpdate = (data) => {
        if (data.type === 'project_reply' && data.projectId && data.reply) {
          setProjects(prev => prev.map(p => {
            if (Number(p.id) === Number(data.projectId)) {
              if (p.replies?.some(r => r.id === data.reply.id)) return p;
              // Update replies AND lastActivity for sorting
              const isMyMessage = currentUser && (Number(data.reply.user_id) === Number(currentUser.id || currentUser.employee_id));
              return {
                ...p,
                has_unread: !isMyMessage, // Set unread if not my message
                replies: [data.reply, ...(p.replies || [])],
                lastActivity: new Date().toISOString()
              };
            }

            return p;
          }));
        } else if (data.type === 'project_deleted' && data.projectId) {
          setProjects(prev => prev.filter(p => Number(p.id) !== Number(data.projectId)));
        } else if (['project_created', 'project_updated', 'user_profile_updated', 'task_added', 'task_updated', 'task_deleted'].includes(data.type)) {
          fetchData();
        }
      };
      socket.on('dashboard-update', handleUpdate);
      return () => socket.off('dashboard-update', handleUpdate);
    }
  }, [socket]);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProject.name.trim()) return;

    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!storedUser) return;
      const { token } = JSON.parse(storedUser);

      // Find TL Email
      const selectedTeamLead = employees.find(emp => Number(emp.employee_id) === Number(newProject.teamLeadId));
      const team_leader_email = selectedTeamLead?.email || null;

      const requestBody = {
        title: newProject.name.trim(),
        overview: newProject.desc.trim(),
        team_leader_email: team_leader_email,
        team_members: [], // Only TL initially
        start_date: newProject.startDate,
        deadline: newProject.deadlineDate
      };

      const response = await fetch("/api/projects/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Failed to create project");

      setNewProject({ name: "", desc: "", startDate: "", deadlineDate: "", teamLeadId: "" });
      setShowCreate(false);

      try { showNotification({ title: "Success", message: "Project created!", type: "success" }); } catch (e) { }

    } catch (error) {
      console.error(error);
      try { showNotification({ title: "Error", message: error.message, type: "error" }); } catch (e) { }
    }
  };

  const handleUpdateProject = async (id, draft) => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      const { token } = JSON.parse(storedUser);

      const tlObj = employees.find(e => Number(e.employee_id) === Number(draft.teamLeadId));
      // If teamLeadId changed, get email
      // Note: project.teamLeadId is from Backend. draft might have updated specific parts.
      // If draft.team_members_emails is set, use it.

      const payload = {
        title: draft.name,
        overview: draft.desc,
        status: draft.status,
        start_date: draft.startDate,
        deadline: draft.deadlineDate,
        team_leader_email: tlObj?.email || null, // Logic needs to ensure this doesn't accidentally remove TL if not in employees list locally
        team_members: draft.team_members_emails
      };

      const res = await fetch(`/api/projects/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        try { showNotification({ title: "Updated", message: "Project updated successfully", type: "success" }); } catch (e) { }
        fetchData(true);
      }

    } catch (err) {
      console.error(err);
    }
  };

  const handleUploadDocument = async (id, file) => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      const { token } = JSON.parse(storedUser);

      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`/api/projects/${id}/upload`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        try { showNotification({ title: "Uploaded", message: "Document uploaded successfully", type: "success" }); } catch (e) { }
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleReply = async (id, message) => {
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      const { token } = JSON.parse(storedUser);

      const res = await fetch(`/api/projects/${id}/reply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ message })
      });

      if (res.ok) {
        try { showNotification({ title: "Success", message: "Reply posted", type: "success" }); } catch (e) { }
      } else {
        const d = await res.json();
        throw new Error(d.error || "Failed to post reply");
      }
    } catch (err) {
      console.error(err);
      try { showNotification({ title: "Error", message: err.message, type: "error" }); } catch (e) { }
    }
  };

  const handleDeleteProject = (id) => {
    const proj = projects.find(p => p.id === id);
    if (proj) {
      setDeleteTarget(proj);
      setShowDeleteConfirm(true);
    }
  };

  const confirmDeleteProject = async () => {
    if (!deleteTarget) return;
    try {
      const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      const { token } = JSON.parse(storedUser);

      const res = await fetch(`/api/projects/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
      });

      if (res.ok) {
        setProjects(prev => prev.filter(p => p.id !== deleteTarget.id));
        setShowDeleteConfirm(false);
        setDeleteTarget(null);
        showNotification({ title: "Deleted", message: "Project deleted successfully", type: "success" });
      } else {
        throw new Error("Failed to delete project");
      }
    } catch (err) {
      console.error(err);
      showNotification({ title: "Error", message: "Could not delete project", type: "error" });
    }
  };

  const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
  const currentUser = storedUser ? JSON.parse(storedUser) : { role: 'guest' };

  return (
    <div className="p-8 bg-gray-50 min-h-screen font-sans">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-4xl font-extrabold text-gray-900 tracking-tight">Projects</h2>
          <p className="text-gray-500 mt-2 text-lg">Manage teams, track progress, and organize documents.</p>
        </div>

        <div className="flex flex-row items-center justify-between w-full md:w-auto gap-4">
          {/* STATUS FILTER DROPDOWN (Left on Mobile) */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-widest hidden md:block">Filter:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border border-gray-200 text-gray-700 text-sm font-bold rounded-xl px-4 py-3 pr-10 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm transition-all cursor-pointer min-w-[150px] md:min-w-[160px]"
            >
              <option value="All">All Projects</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          {/* NEW PROJECT BUTTON (Right on Mobile) */}
          {currentUser.role === 'admin' && (
            <button
              onClick={() => setShowCreate((prev) => !prev)}
              className="px-6 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shadow-lg transition-all transform hover:scale-105 whitespace-nowrap"
            >
              {showCreate ? "Close Panel" : "+ New Project"}
            </button>
          )}
        </div>


      </div>

      {/* CREATE PROJECT PANEL */}
      {showCreate && (
        <form
          onSubmit={handleCreateProject}
          className="mb-10 bg-white border border-indigo-100 rounded-2xl shadow-xl p-8 animate-fade-in-down"
        >
          <h3 className="text-xl font-bold text-indigo-900 mb-6 border-b pb-2">Create New Project</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Project Name</label>
                <input
                  type="text"
                  value={newProject.name}
                  onChange={(e) => setNewProject((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full border-gray-200 rounded-lg px-4 py-3 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  placeholder="e.g. Website Revamp"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Description</label>
                <textarea
                  rows={4}
                  value={newProject.desc}
                  onChange={(e) => setNewProject((prev) => ({ ...prev, desc: e.target.value }))}
                  className="w-full border-gray-200 rounded-lg px-4 py-3 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  placeholder="Goals, scope, and details..."
                />
              </div>
            </div>

            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Start Date</label>
                  <input type="date" value={newProject.startDate} onChange={(e) => setNewProject(prev => ({ ...prev, startDate: e.target.value }))} className="w-full border-gray-200 rounded-lg px-4 py-3 bg-gray-50" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Deadline</label>
                  <input type="date" value={newProject.deadlineDate} onChange={(e) => setNewProject(prev => ({ ...prev, deadlineDate: e.target.value }))} className="w-full border-gray-200 rounded-lg px-4 py-3 bg-gray-50" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Team Lead</label>
                <select
                  value={newProject.teamLeadId}
                  onChange={(e) => setNewProject((prev) => ({ ...prev, teamLeadId: e.target.value }))}
                  className="w-full border-gray-200 rounded-lg px-4 py-3 bg-gray-50 focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select Team Lead...</option>
                  {employees.map((emp) => (
                    <option key={emp.employee_id} value={emp.employee_id}>{emp.employee_name}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end pt-4">
                <button type="submit" className="px-8 py-3 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 shadow-md transition-all">
                  🚀 Launch Project
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* PROJECT SEARCH BAR */}
      <div className="mb-6">
        <div className="relative group">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400 group-focus-within:text-indigo-500 transition-colors" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
            </svg>
          </div>
          <input
            type="text"
            className="block w-full pl-12 pr-4 py-4 bg-white border border-gray-200 rounded-xl leading-5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent shadow-sm transition-all text-sm font-medium"
            placeholder="Search projects by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* PROJECT LIST */}
      <div className="space-y-8">
        {loading ? (
          <div className="text-center py-20 text-gray-400">Loading projects...</div>
        ) : projects.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl shadow-sm border border-gray-100">
            <h3 className="text-xl font-bold text-gray-700">No Projects Yet</h3>
            <p className="text-gray-500 mt-2">Create your first project to get started.</p>
          </div>
        ) : (
          projects
            .filter(p => {
              // 1. Search Filter
              const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (p.desc && p.desc.toLowerCase().includes(searchQuery.toLowerCase()));

              // 2. Status Filter
              const matchesStatus = statusFilter === "All" || (p.status || "In Progress") === statusFilter; // Default to In Progress if null

              return matchesSearch && matchesStatus;
            })
            // 3. Sort by Last Activity (Latest Discussion Message)
            .sort((a, b) => {
              const dateA = new Date(a.lastActivity || 0);
              const dateB = new Date(b.lastActivity || 0);
              return dateB - dateA;
            })
            .map(project => (
              <ProjectCard
                key={project.id}
                project={project}
                employees={employees}
                currentUser={currentUser}
                onUpdate={handleUpdateProject}
                onDelete={handleDeleteProject}
                onUpload={handleUploadDocument}
                onReply={handleReply}
              />
            ))

        )}
      </div>

      {/* DELETE CONFIRM MODAL */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 max-w-md w-full shadow-2xl animate-fade-in-up">
            <h3 className="text-xl font-bold text-red-600 mb-4">Confirm Deletion</h3>
            <p className="text-gray-600 mb-6">Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? This action cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowDeleteConfirm(false)} className="px-4 py-2 text-gray-500 hover:bg-gray-100 rounded-lg">Cancel</button>
              <button onClick={confirmDeleteProject} className="px-4 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700">Delete Project</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
