
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useSocket } from "../../context/SocketContext";
import { useNotification } from "../../context/NotificationContext";
import UserAvatar from "../../components/common/meet/UserAvatar";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

/* ======================================================
   PROJECT CARD COMPONENT (Employee View)
   Includes: Real-time Task Management, Daily Updates
====================================================== */
const ProjectCard = ({ project, employees, currentUser, onUpdate, onDelete, onUpload, onReply }) => {
    const socket = useSocket(); // Moved to top
    const navigate = useNavigate(); // Moved to top
    const [isEditing, setIsEditing] = useState(false); // Employees usually don't edit project details
    const [showDetails, setShowDetails] = useState(false);
    const [draft, setDraft] = useState({ ...project });
    const [uploading, setUploading] = useState(false);
    const [showMemberSelect, setShowMemberSelect] = useState(false); // For TL Manage Team UI
    const discussionRef = useRef(null);
    const [hasUnread, setHasUnread] = useState(project.has_unread || false);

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

    // SOCKET: Listen for New Messages (Blink Logic)
    useEffect(() => {
        if (!socket) return;
        const handleNewMessage = (data) => {
            // Check if message belongs to this project
            if (Number(data.projectId) === Number(project.id)) {

                // EXCLUDE SENDER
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

    // Add Task State (TL/Admin)
    const [showAddTask, setShowAddTask] = useState(false);
    const [newTaskName, setNewTaskName] = useState("");
    const [newTaskAssignee, setNewTaskAssignee] = useState("");

    // Edit Task
    const [editingTask, setEditingTask] = useState(null);

    // Member Management Logic
    const currentMemberEmails = draft.team_members_emails || (project.members ? project.members.map(m => m.employee_email) : []);

    const toggleMember = (email) => {
        const current = [...currentMemberEmails];
        if (current.includes(email)) {
            setDraft(prev => ({
                ...prev,
                team_members_emails: current.filter(e => e !== email),
                // We also need to send IDs usually, but let's stick to emails as per common pattern or update both
                team_members: prev.team_members ? prev.team_members.filter(id => id !== email) : [] // Simplify
            }));
        } else {
            setDraft(prev => ({
                ...prev,
                team_members_emails: [...current, email]
            }));
        }
    };

    // Real Tasks
    const [tasks, setTasks] = useState([]);
    const [loadingTasks, setLoadingTasks] = useState(false);

    // Daily Update State
    const [updateText, setUpdateText] = useState("");
    const [activeTaskId, setActiveTaskId] = useState(null);

    useEffect(() => {
        setDraft({ ...project });
        fetchTasks();
        if (project.has_unread !== undefined && !showDetails) setHasUnread(project.has_unread);
    }, [project]);

    // Socket Listener for Tasks
    useEffect(() => {
        if (!socket) return;

        const handleTaskUpdate = (data) => {
            if (Number(data.projectId) === Number(project.id)) {
                if (data.type === 'task_added') {
                    setTasks(prev => {
                        if (prev.find(t => t.id === data.task.id)) return prev;
                        return [...prev, { ...data.task, daily_updates_count: 0 }];
                    });
                } else if (data.type === 'task_updated') {
                    fetchTasks();
                } else if (data.type === 'task_deleted') {
                    setTasks(prev => prev.filter(t => t.id !== data.taskId));
                }
            }
        };

        socket.on('dashboard-update', handleTaskUpdate);
        return () => socket.off('dashboard-update', handleTaskUpdate);
    }, [socket, project.id]);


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

    // ROBUST TL CHECK: Use loose comparison for IDs and check both employee_id and id
    // ROBUST TL CHECK: Use loose comparison for IDs AND Email
    const isTL = (
        (project.team_leader_id && (
            Number(currentUser.employee_id) === Number(project.team_leader_id) ||
            Number(currentUser.id) === Number(project.team_leader_id) ||
            String(currentUser.employee_id) === String(project.team_leader_id) ||
            String(currentUser.id) === String(project.team_leader_id)
        )) ||
        (project.team_leader_email && currentUser.email &&
            String(currentUser.email).toLowerCase() === String(project.team_leader_email).toLowerCase())
    );
    const isAdmin = currentUser.role === 'admin';
    const canManage = isTL || isAdmin;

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
            if (t.status === 'Completed') tasksByDate[dateKey].completed++;
        });

        Object.values(tasksByDate).forEach(day => {
            const ratio = day.completed / day.total;
            sumDailyProgress += ratio;
        });
    }

    // 3. Final Weighted Progress
    const rawProgress = totalDays > 0 ? (sumDailyProgress / totalDays) * 100 : 0;
    const progressPercentage = Math.min(100, Math.round(rawProgress));

    const totalTasks = tasks ? tasks.length : 0;
    const completedTasks = tasks ? tasks.filter(t => t.status === "Completed").length : 0;
    const pendingTasks = totalTasks - completedTasks;

    // -- Handlers --
    const handleChange = (field, value) => setDraft(prev => ({ ...prev, [field]: value }));
    const handleSave = () => { onUpdate(project.id, draft); setIsEditing(false); };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploading(true);
        await onUpload(project.id, file); // Parent handles refresh?
        setUploading(false);
    };

    const handleDeleteDocument = async (docId) => {
        if (!confirm("Are you sure you want to delete this file?")) return;
        try {
            const res = await fetch(`/api/projects/${project.id}/documents/${docId}`, {
                method: 'DELETE',
                headers: { "Authorization": `Bearer ${currentUser.token}` }
            });
            if (res.ok) {
                showNotification({ title: "Deleted", message: "File deleted successfully", type: "success" });
                // Update parent or internal state? 
                // We rely on socket or parent usually, but let's trigger update if onUpdate is available or refetch?
                // Simple socket update usually handles it if backend emits.
                // If not, we might need to manually remove from project logic if passed as prop. 
                // Assuming socket or parent refresh works. If not, we need a way to refresh project.
                if (onUpdate) onUpdate(project.id, { ...project, documents: project.documents.filter(d => d.id !== docId) });
            }
        } catch (err) { console.error(err); }
    };

    // Task Actions
    const handleMarkComplete = async (taskId) => {
        try {
            const res = await fetch(`/api/projects/tasks/${taskId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${currentUser.token}`
                },
                body: JSON.stringify({ status: 'Completed' })
            });

            if (res.ok) {
                setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'Completed' } : t));
                showNotification({ title: "Good Job!", message: "Task marked as completed.", type: "success" });
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleUndoTask = async (taskId) => {
        try {
            const res = await fetch(`/api/projects/tasks/${taskId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${currentUser.token}` },
                body: JSON.stringify({ status: 'Pending' })
            });
            if (res.ok) {
                setTasks(prev => prev.map(pt => pt.id === taskId ? { ...pt, status: 'Pending' } : pt));
                showNotification({ title: "Task Updated", message: "Task reverted to Pending.", type: "info" });
            }
        } catch (e) { console.error(e); }
    };

    const handleSubmitUpdate = async (taskId) => {
        if (!updateText.trim()) return;
        try {
            const res = await fetch(`/api/projects/tasks/${taskId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${currentUser.token}`
                },
                body: JSON.stringify({ add_update: true }) // Backend increments counter
            });

            if (res.ok) {
                setTasks(prev => prev.map(t => {
                    if (t.id === taskId) {
                        return { ...t, daily_updates_count: (t.daily_updates_count || 0) + 1 };
                    }
                    return t;
                }));
                setUpdateText("");
                setActiveTaskId(null);
                showNotification({ title: "Update Sent", message: "Daily update recorded.", type: "success" });
            }
        } catch (err) {
            console.error(err);
        }
    };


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
                const updated = data.task || { ...editingTask };

                // Lookup assignee name
                if (updated.assigned_employee_id) {
                    // Try to find in project members first, then employees
                    const mem = project.members?.find(m => Number(m.employee_id) === Number(updated.assigned_employee_id));
                    updated.assigned_name = mem ? mem.employee_name : "Unknown";
                }

                setTasks(prev => prev.map(t => t.id === updated.id ? { ...t, ...updated } : t));
                setEditingTask(null);
                showNotification({ title: "Success", message: "Task updated", type: "success" });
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
                showNotification({ title: "Deleted", message: "Task deleted successfully", type: "success" });
            } else {
                showNotification({ title: "Error", message: "Failed to delete task", type: "error" });
            }
        } catch (err) {
            console.error(err);
            showNotification({ title: "Error", message: "Error deleting task", type: "error" });
        }
    };

    const handleAddTask = async () => {
        if (!newTaskName || !newTaskAssignee) return;
        try {
            const res = await fetch(`/api/projects/${project.id}/tasks`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${currentUser.token}` },
                body: JSON.stringify({
                    task_name: newTaskName,
                    assigned_employee_id: newTaskAssignee, // Employee ID
                    deadline: project.deadline // Default to project deadline
                })
            });
            if (res.ok) {
                // Socket handles UI update
                setNewTaskName("");
                setNewTaskAssignee("");
                setShowAddTask(false);
                showNotification({ title: "Task Created", message: "New task added successfully", type: "success" });
            }
        } catch (e) { console.error(e); }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'Completed': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case 'In Progress': return 'bg-blue-100 text-blue-700 border-blue-200';
            case 'Pending': return 'bg-amber-100 text-amber-700 border-amber-200';
            default: return 'bg-gray-100 text-gray-700 border-gray-200';
        }
    };

    // Filter "My Tasks"
    // Note: currentUser.employee_id is String or Number? Backend sends number usually. 
    // Task.assigned_employee_id is Integer.
    const myTasks = tasks.filter(t => Number(t.assigned_employee_id) === Number(currentUser.employee_id));

    // Calculate Task Stats - REMOVED DUPLICATE DEFINITIONS


    return (
        <>
            {/* SUMMARY CARD */}
            {/* SUMMARY CARD */}
            <div className={`bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 transition hover:shadow-md mb-4 font-sans ${hasUnread ? "blink-card" : ""}`}>

                {/* Main Info Section */}
                <div className="flex items-start gap-4 flex-1 w-full lg:w-auto">
                    {/* Status Bar Indicator */}
                    <div className={`w-1.5 h-12 rounded-full flex-shrink-0 ${getStatusColor(project.status || "To Do").replace('text-', 'bg-').split(' ')[0]}`}></div>

                    <div className="flex-1">
                        {/* Status Badge */}
                        <div className="flex items-center gap-2 mb-1">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${getStatusColor(project.status || "In Progress")}`}>
                                {project.status || "In Progress"}
                            </span>
                        </div>

                        {/* Project Title */}
                        <h3 className="text-lg font-bold text-gray-900 leading-tight mb-1">{project.title || project.name}</h3>

                        {/* Metadata: Dates */}
                        <div className="flex flex-wrap items-center gap-3 lg:gap-4 mt-2 text-xs text-gray-500 font-medium">
                            <span className="flex items-center gap-1">
                                📅 <span className="hidden sm:inline">Start:</span> <span className="text-gray-700">{formatDateOnly(project.start_date || project.startDate || Date.now())}</span>
                            </span>
                            <span className="flex items-center gap-1">
                                🚀 <span className="hidden sm:inline">Deadline:</span> <span className="text-gray-700">{formatDateOnly(project.deadline || Date.now())}</span>
                            </span>
                        </div>
                    </div>
                </div>

                {/* Desktop-Only: Team Lead & Progress (Hidden on Mobile as per typical clean layout, or stack if requested? User said "like reference 2nd image" which implies clean stacking) 
                   Actually, user said "Team Lead info & Progress should align neatly". So we should SHOW them, but stacked nicely on mobile.
                   Let's make them visible but flexible.
                */}
                <div className="flex w-full lg:w-auto items-center justify-between lg:justify-end gap-4 lg:gap-8 px-0 lg:px-8 lg:border-l lg:border-r border-gray-100">

                    {/* Team Lead - Visible on Desktop, optimized for Mobile? 
                       If the user wants it like the 2nd image reference (which I can't see but assume is clean list), 
                       let's keep the existing logic: "hidden lg:flex" was in the previous code.
                       User said: "Team Lead info & Progress should align neatly". This implies they WANT to see it.
                       I will UNHIDE it and make it responsive.
                    */}
                    <div className="flex items-center gap-3">
                        <UserAvatar user={{ name: project.team_leader_name || "Team Lead", photo: project.team_leader_photo }} size="md" />
                        <div>
                            <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-0.5">Team Lead</div>
                            <div className="text-sm font-bold text-gray-900">{project.team_leader_name || "Unassigned"}</div>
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

                            {/* HERO HEADER */}
                            <div className="relative p-8 pb-10 bg-white border-b border-gray-100">
                                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8 relative z-10">
                                    <div>
                                        <div className="flex items-center gap-3 mb-2">
                                            <span className={`px-3 py-1 rounded-md text-xs font-bold tracking-wider border ${getStatusColor(project.status || "To Do")}`}>{project.status || "To Do"}</span>
                                        </div>
                                        {isEditing && canManage ? (
                                            <input
                                                value={draft.title || draft.name}
                                                onChange={(e) => handleChange('title', e.target.value)}
                                                className="text-3xl font-extrabold text-gray-900 bg-transparent border-b border-gray-300 focus:border-indigo-500 outline-none w-full"
                                            />
                                        ) : (
                                            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight">{project.title || project.name}</h2>
                                        )}
                                        <div className="flex items-center gap-4 mt-3 text-gray-500 text-sm">
                                            <span>📅 Start: <span className="text-gray-900">{formatDateOnly(project.start_date || project.startDate || Date.now())}</span></span>
                                            <span>🚀 Deadline: <span className="text-amber-600 font-bold">{formatDateOnly(project.deadline || Date.now())}</span></span>
                                        </div>
                                    </div>

                                    <div className="flex gap-3">
                                        {canManage && (
                                            isEditing ? (
                                                <>
                                                    <button onClick={() => setIsEditing(false)} className="px-5 py-2 text-gray-500 hover:bg-gray-100 rounded-lg">Cancel</button>
                                                    <button onClick={handleSave} className="px-5 py-2 bg-emerald-600 text-white font-bold rounded-lg shadow-lg">Save</button>
                                                </>
                                            ) : (
                                                <button onClick={() => setIsEditing(true)} className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg shadow-lg">Edit Details</button>
                                            )
                                        )}
                                    </div>
                                </div>

                                {/* PROGRESS */}
                                <div className="relative z-10">
                                    <div className="flex justify-between items-end mb-2">
                                        <span className="text-sm font-bold text-gray-400 uppercase tracking-widest">Team Progress <span className="text-xs text-indigo-500 ml-2">(Total Days: {totalDays})</span></span>
                                        <span className="text-2xl font-black text-gray-900">{progressPercentage}%</span>
                                    </div>
                                    <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 shadow-lg transition-all duration-1000 ease-out"
                                            style={{ width: `${progressPercentage}%` }}
                                        ></div>
                                    </div>
                                </div>
                            </div>

                            {/* DASHBOARD GRID */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">

                                {/* LEFT: Tasks & Updates (8 cols) */}
                                <div className="lg:col-span-8 p-8 border-r border-gray-100 bg-white">

                                    {/* STATS (Synced with Admin View) */}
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

                                    {/* ALL TASKS */}
                                    <div className="mb-10">
                                        <div className="flex justify-between items-center mb-6">
                                            <h3 className="text-xl font-bold text-gray-900">Project Tasks</h3>
                                            {canManage && (
                                                <button
                                                    onClick={() => setShowAddTask(!showAddTask)}
                                                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-500 shadow-lg"
                                                >
                                                    + Add Task
                                                </button>
                                            )}
                                        </div>

                                        {/* ADD TASK FORM (For TL/Admin) - Matched Admin UI */}
                                        {showAddTask && canManage && (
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
                                                        {project.members?.map(m => (
                                                            <option key={m.employee_id} value={m.employee_id}>{m.employee_name}</option>
                                                        ))}
                                                        {project.team_leader_id && !project.members?.find(m => Number(m.employee_id) === Number(project.team_leader_id)) && (
                                                            <option value={project.team_leader_id}>{project.team_leader_name || "Team Lead"}</option>
                                                        )}
                                                    </select>
                                                </div>
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => setShowAddTask(false)} className="px-4 py-2 text-gray-500 hover:text-gray-900 text-sm">Cancel</button>
                                                    <button onClick={handleAddTask} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold">Add Task</button>
                                                </div>
                                            </div>
                                        )}

                                        <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white">
                                            <table className="w-full text-left">
                                                <thead>
                                                    <tr className="bg-gray-50 text-gray-500 text-xs uppercase">
                                                        <th className="p-3">Task Name</th>
                                                        <th className="p-3">Assigned To</th>
                                                        <th className="p-3">Assigned Date</th>
                                                        <th className="p-3">Updates</th>
                                                        <th className="p-3">Status</th>
                                                        <th className="p-3 text-right">Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100 text-sm text-gray-500">
                                                    {tasks.map(t => (
                                                        <tr key={t.id} className="hover:bg-gray-50 transition">
                                                            <td className="p-3 font-medium text-gray-900">{t.task_name}</td>
                                                            <td className="p-3">
                                                                <div className="flex items-center gap-2">
                                                                    <UserAvatar
                                                                        user={{
                                                                            name: t.assigned_name || "?",
                                                                            photo: t.assigned_photo
                                                                        }}
                                                                        size="xs"
                                                                    />
                                                                    <span className="text-sm text-gray-600">{t.assigned_name || "Unassigned"}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-3">
                                                                {t.created_at ? (
                                                                    <>
                                                                        {formatDateOnly(t.created_at)}
                                                                        <span className="text-[10px] text-gray-400 block">{formatTimeOnly(t.created_at)}</span>
                                                                    </>
                                                                ) : "-"}
                                                            </td>
                                                            <td className="p-3">
                                                                <div className="flex items-center gap-1 text-xs text-gray-500">
                                                                    <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                                                                    {t.daily_updates_count || 0} updates
                                                                </div>
                                                            </td>
                                                            <td className="p-3"><span className={`px-2 py-0.5 rounded text-[10px] border ${getStatusColor(t.status)}`}>{t.status}</span></td>
                                                            <td className="p-3 text-right">
                                                                <div className="flex justify-end gap-2">
                                                                    {/* Mark Done: Assigned Employee or Admin/TL, only if NOT completed */}
                                                                    {t.status !== 'Completed' && (canManage || Number(t.assigned_employee_id) === Number(currentUser.employee_id || currentUser.id)) && (
                                                                        <button
                                                                            onClick={() => handleMarkComplete(t.id)}
                                                                            className="px-3 py-1 bg-emerald-100 text-emerald-600 border border-emerald-200 rounded-lg text-xs font-bold hover:bg-emerald-200 transition"
                                                                        >
                                                                            Mark Done
                                                                        </button>
                                                                    )}

                                                                    {/* Undo: ONLY if Completed.
                                                        Admin/TL: Always.
                                                        Member: ONLY if they marked it done (check ID and Role).
                                                    */}
                                                                    {t.status === 'Completed' && (
                                                                        canManage ||
                                                                        (Number(t.completed_by) === Number(currentUser.employee_id || currentUser.id) && t.completed_by_role === 'employee')
                                                                    ) && (
                                                                            <button
                                                                                onClick={() => handleUndoTask(t.id)}
                                                                                className="px-3 py-1 bg-gray-100 text-gray-600 border border-gray-200 rounded-lg text-xs font-bold hover:bg-gray-200 transition"
                                                                            >
                                                                                Undo
                                                                            </button>
                                                                        )}

                                                                    {/* Edit: ONLY Admin/TL. Hidden for Employee */}
                                                                    {canManage && t.status !== 'Completed' && (
                                                                        <button
                                                                            onClick={() => setEditingTask(t)}
                                                                            className="px-3 py-1 bg-indigo-50 text-indigo-600 border border-indigo-100 rounded-lg text-xs font-bold hover:bg-indigo-100 transition"
                                                                        >
                                                                            Edit
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    {/* DISCUSSION (Preserved) */}
                                    <div className="pt-8 border-t border-gray-100">
                                        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-6">Team Discussion</h3>
                                        <div
                                            id={`emp-discussion-${project.id}`}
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
                                            ) : (<p className="text-gray-500 italic">No messages yet.</p>)}
                                        </div>

                                        <div className="mt-4 flex gap-2">
                                            <input
                                                id={`emp-reply-${project.id}`}
                                                placeholder="Write a message..."
                                                className="flex-1 bg-white border border-gray-200 rounded-lg px-4 py-2 text-gray-900 text-sm focus:outline-none focus:border-indigo-500 shadow-sm"
                                                onKeyDown={async (e) => {
                                                    if (e.key === 'Enter' && !e.shiftKey && e.target.value.trim()) {
                                                        if (onReply) await onReply(project.id, e.target.value);
                                                        e.target.value = "";
                                                        // Auto-scroll to bottom after sending message
                                                        setTimeout(() => {
                                                            const container = document.getElementById(`emp-discussion-${project.id}`);
                                                            if (container) container.scrollTop = container.scrollHeight;
                                                        }, 100);
                                                    }
                                                }}
                                            />
                                            <button
                                                onClick={() => {
                                                    const el = document.getElementById(`emp-reply-${project.id}`);
                                                    if (el && el.value.trim()) {
                                                        onReply(project.id, el.value);
                                                        el.value = "";
                                                        // Auto-scroll to bottom after sending message
                                                        setTimeout(() => {
                                                            const container = document.getElementById(`emp-discussion-${project.id}`);
                                                            if (container) container.scrollTop = container.scrollHeight;
                                                        }, 100);
                                                    }
                                                }}
                                                className="px-4 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500"
                                            >
                                                ➤
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* RIGHT: Meta Info (4 cols) */}
                                <div className="lg:col-span-4 p-8 bg-white/50">
                                    <div className="mb-8">
                                        <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Project Summary</h4>
                                        {isEditing && canManage ? (
                                            <div className="space-y-4">
                                                <textarea
                                                    value={draft.overview}
                                                    onChange={(e) => handleChange('overview', e.target.value)}
                                                    className="w-full bg-white border border-gray-200 rounded-lg p-3 text-gray-700 focus:border-indigo-500 outline-none"
                                                    placeholder="Project Overview"
                                                />
                                                <div>
                                                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Project Status</label>
                                                    <select
                                                        value={draft.status || "In Progress"}
                                                        onChange={(e) => handleChange('status', e.target.value)}
                                                        className="w-full bg-white border border-gray-200 rounded-lg p-2 text-gray-700 text-xs outline-none focus:border-indigo-500"
                                                    >
                                                        <option value="In Progress">In Progress</option>
                                                        <option value="Completed">Completed</option>
                                                    </select>
                                                </div>
                                                <div className="grid grid-cols-2 gap-3">
                                                    <div>
                                                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Start Date</label>
                                                        <input
                                                            type="date"
                                                            value={draft.start_date ? new Date(draft.start_date).toISOString().split('T')[0] : (draft.startDate ? new Date(draft.startDate).toISOString().split('T')[0] : '')}
                                                            onChange={(e) => handleChange('start_date', e.target.value)}
                                                            className="w-full bg-white border border-gray-200 rounded-lg p-2 text-gray-700 text-xs outline-none focus:border-indigo-500"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Deadline</label>
                                                        <input
                                                            type="date"
                                                            value={draft.deadline ? new Date(draft.deadline).toISOString().split('T')[0] : (draft.deadlineDate ? new Date(draft.deadlineDate).toISOString().split('T')[0] : '')}
                                                            onChange={(e) => handleChange('deadline', e.target.value)}
                                                            className="w-full bg-white border border-gray-200 rounded-lg p-2 text-gray-700 text-xs outline-none focus:border-indigo-500"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-gray-600 text-sm leading-relaxed p-4 bg-gray-50 rounded-xl border border-gray-100">{project.overview || project.desc || "No description."}</p>
                                        )}
                                    </div>

                                    <div className="mb-8">
                                        <div className="mb-6">
                                            <h4 className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider mb-2">Team Lead</h4>
                                            <div className="flex items-center gap-3 p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
                                                <UserAvatar
                                                    user={{
                                                        name: project.team_leader_name || "Team Lead",
                                                        photo: project.team_leader_photo
                                                    }}
                                                />
                                                <div>
                                                    <div className="text-sm font-bold text-gray-900">{project.team_leader_name || "Leader"}</div>
                                                    <div className="text-[10px] text-gray-500">Project Manager</div>
                                                </div>
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex justify-between items-center mb-2">
                                                <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Members</h4>
                                                {canManage && (
                                                    <button onClick={() => {
                                                        setShowMemberSelect(!showMemberSelect);
                                                    }} className="text-indigo-600 text-[10px] font-bold hover:text-indigo-500">
                                                        {showMemberSelect ? "Done" : "+ Manage Team"}
                                                    </button>
                                                )}
                                            </div>

                                            {/* MANAGE TEAM SELECT (Only for TL) */}
                                            {showMemberSelect && canManage && (
                                                <div className="bg-white border border-gray-200 rounded-xl p-3 mb-4 max-h-48 overflow-y-auto custom-scrollbar shadow-xl">
                                                    {employees.map(emp => (
                                                        <label key={emp.employee_id} className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded-lg cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                className="rounded border-gray-300 text-indigo-500 focus:ring-indigo-500"
                                                                checked={draft.team_members_emails?.includes(emp.email) || project.members?.some(m => m.employee_email === emp.email)}
                                                                onChange={() => {
                                                                    toggleMember(emp.email);
                                                                }}
                                                                disabled={Number(emp.employee_id) === Number(project.team_leader_id)}
                                                            />
                                                            <span className="text-sm text-gray-700">{emp.employee_name || emp.name}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                            )}

                                            <div className="flex flex-wrap gap-3">
                                                {project.members?.filter(m => Number(m.employee_id) !== Number(project.team_leader_id)).length > 0 ? (
                                                    project.members.filter(m => Number(m.employee_id) !== Number(project.team_leader_id)).map(m => (
                                                        <div key={m.id} className="flex items-center gap-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition">
                                                            <UserAvatar
                                                                user={{
                                                                    name: m.employee_name || "?",
                                                                    photo: m.employee_photo
                                                                }}
                                                                size="xs"
                                                            />
                                                            <span className="text-sm font-medium text-gray-700">{m.employee_name}</span>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <span className="text-gray-400 text-sm italic">No other members.</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="flex justify-between items-center mb-4">
                                            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Project Files</h4>
                                            {/* ENABLED FOR EVERYONE (Employee Requirement) */}
                                            <label className="cursor-pointer text-xs font-bold text-indigo-500 hover:text-indigo-600 flex items-center gap-1">
                                                {uploading ? "Uploading..." : "Upload New"}
                                                <input type="file" className="hidden" onChange={handleFileUpload} />
                                            </label>
                                        </div>
                                        <div className="flex flex-col gap-3">
                                            {/* NO LIST - Button Only */}
                                            <button
                                                onClick={() => navigate('/employee/documents')}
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

                            {/* EDIT MODAL */}
                            {editingTask && (
                                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                                    <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-md p-6 shadow-2xl">
                                        <h3 className="text-xl font-bold text-gray-900 mb-6">Edit Task</h3>
                                        <div className="space-y-4">
                                            <div>
                                                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-1">Task Name</label>
                                                <input
                                                    value={editingTask.task_name}
                                                    onChange={(e) => setEditingTask(prev => ({ ...prev, task_name: e.target.value }))}
                                                    className="w-full bg-gray-50 border border-gray-200 rounded p-3 text-gray-900 focus:border-indigo-500 outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-1">Assigned To</label>
                                                <select
                                                    value={editingTask.assigned_employee_id || ""}
                                                    onChange={(e) => setEditingTask(prev => ({ ...prev, assigned_employee_id: e.target.value }))}
                                                    className="w-full bg-gray-50 border border-gray-200 rounded p-3 text-gray-900 focus:border-indigo-500 outline-none"
                                                >
                                                    <option value="">Unassigned</option>
                                                    {project.members?.map(m => (
                                                        <option key={m.employee_id} value={m.employee_id}>{m.employee_name}</option>
                                                    ))}
                                                    {project.team_leader_id && !project.members?.some(m => Number(m.employee_id) === Number(project.team_leader_id)) && (
                                                        <option value={project.team_leader_id}>{project.team_leader_name}</option>
                                                    )}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-1">Status</label>
                                                <select
                                                    value={editingTask.status}
                                                    onChange={(e) => setEditingTask(prev => ({ ...prev, status: e.target.value }))}
                                                    className="w-full bg-gray-50 border border-gray-200 rounded p-3 text-gray-900 focus:border-indigo-500 outline-none"
                                                >
                                                    <option value="Pending">Pending</option>
                                                    <option value="In Progress">In Progress</option>
                                                    <option value="Completed">Completed</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div className="flex justify-between items-center mt-6">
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
                                                <button onClick={() => setEditingTask(null)} className="px-4 py-2 text-gray-500 hover:text-gray-900">Cancel</button>
                                                <button onClick={saveTaskEdit} className="px-5 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-500">Save</button>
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
   MAIN EMPLOYEE PROJECTS PAGE
====================================================== */
export default function EmployeeProjects() {
    const [projects, setProjects] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("All"); // Feature: Status Filter
    const [employees, setEmployees] = useState([]); // For TL to add members

    const [loading, setLoading] = useState(true);

    const { showNotification } = useNotification();
    const socket = useSocket();
    const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
    const currentUser = storedUser ? JSON.parse(storedUser) : null;

    // FETCH DATA
    const fetchData = async (silent = false) => {
        if (!currentUser) return;
        try {
            if (!silent) setLoading(true);
            // Fetch Projects
            const projRes = await fetch("/api/projects", {
                headers: { "Authorization": `Bearer ${currentUser.token}` }
            });
            if (projRes.ok) {
                const data = await projRes.json();

                // Calculate Initial Last Activity for Sorting
                const projectsWithActivity = data.map(p => {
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


            // Fetch Employees (Attempt to fetch list for "Add Member" feature if TL)
            const empRes = await fetch("/api/employees", {
                headers: { "Authorization": `Bearer ${currentUser.token}` }
            });
            if (empRes.ok) {
                const empData = await empRes.json();
                setEmployees(empData);
            }

        } catch (error) {
            console.error(error);
        } finally {
            if (!silent) setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // SOCKET LISTENERS
    useEffect(() => {
        if (!socket) return;
        const handleUpdate = (data) => {
            if (data.type === 'project_reply' && data.projectId && data.reply) {
                setProjects(prev => prev.map(p => {
                    if (Number(p.id) === Number(data.projectId)) {
                        if (p.replies?.some(r => r.id === data.reply.id)) return p;
                        const isMyMessage = currentUser && (Number(data.reply.user_id) === Number(currentUser.employee_id || currentUser.id)); // Order usually employee_id for employee
                        return {
                            ...p,
                            has_unread: !isMyMessage, // Set unread
                            replies: [data.reply, ...(p.replies || [])],
                            lastActivity: new Date().toISOString()
                        };
                    }
                    return p;

                }));
            } else if (data.type === 'project_deleted' && data.projectId) {
                setProjects(prev => prev.filter(p => Number(p.id) !== Number(data.projectId)));
            } else if (['project_created', 'project_updated', 'user_profile_updated', 'task_added', 'task_updated', 'task_deleted'].includes(data.type)) {
                fetchData(true);
            }
        };
        socket.on("dashboard-update", handleUpdate);
        return () => socket.off("dashboard-update", handleUpdate);
    }, [socket]);

    // UPDATE PROJECT (For TL)
    const handleUpdate = async (id, draft) => {
        try {
            const payload = {
                title: draft.title || draft.name,
                overview: draft.overview || draft.desc,
                status: draft.status,
                start_date: draft.start_date,
                deadline: draft.deadline,
                team_leader_email: draft.team_leader_email,
                team_members: draft.team_members_emails
            };

            const res = await fetch(`/api/projects/${id}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${currentUser.token}`
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error("Failed to update project");

            showNotification({ title: "Success", message: "Project updated", type: "success" });
            fetchData(true);

        } catch (err) {
            showNotification({ title: "Error", message: err.message, type: "error" });
        }
    };

    // UPLOAD FILE
    const handleUpload = async (id, file) => {
        try {
            const formData = new FormData();
            formData.append("file", file);

            const res = await fetch(`/api/projects/${id}/upload`, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${currentUser.token}`
                },
                body: formData
            });

            if (!res.ok) throw new Error("Upload failed");

            showNotification({ title: "Success", message: "File uploaded", type: "success" });
            fetchData();

        } catch (err) {
            showNotification({ title: "Error", message: err.message, type: "error" });
        }
    };

    // HANDLE REPLY
    const handleReply = async (id, message) => {
        try {
            const res = await fetch(`/api/projects/${id}/reply`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${currentUser.token}`
                },
                body: JSON.stringify({ message })
            });

            if (res.ok) {
                showNotification({ title: "Success", message: "Reply posted", type: "success" });
                // fetchData(); // Removed to rely on Socket.io for instant update
            } else {
                const d = await res.json();
                throw new Error(d.error || "Failed to post reply");
            }
        } catch (err) {
            console.error("Reply Error:", err);
            showNotification({ title: "Error", message: err.message, type: "error" });
        }
    };


    if (!currentUser) return <div className="p-8">Please log in.</div>;

    return (
        <div className="p-8 bg-gray-50 min-h-screen font-sans">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800 tracking-tight">My Projects</h1>
                    <p className="text-gray-500 mt-1">Projects you are leading or contributing to</p>
                </div>
                {/* STATUS FILTER DROPDOWN */}
                <div className="flex items-center gap-2">
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-white border border-gray-200 text-gray-700 text-sm font-bold rounded-xl px-4 py-3 pr-10 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm transition-all cursor-pointer min-w-[160px]"
                    >
                        <option value="All">All Projects</option>
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                    </select>
                </div>

            </div>

            {loading ? (
                <div className="flex justify-center items-center h-64 text-gray-400">Loading projects...</div>
            ) : (
                <div className="space-y-6">
                    {/* SEARCH BAR */}
                    <div className="mb-2">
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

                    {projects.length === 0 ? (
                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
                            <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">📁</div>
                            <h3 className="text-xl font-semibold text-gray-800">No Projects</h3>
                            <p className="text-gray-500 mt-2">You haven't been assigned to any projects yet.</p>
                        </div>
                    ) : (
                        projects
                            .filter(p => {
                                // 1. Search Filter
                                const matchesSearch = (p.title || p.name).toLowerCase().includes(searchQuery.toLowerCase());
                                // 2. Status Filter
                                const matchesStatus = statusFilter === "All" || (p.status || "In Progress") === statusFilter;
                                return matchesSearch && matchesStatus;
                            })
                            // 3. Sort by Last Activity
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
                                    onUpdate={handleUpdate}
                                    onUpload={handleUpload}
                                    onReply={handleReply}
                                />
                            ))
                    )}

                </div>
            )}
        </div>
    );
}
