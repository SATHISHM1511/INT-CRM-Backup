import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { HelpCircle, Phone, Mail, Shuffle, Send, FileText, Download, User, MessageCircle, X, Plus, ChevronLeft, ChevronRight, Trash2, Edit2, Check } from "lucide-react";
import { useNotification } from "../../context/NotificationContext";
import { useAuth } from "../../context/AuthContext";
import { useSidebar } from "../../context/SidebarContext";
import { useSocket } from "../../context/SocketContext";
import axios from "axios";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

const HELPLINES = [
  {
    id: 1,
    title: "HR & Policy Support",
    phone: "+91 96005 63365",
    email: "nex@skandax.nexus",
    note: "For leave, salary, PF, and policy-related questions.",
  },
  {
    id: 2,
    title: "IT & Technical Support",
    phone: "+91 96005 63365",
    email: "nex@skandax.nexus",
    note: "Laptop, system access, VPN, tools issues.",
  },
  {
    id: 3,
    title: "Project / Task Support",
    phone: "+91 96005 63365",
    email: "nex@skandax.nexus",
    note: "Task clarification, project-related blockers.",
  },
  {
    id: 4,
    title: "General Help Desk",
    phone: "+91 96005 63365",
    email: "nex@skandax.nexus",
    note: "Any other internal company support queries.",
  },
];

const CATEGORIES = [
  "General",
  "Attendance Issue",
  "HR / Payroll",
  "IT / Technical",
  "Project / Task",
  "System Access",
  "Change Device - App Access",
  "Change Password",
  "Login Error / Issue",
  "Other Inquiry"
];

const FILTER_PRIORITIES = ["All", "Low", "Medium", "High", "Critical", "Complete"];

// Priority color helper
const getPriorityColor = (priority) => {
  const p = priority ? priority.toLowerCase() : "";
  switch (p) {
    case "low": return "text-green-600";
    case "medium": return "text-blue-600";
    case "high": return "text-orange-600";
    case "critical": return "text-red-600";
    case "complete": return "text-green-600";
    default: return "text-gray-600";
  }
};

const getBadgeStyle = (category) => {
  switch (category) {
    case "Attendance Issue": return "bg-orange-100 text-orange-700 border-orange-200";
    case "HR / Payroll": return "bg-purple-100 text-purple-700 border-purple-200";
    case "IT / Technical": return "bg-blue-100 text-blue-700 border-blue-200";
    case "Project / Task": return "bg-teal-100 text-teal-700 border-teal-200";
    case "System Access": return "bg-red-100 text-red-700 border-red-200";
    default: return "bg-gray-100 text-gray-700 border-gray-200";
  }
};

const randomIndex = () => Math.floor(Math.random() * HELPLINES.length);

export default function Help() {
  const { user } = useAuth();
  const socket = useSocket();
  const { showNotification } = useNotification();
  const { markAsRead } = useSidebar();
  const isAdmin = user?.role === "admin";

  // Common State
  const [index, setIndex] = useState(randomIndex());

  // Form State
  const [category, setCategory] = useState("General");
  const [subject, setSubject] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [ticket, setTicket] = useState(null);

  // Requests List State
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filterCategory, setFilterCategory] = useState("All");
  const [filterPriority, setFilterPriority] = useState("All");

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Raise Request Modal State
  const [isRaiseModalOpen, setIsRaiseModalOpen] = useState(false);

  // Reply State
  const [replyText, setReplyText] = useState({}); // Map request ID -> text
  const [sendingReply, setSendingReply] = useState({}); // Map request ID -> boolean

  // Priority Edit State
  const [isEditingPriority, setIsEditingPriority] = useState(false);
  const [tempPriority, setTempPriority] = useState("");

  // Modal State
  const [selectedRequest, setSelectedRequest] = useState(null);
  const selectedRequestRef = useRef(null);
  const discussionRef = useRef(null);

  useEffect(() => {
    selectedRequestRef.current = selectedRequest;
  }, [selectedRequest]);

  // Live object from requests list to ensure we see new replies
  const activeRequest = selectedRequest ? requests.find(r => r.id === selectedRequest.id) || selectedRequest : null;

  // Lock body scroll when modal is open
  useEffect(() => {
    if (activeRequest) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [activeRequest]);

  useEffect(() => {
    if (activeRequest && discussionRef.current) {
      // Use a small timeout to ensure the layout has updated before scrolling
      setTimeout(() => {
        if (discussionRef.current) {
          discussionRef.current.scrollTop = discussionRef.current.scrollHeight;
        }
      }, 100);
    }
  }, [activeRequest?.HelpRequestReplies, activeRequest?.id, activeRequest]);

  useEffect(() => {
    if (window.lucide) window.lucide.createIcons();
    fetchRequests();
    markAsRead('help'); // Clear red dot when visiting page
  }, [user]);

  useEffect(() => {
    if (socket) {
      const handleNewRequest = (newRequest) => {
        // Strict Company Isolation Check
        if (user.company_name && newRequest.company_name && user.company_name !== newRequest.company_name) {
          return;
        }

        if (isAdmin) {
          setRequests((prev) => {
            if (prev.find(r => r.id === newRequest.id)) return prev;
            return [{
              ...newRequest,
              last_message_at: newRequest.last_message_at || newRequest.createdAt,
              updatedAt: newRequest.updatedAt || newRequest.createdAt, // Ensure updatedAt is present for sorting
              unread_by_admin: true
            }, ...prev];
          });
          showNotification({
            title: "New Help Request",
            message: `${newRequest.employee_name} submitted a request: ${newRequest.subject}`,
            type: "info"
          });
        } else {
          if (newRequest.employee_id === user.id) {
            setRequests((prev) => {
              if (prev.find(r => r.id === newRequest.id)) return prev;
              return [{ ...newRequest, last_message_at: newRequest.createdAt, updatedAt: newRequest.updatedAt || newRequest.createdAt }, ...prev];
            });
          }
        }
      };

      const handleReply = (reply) => {
        setRequests(prev => {
          const updatedRequests = prev.map(req => {
            if (req.id === reply.request_id) {
              const existingReplies = req.HelpRequestReplies || [];
              if (existingReplies.find(r => r.id === reply.id)) return req;

              const isMe = reply.sender_email === user.email;

              // Check if currently viewing this request
              const isViewing = selectedRequestRef.current && selectedRequestRef.current.id === req.id;

              return {
                ...req,
                HelpRequestReplies: [...existingReplies, reply],
                last_message_at: reply.createdAt,
                updatedAt: reply.requestUpdatedAt || reply.createdAt, // Explicitly update to ensure order change
                unread_by_admin: !isMe && !isViewing ? true : false,
                unread_by_employee: isMe ? true : req.unread_by_employee
              };
            }
            return req;
          });

          // Move updated request to top (Robust sort)
          return [...updatedRequests].sort((a, b) => {
            const valB = new Date(b.updatedAt || b.createdAt).getTime();
            const valA = new Date(a.updatedAt || a.createdAt).getTime();
            return valB - valA;
          });
        });
      };

      const handleDeleted = (data) => {
        setRequests(prev => prev.filter(req => req.id !== data.id));
        if (selectedRequestRef.current && selectedRequestRef.current.id === data.id) {
          setSelectedRequest(null);
          showNotification({ title: "Deleted", message: "This help request was deleted by an admin", type: "info" });
        }
      };

      const handlePriorityUpdate = (data) => {
        const { requestId, updatedBy, priority, updatedAt } = data;
        if (updatedBy !== user.email) {
          setRequests(prev => {
            const updatedRequests = prev.map(req => {
              if (req.id === requestId) {
                return {
                  ...req,
                  priority: priority,
                  updatedAt: updatedAt || new Date().toISOString(), // Explicitly update to ensure order change
                  hasUpdate: true
                };
              }
              return req;
            });

            // Move updated request to top (Robust sort)
            return [...updatedRequests].sort((a, b) => {
              const valB = new Date(b.updatedAt || b.createdAt).getTime();
              const valA = new Date(a.updatedAt || a.createdAt).getTime();
              return valB - valA;
            });
          });
          // Note: Sidebar red dot is handled by SidebarContext listening for sidebar_update
        }
      };

      socket.on("new-help-request", handleNewRequest);
      socket.on("help-request-reply", handleReply);
      socket.on("help-deleted", handleDeleted);
      socket.on("help_priority_updated", handlePriorityUpdate);

      return () => {
        socket.off("new-help-request", handleNewRequest);
        socket.off("help-request-reply", handleReply);
        socket.off("help-deleted", handleDeleted);
        socket.off("help_priority_updated", handlePriorityUpdate);
      };
    }
  }, [isAdmin, socket, user.id, user.company_name]);

  const fetchRequests = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/help", {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setRequests(data);
      }
    } catch (err) {
      console.error("Failed to load requests", err);
    } finally {
      setIsLoading(false);
    }
  };

  const data = HELPLINES[index];
  const shuffleHelp = () => {
    let next = randomIndex();
    if (next === index) next = (next + 1) % HELPLINES.length;
    setIndex(next);
  };

  const submitForm = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      showNotification({ title: "Validation", message: "Please fill all fields", type: "error" });
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("category", category);
      formData.append("subject", subject);
      if (companyName) formData.append("companyName", companyName);
      formData.append("priority", priority);
      formData.append("message", message);
      if (file) formData.append("file", file);

      const res = await fetch("/api/help", {
        method: "POST",
        headers: { Authorization: `Bearer ${user.token}` },
        body: formData,
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.message || "Failed to submit");

      // INSTANT UPDATE: Add to list immediately without refresh
      const newReq = result.request;
      // Ensure structure is compatible with list view
      if (!newReq.HelpRequestReplies) newReq.HelpRequestReplies = [];

      setRequests((prev) => {
        // Prevent duplicate addition if socket also adds it or if double submit happens
        if (prev.some(r => r.id === newReq.id)) return prev;
        return [newReq, ...prev];
      });

      setTicket(newReq);
      setSubject("");
      setCompanyName("");
      setMessage("");
      setFile(null);
      setIsRaiseModalOpen(false); // Close modal on success
      showNotification({ title: "Success", message: "Help request submitted successfully!", type: "success" });

    } catch (err) {
      showNotification({ title: "Error", message: err.message, type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitReply = async (requestId) => {
    const text = replyText[requestId];
    if (!text || !text.trim()) return;

    setSendingReply(prev => ({ ...prev, [requestId]: true }));
    try {
      const token = localStorage.getItem("token");
      const res = await axios.post(`/api/help/${requestId}/reply`,
        { message: text },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      // Update local state with the new reply and the updated request timestamp
      const reply = res.data;
      setRequests(prev => prev.map(req => {
        if (req.id === requestId) {
          const existingReplies = req.HelpRequestReplies || [];
          // Avoid duplicate if socket already handled it (unlikely but safe)
          if (existingReplies.find(r => r.id === reply.id)) return req;

          return {
            ...req,
            HelpRequestReplies: [...existingReplies, reply],
            updatedAt: reply.requestUpdatedAt || reply.createdAt,
            unread_by_admin: false, // I am admin, I just replied
            unread_by_employee: true // Notify employee
          };
        }
        return req;
      }));
      setReplyText(prev => ({ ...prev, [requestId]: "" }));

    } catch (err) {
      showNotification({ title: "Error", message: err.message, type: "error" });
    } finally {
      setSendingReply(prev => ({ ...prev, [requestId]: false }));
    }
  };

  const handleDelete = async (requestId) => {
    if (!window.confirm("Are you sure you want to delete this help request?")) return;

    try {
      const token = localStorage.getItem("token");
      const res = await axios.delete(`/api/help/${requestId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
      showNotification({ title: "Deleted", message: "Help request deleted successfully", type: "success" });
      if (selectedRequest?.id === requestId) setSelectedRequest(null);
    } catch (err) {
      showNotification({
        title: "Error",
        message: err.response?.data?.message || err.message || "Operation failed",
        type: "error"
      });
    }
  };

  const handleUpdatePriority = async (requestId, newPriority) => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.put(`/api/help/${requestId}/priority`,
        { priority: newPriority },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (res.status === 200) {
        setRequests(prev => prev.map(req =>
          req.id === requestId ? { ...req, priority: newPriority, updatedAt: res.data.request?.updatedAt || new Date().toISOString() } : req
        ));
        showNotification({ title: "Updated", message: "Priority updated successfully", type: "success" });
        setIsEditingPriority(false);
      }
    } catch (err) {
      showNotification({
        title: "Error",
        message: err.response?.data?.message || err.message || "Failed to update priority",
        type: "error"
      });
    }
  };

  const filteredRequests = requests.filter(req => {
    const matchCat = filterCategory === "All" || req.category === filterCategory;
    const matchPrio = filterPriority === "All" || req.priority === filterPriority;
    return matchCat && matchPrio;
  }).sort((a, b) => {
    // Exact updated_at sorting for real-time move-to-top (Robust fallback)
    const valB = new Date(b.updatedAt || b.createdAt).getTime();
    const valA = new Date(a.updatedAt || a.createdAt).getTime();
    return valB - valA;
  });

  // Pagination Logic
  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
  const paginatedRequests = filteredRequests.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3 mb-3">
        <HelpCircle className="w-8 h-8 text-primary-600" />
        <h2 className="text-3xl font-bold text-primary-900">Help & Support</h2>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT COLUMN: RANDOM HELPLINE */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-2xl shadow-md border p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg text-primary-900 flex items-center gap-2">
                <HelpCircle className="w-5 h-5" /> Random Helpline
              </h3>
              <button
                onClick={shuffleHelp}
                className="px-3 py-1 text-xs rounded-full border hover:bg-gray-100 flex items-center gap-1"
              >
                <Shuffle className="w-3 h-3" /> Shuffle
              </button>
            </div>

            <div className="bg-primary-50 border p-4 rounded-xl">
              <p className="text-xs uppercase text-primary-500 font-semibold mb-1">{data.title}</p>
              <p className="text-sm text-primary-900 mb-3">{data.note}</p>
              <div className="space-y-2 text-sm">
                <div className="flex gap-2 items-center">
                  <Phone className="w-4 h-4 text-primary-700" />
                  <span className="font-mono">{data.phone}</span>
                </div>
                <div className="flex gap-2 items-center">
                  <Mail className="w-4 h-4 text-primary-700" />
                  <span>{data.email}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: ACTION BUTTON & INFO */}
        <div className="lg:col-span-2 flex flex-col items-end gap-4">
          {/* Raise Request Button */}
          <button
            onClick={() => setIsRaiseModalOpen(true)}
            className="px-6 py-3 bg-primary-600 text-white rounded-xl shadow-lg hover:bg-primary-700 transition-all flex items-center gap-2 font-semibold"
          >
            <Plus className="w-5 h-5" /> Raise Help Request
          </button>

          <div className="bg-blue-50 text-blue-800 p-4 rounded-xl border border-blue-100 text-sm w-full">
            <p className="font-semibold flex items-center gap-2"><HelpCircle className="w-4 h-4" /> Need assistance?</p>
            <p className="mt-1 text-blue-700">Click the button above to raise a new ticket. Our support team will get back to you shortly. For urgent issues, please call the random helpline.</p>
          </div>
        </div>

        {/* RAISE REQUEST MODAL */}
        {isRaiseModalOpen && createPortal(
          <div className="fixed inset-0 bg-black/60 z-[99999] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center p-6 border-b bg-gray-50">
                <h3 className="text-xl font-bold text-primary-900">Raise a Help Request</h3>
                <button onClick={() => setIsRaiseModalOpen(false)} className="text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded-full p-1 transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 max-h-[80vh] overflow-y-auto">
                <form onSubmit={submitForm} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold">Category</label>
                      <select
                        className="w-full mt-1 border rounded-lg p-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                      >
                        {CATEGORIES.map(cat => <option key={cat}>{cat}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold">Priority</label>
                      <select
                        className="w-full mt-1 border rounded-lg p-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                        <option value="Complete">Complete</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold">Subject</label>
                    <input
                      className="w-full mt-1 border rounded-lg p-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Enter subject"
                    />
                  </div>

                  {isAdmin && <div>
                    <label className="text-xs font-semibold">Company Name</label>
                    <input
                      className="w-full mt-1 border rounded-lg p-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Enter company name"
                    />
                  </div>}

                  <div className="mt-2">
                    <label className="text-xs font-semibold text-gray-600 flex items-center gap-1 mb-1">
                      <FileText className="w-3 h-3" /> Attachment (Optional)
                    </label>
                    <input
                      type="file"
                      onChange={(e) => setFile(e.target.files[0])}
                      className="block w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold">Message</label>
                    <textarea
                      className="w-full mt-1 border rounded-lg p-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                      rows="4"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Explain your issue…"
                    ></textarea>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-6 py-2 bg-primary-600 text-white rounded-xl flex items-center gap-2 hover:bg-primary-700 disabled:opacity-50 transition-colors shadow-sm"
                    >
                      {isSubmitting ? "Submitting..." : <><Send className="w-4 h-4" /> Submit Request</>}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
      {/* 2. REQUESTS LIST (TABLE LAYOUT) */}
      <div className="bg-white rounded-2xl shadow-md border min-h-[400px] w-full mt-6 overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between p-6 pb-4 border-b gap-4">
          <h3 className="text-xl font-bold text-primary-900 flex items-center gap-2">
            {isAdmin ? "Company Requests" : "My Requests"}
            <span className="text-xs font-normal bg-gray-100 px-2 py-1 rounded-full text-gray-500">{filteredRequests.length}</span>
          </h3>

          <div className="flex gap-3">
            <div className="relative">
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="appearance-none bg-white border border-gray-300 text-gray-700 py-1.5 pl-3 pr-8 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer hover:border-primary-400 transition-colors"
              >
                <option value="All">Category: All</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" /></svg>
              </div>
            </div>

            <div className="relative">
              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                className="appearance-none bg-white border border-gray-300 text-gray-700 py-1.5 pl-3 pr-8 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer hover:border-primary-400 transition-colors"
              >
                <option value="All">Priority: All</option>
                {FILTER_PRIORITIES.filter(p => p !== "All").map(p => <option key={p} value={p}>{p}</option>)}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" /></svg>
              </div>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-10 text-gray-500">Loading requests...</div>
        ) : filteredRequests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <HelpCircle className="w-12 h-12 mb-2 opacity-20" />
            <p>No requests found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-xs font-semibold text-gray-500 uppercase bg-gray-50 border-b">
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Subject</th>
                  <th className="px-6 py-4">Message</th>
                  <th className="px-6 py-4 text-center">Attachment</th>
                  <th className="px-6 py-4 text-center">Category</th>
                  <th className="px-6 py-4 text-center">Priority</th>
                  <th className="px-6 py-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedRequests.map((req) => {
                  const empName = req.employee_name || req.Employee?.employee_name || `User #${req.employee_id}`;
                  const empEmail = req.email || req.Employee?.email || "No Email";
                  const profileImg = req.user_photo || null; // Ensure backend sends this or fetch separately? Assuming 'req.Employee' has it.

                  const rowBlinkClass = (req.unread_by_admin || req.hasUpdate) ? "animate-pulse border-l-4 border-red-500 bg-red-50 shadow-md ring-1 ring-red-200" : "";

                  return (
                    <tr key={req.id} className={`hover:bg-gray-50 transition-colors bg-white ${rowBlinkClass}`}>
                      {/* Name Column */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {profileImg ? (
                            <img src={`${import.meta.env.VITE_CRM_BACKEND_URL}${profileImg}?v=${new Date(req.updatedAt).getTime()}`} alt={empName} className="w-10 h-10 rounded-full object-cover shadow-sm" onError={(e) => e.target.style.display = 'none'} />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold overflow-hidden shadow-sm">
                              <User className="w-5 h-5" />
                            </div>
                          )}
                          <div>
                            <p className="font-bold text-gray-900 text-sm">{empName}</p>
                            <p className="text-xs text-gray-500">{empEmail}</p>
                          </div>
                        </div>
                      </td>

                      {/* Subject */}
                      <td className="px-6 py-4 text-sm font-medium text-gray-800">
                        {req.subject}
                      </td>

                      {/* Message Preview */}
                      <td className="px-6 py-4 text-sm text-gray-600 max-w-xs">
                        <div className="line-clamp-2" title={req.message}>
                          {req.message}
                        </div>
                      </td>

                      {/* Attachment */}
                      <td className="px-6 py-4 text-center">
                        {req.attachmentPath ? (
                          <div className="flex flex-col items-center gap-1">
                            <FileText className="w-4 h-4 text-gray-400" />
                            <span className="text-[10px] text-primary-600 font-medium cursor-default">View in Popup</span>
                          </div>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>

                      {/* Category */}
                      <td className="px-6 py-4 text-center">
                        <span className={`px-2 py-1 rounded-full text-xs font-semibold border shadow-sm ${getBadgeStyle(req.category)}`}>
                          {req.category}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span className={`px-2 py-1 rounded text-xs font-bold border border-transparent ${req.priority === "Critical" ? "bg-red-100 text-red-600" :
                          req.priority === "High" ? "bg-orange-100 text-orange-600" :
                            req.priority === "Medium" ? "bg-blue-100 text-blue-600" :
                              req.priority === "Low" ? "bg-gray-100 text-gray-600" :
                                (req.priority && req.priority.toLowerCase() === "complete") ? "bg-green-100 text-green-600 font-semibold" :
                                  "bg-gray-100 text-gray-600"
                          }`}>
                          {req.priority || 'Medium'}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="px-6 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={async () => {
                              setSelectedRequest(req);
                              // Clear unread, hasUpdate, and isUpdated on open
                              setRequests(prev => prev.map(r => r.id === req.id ? { ...r, unread_by_admin: false, hasUpdate: false, isUpdated: false } : r));
                              markAsRead('help'); // Clear sidebar red dot
                              try {
                                const token = localStorage.getItem("token");
                                await axios.patch(`/api/help/${req.id}/mark-read`, {}, {
                                  headers: { Authorization: `Bearer ${token}` }
                                });
                              } catch (err) {
                                console.error("Failed to mark read", err);
                              }
                            }}
                            className="px-4 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-medium rounded-lg shadow-sm transition-colors"
                          >
                            View
                          </button>
                          <button
                            onClick={() => handleDelete(req.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete Request"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {/* Pagination Controls */}
      {filteredRequests.length > itemsPerPage && (
        <div className="flex items-center justify-between p-4 border-t bg-gray-50">
          <div className="text-sm text-gray-500">
            Showing <span className="font-medium">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-medium">{Math.min(currentPage * itemsPerPage, filteredRequests.length)}</span> of <span className="font-medium">{filteredRequests.length}</span> results
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="p-2 border rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium text-gray-700">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="p-2 border rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      {/* VIEW DETAILS POPUP */}
      {
        activeRequest && createPortal(
          <div className="fixed inset-0 bg-black/55 z-[99999] flex items-center justify-center backdrop-blur-sm">
            {/* Overlay Click Handler */}
            <div
              className="absolute inset-0 cursor-pointer"
              onClick={() => setSelectedRequest(null)}
            />

            {/* Modal Container - STRICT SIZE ENFORCEMENT */}
            <div
              className="bg-white w-[750px] max-w-[95%] rounded-2xl shadow-2xl flex flex-col overflow-hidden relative animate-in fade-in zoom-in-95 duration-200 m-0"
              style={{ height: '92vh' }} // Inline style to force height
            >

              {/* 1. Header (Fixed) */}
              <div className="flex-none bg-gray-50 px-5 py-4 border-b flex justify-between items-start">
                <div className="flex items-center gap-4">
                  {activeRequest.user_photo ? (
                    <img src={`${import.meta.env.VITE_CRM_BACKEND_URL}${activeRequest.user_photo}?v=${new Date(activeRequest.updatedAt).getTime()}`} alt="Avatar" className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-md" />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold text-lg shadow-md border-2 border-white">
                      <User className="w-6 h-6" />
                    </div>
                  )}
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">{activeRequest.employee_name || activeRequest.Employee?.employee_name || 'User'}</h3>
                    <p className="text-xs text-gray-500 mb-1.5">{activeRequest.email || activeRequest.Employee?.email}</p>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getBadgeStyle(activeRequest.category)}`}>{activeRequest.category}</span>

                      {/* Priority Badge */}
                      {isEditingPriority ? (
                        <div className="flex items-center gap-1 animate-in slide-in-from-left-2 duration-200">
                          <select
                            value={tempPriority}
                            onChange={(e) => setTempPriority(e.target.value)}
                            className="text-[10px] font-semibold border rounded px-1 py-0.5 focus:ring-1 focus:ring-primary-500 outline-none bg-white shadow-sm"
                          >
                            {["Low", "Medium", "High", "Critical", "Complete"].map(p => (
                              <option key={p} value={p}>{p}</option>
                            ))}
                          </select>
                          <button
                            onClick={() => handleUpdatePriority(activeRequest.id, tempPriority)}
                            className="p-1 hover:bg-green-100 text-green-600 rounded transition-colors"
                            title="Save"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => setIsEditingPriority(false)}
                            className="p-1 hover:bg-red-100 text-red-600 rounded transition-colors"
                            title="Cancel"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 group">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-all ${activeRequest.priority === 'Critical' ? 'bg-red-50 text-red-700 border-red-200' :
                            activeRequest.priority === 'High' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                              activeRequest.priority === 'Medium' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                (activeRequest.priority && activeRequest.priority.toLowerCase() === 'complete') ? 'bg-green-100 text-green-600 border-green-200' :
                                  'bg-gray-50 text-gray-600 border-gray-200'
                            }`}>
                            {activeRequest.priority}
                          </span>
                          <button
                            onClick={() => {
                              setIsEditingPriority(true);
                              setTempPriority(activeRequest.priority);
                            }}
                            className="p-1 hover:bg-gray-200 text-gray-400 hover:text-gray-600 rounded transition-all active:scale-90"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <button onClick={() => setSelectedRequest(null)} className="text-gray-400 hover:text-gray-600 rounded-full p-2 hover:bg-gray-200 transition-all active:scale-95">
                  <span className="sr-only">Close</span>
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>

              {/* 2. Ticket Details (Fixed / Semi-Fixed) */}
              <div className="flex-none px-5 py-3 border-b bg-white">
                <div className="bg-white border rounded-xl p-3 shadow-sm">
                  <h4 className="font-bold text-base text-gray-900 mb-1">{activeRequest.subject}</h4>
                  {/* Max height for message description to ensure it doesn't dominate the modal */}
                  <div className="max-h-[100px] overflow-y-auto pr-2 custom-scrollbar">
                    <p className="text-gray-700 whitespace-pre-wrap leading-relaxed text-sm">{activeRequest.message}</p>
                  </div>

                  <div className="mt-2 pt-2 border-t flex flex-wrap justify-between items-center gap-4">
                    <div className="text-[10px] text-gray-400 font-mono">
                      Raised on: {formatUserTimezone(activeRequest.createdAt).replace(',', ' •').toUpperCase()}
                    </div>
                    {activeRequest.attachmentPath && (
                      <a href={activeRequest.attachmentPath} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-2 py-1 bg-primary-50 text-primary-700 rounded-lg text-[10px] font-medium hover:bg-primary-100 transition">
                        <Download className="w-3 h-3" /> View Attachment
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Discussion Title */}
              <div className="flex-none px-6 py-2 bg-white sticky top-0 z-10">
                <h5 className="text-xs font-bold text-gray-700 flex items-center gap-2 uppercase tracking-wider">
                  <MessageCircle className="w-3 h-3" /> Discussion
                </h5>
              </div>

              {/* 3. Discussion Area (Scrollable) */}
              <div
                ref={discussionRef}
                className="flex-1 overflow-y-auto px-6 space-y-3 bg-white custom-scrollbar min-h-0"
                style={{ scrollBehavior: 'smooth' }}
              >
                <div className="pb-4">
                  {activeRequest.HelpRequestReplies && activeRequest.HelpRequestReplies.length > 0 ? (
                    [...activeRequest.HelpRequestReplies]
                      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
                      .map((reply) => {
                        const isMe = reply.sender_email === user.email;
                        const messageTime = formatUserTimezone(reply.createdAt).replace(',', ' •').toUpperCase();

                        return (
                          <div key={reply.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} mb-3`}>
                            <div className={`max-w-[75%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                              <div className={`px-4 py-2 text-sm shadow-sm ${isMe
                                ? 'bg-primary-600 text-white rounded-2xl rounded-tr-none'
                                : 'bg-gray-100 text-gray-800 rounded-2xl rounded-tl-none'
                                }`}>
                                <p className="whitespace-pre-wrap leading-relaxed">{reply.message}</p>
                              </div>
                              <div className="mt-1 flex items-center gap-1 text-[10px] text-gray-400 font-medium px-1">
                                {!isMe && <span className="text-gray-500 font-bold mr-1">{reply.sender_name}</span>}
                                <span>{messageTime}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                  ) : (
                    <div className="text-center py-6 bg-gray-50 rounded-xl border border-dashed border-gray-200 mt-2">
                      <p className="text-xs text-gray-400 italic">No messages yet. Start a discussion.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* 4. Footer Input (Fixed) */}
              <div className="flex-none p-4 bg-white border-t rounded-b-2xl">
                <div className="relative flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Type a reply..."
                    className="flex-1 w-full border border-gray-300 rounded-full pl-4 pr-10 py-2.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none shadow-sm transition-all"
                    value={replyText[activeRequest.id] || ""}
                    onChange={(e) => setReplyText(prev => ({ ...prev, [activeRequest.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        submitReply(activeRequest.id);
                      }
                    }}
                  />
                  <button
                    onClick={() => submitReply(activeRequest.id)}
                    disabled={sendingReply[activeRequest.id] || !replyText[activeRequest.id]?.trim()}
                    className="absolute right-2 top-1.5 bottom-1.5 aspect-square bg-primary-600 text-white rounded-full hover:bg-primary-700 disabled:opacity-50 disabled:hover:bg-gray-400 transition-all flex items-center justify-center shadow-md active:scale-95"
                  >
                    {sendingReply[activeRequest.id] ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Send className="w-4 h-4 ml-0.5" />}
                  </button>
                </div>
              </div>

            </div>
          </div>,
          document.body
        )
      }
    </div>
  );
}
