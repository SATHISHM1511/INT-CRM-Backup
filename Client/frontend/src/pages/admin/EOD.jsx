import React, { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import io from "socket.io-client";
import { useAuth } from "../../context/AuthContext";
import AdminTextReports from "./AdminTextReports";
import JSZip from "jszip";
import { 
  Download, 
  Trash2, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  FileArchive, 
  Maximize2,
  Calendar,
  Mail,
  User as UserIcon,
  Trash,
  ZoomIn,
  ZoomOut,
  Search,
  Users
} from "lucide-react";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

export default function AdminEOD() {
  const [reports, setReports] = useState([]); // Legacy Text Reports
  const [stats, setStats] = useState(null);   // New Monitoring Stats
  const [employeesWithPhotos, setEmployeesWithPhotos] = useState([]);
  const [activeTab, setActiveTab] = useState("dashboard"); // 'dashboard' | 'reports'
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [emailSettingLoading, setEmailSettingLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all"); // 'all' | 'admin' | 'employee'
  const [isUncapturedModalOpen, setIsUncapturedModalOpen] = useState(false);

  // Full Screen Viewer State
  const [viewer, setViewer] = useState({
    isOpen: false,
    user: null,
    screenshots: [],
    currentIndex: 0,
    zoom: 1
  });

  const { user } = useAuth();

  // Helper to get token
  const getToken = () => {
    const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
    if (!storedUser) return null;
    return JSON.parse(storedUser).token;
  };

  // 1. Fetch Text Reports (Legacy)
  const fetchReports = async () => {
    const token = getToken();
    if (!token) return;
    try {
      const res = await fetch("/api/eod", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setReports(data);
      }
    } catch (err) {
      console.error("Failed to fetch EOD reports", err);
    }
  };

  // 2. Fetch Monitoring Stats (New) + Employees (for photos)
  const fetchStats = async (showLoading = true) => {
    const token = getToken();
    if (!token) return;
    if (showLoading) setLoading(true);
    try {
      // Parallel fetch for stats and employees
      const [statsRes, empRes] = await Promise.all([
        fetch(`/api/eod/admin/stats?date=${selectedDate}`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch("/api/employees", {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      if (statsRes.ok && empRes.ok) {
        const statsData = await statsRes.json();
        const empData = await empRes.json();

        // Merge photos and roles into stats data
        const enrichedEmployees = statsData.employees.map(emp => {
          const empProfile = empData.find(e => e.employee_id === emp.employee_id);
          return {
            ...emp,
            photo: emp.photo || (empProfile ? empProfile.photo : null),
            role: emp.role || (empProfile ? (empProfile.role?.toLowerCase() === 'admin' ? 'admin' : 'employee') : 'employee')
          };
        });

        setStats({ ...statsData, employees: enrichedEmployees });
      }
    } catch (err) {
      console.error("Failed to fetch EOD stats", err);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  // Fetch Email Setting
  const fetchEmailSetting = async () => {
    const token = getToken();
    if (!token) return;
    try {
      const res = await fetch("/api/eod/admin/email-setting", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEmailEnabled(data.crm_email_enabled);
      }
    } catch (err) {
      console.error("Failed to fetch EOD email setting", err);
    }
  };

  const toggleEmailSetting = async () => {
    const token = getToken();
    if (!token) return;
    setEmailSettingLoading(true);
    try {
      const res = await fetch("/api/eod/admin/email-setting", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ enabled: !emailEnabled })
      });
      if (res.ok) {
        const data = await res.json();
        setEmailEnabled(data.crm_email_enabled);
      }
    } catch (err) {
      console.error("Failed to toggle EOD email setting", err);
    } finally {
      setEmailSettingLoading(false);
    }
  };

  // Initial Data Load
  useEffect(() => {
    fetchReports();
    fetchStats(true);
    fetchEmailSetting();
  }, [selectedDate]);

  // Background Auto-Refresh (Polling every 10 seconds)
  useEffect(() => {
    const intervalId = setInterval(() => {
      fetchStats(false); // Background update
    }, 10000);

    return () => clearInterval(intervalId);
  }, [selectedDate]);

  // Real-time Socket Updates
  useEffect(() => {
    if (user && user.role === 'admin') {
      const socket = io(import.meta.env.VITE_CRM_BACKEND_URL, {
        query: { role: user.role, email: user.email, id: user.id }
      });

      socket.on("connect", () => {
        console.log("✅ EOD Socket Connected");
      });

      socket.on("eod:screenshotCaptured", (data) => {
        // Update State Dynamically
        setStats(prev => {
          if (!prev) return prev;
          const eventDate = new Date(data.captured_at).toISOString().split('T')[0];
          if (eventDate !== selectedDate) return prev;

          const updatedEmployees = prev.employees.map(emp => {
            if (emp.employee_id === parseInt(data.employee_id)) {
              return {
                ...emp,
                captured_screenshots: [...(emp.captured_screenshots || []), {
                  id: data.id || Date.now(),
                  image_url: data.image_url,
                  captured_at: data.captured_at
                }]
              };
            }
            return emp;
          });

          return { ...prev, employees: updatedEmployees };
        });
      });

      return () => {
        socket.disconnect();
      };
    }
  }, [user, selectedDate]);

  // Delete Screenshot Function
  const handleDeleteScreenshot = async (screenshotId, employeeId) => {
    if (!window.confirm("Are you sure you want to delete this screenshot? This action cannot be undone.")) return;

    const token = getToken();
    try {
      const res = await fetch(`/api/eod/screenshot/${screenshotId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        setStats(prev => {
          if (!prev) return prev;
          const updatedEmployees = prev.employees.map(emp => {
            if (emp.employee_id === employeeId) {
              return {
                ...emp,
                captured_screenshots: emp.captured_screenshots.filter(s => s.id !== screenshotId)
              };
            }
            return emp;
          });
          return { ...prev, employees: updatedEmployees };
        });

        // If viewer is open and deleting current image, handle it
        if (viewer.isOpen && viewer.user && viewer.user.employee_id === employeeId) {
          const updatedShots = viewer.screenshots.filter(s => s.id !== screenshotId);
          if (updatedShots.length === 0) {
            closeViewer();
          } else {
            const nextIndex = Math.min(viewer.currentIndex, updatedShots.length - 1);
            setViewer(v => ({ ...v, screenshots: updatedShots, currentIndex: nextIndex }));
          }
        }
      } else {
        alert("Failed to delete screenshot");
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting screenshot");
    }
  };

  // ZIP Download for User
  const handleDownloadUserZip = async (emp) => {
    if (!emp.captured_screenshots || emp.captured_screenshots.length === 0) {
      alert("No screenshots to download");
      return;
    }

    const zip = new JSZip();
    const folderName = `${emp.employee_name}_${selectedDate}`.replace(/[\/\s:]/g, '_');
    const folder = zip.folder(folderName);
    
    setLoading(true);
    try {
      const fetchPromises = emp.captured_screenshots.map(async (shot, idx) => {
        const url = `${import.meta.env.VITE_CRM_BACKEND_URL}${shot.image_url}`;
        const res = await fetch(url);
        const blob = await res.blob();
        const ext = shot.image_url.split('.').pop();
        const timestamp = new Date(shot.captured_at).toLocaleTimeString().replace(/[:\s]/g, '_');
        folder.file(`${idx + 1}_${timestamp}.${ext}`, blob);
      });

      await Promise.all(fetchPromises);
      const content = await zip.generateAsync({ type: "blob" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(content);
      link.download = `${folderName}.zip`;
      link.click();
    } catch (err) {
      console.error("ZIP Generation Error:", err);
      alert("Failed to generate ZIP");
    } finally {
      setLoading(false);
    }
  };

  // Single Image Download
  const handleDownloadSingle = async (shot, userName) => {
    try {
      const url = `${import.meta.env.VITE_CRM_BACKEND_URL}${shot.image_url}`;
      const res = await fetch(url);
      const blob = await res.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      const timestamp = new Date(shot.captured_at).toISOString().replace(/[:.]/g, '-');
      link.download = `${userName}_${timestamp}.${shot.image_url.split('.').pop()}`;
      link.click();
    } catch (err) {
      console.error("Download error:", err);
    }
  };

  // Viewer Helpers
  const openViewer = (emp, index = 0) => {
    setViewer({
      isOpen: true,
      user: emp,
      screenshots: [...emp.captured_screenshots].sort((a, b) => new Date(a.captured_at) - new Date(b.captured_at)),
      currentIndex: index,
      zoom: 1
    });
  };

  const closeViewer = () => {
    setViewer({ isOpen: false, user: null, screenshots: [], currentIndex: 0, zoom: 1 });
  };

  const nextImage = () => {
    setViewer(v => ({
      ...v,
      currentIndex: (v.currentIndex + 1) % v.screenshots.length,
      zoom: 1
    }));
  };

  const prevImage = () => {
    setViewer(v => ({
      ...v,
      currentIndex: (v.currentIndex - 1 + v.screenshots.length) % v.screenshots.length,
      zoom: 1
    }));
  };

  const zoomIn = () => {
    setViewer(v => ({ ...v, zoom: Math.min(v.zoom + 0.25, 3) }));
  };

  const zoomOut = () => {
    setViewer(v => ({ ...v, zoom: Math.max(v.zoom - 0.25, 0.5) }));
  };

  // Keyboard & UI Behavior Enhancement
  useEffect(() => {
    if (viewer.isOpen) {
      document.body.style.overflow = 'hidden';
      // Ensure app header/sidebar don't overlap (stacking context fix)
      const header = document.querySelector('.dark-header');
      const sidebar = document.querySelector('.dark-sidebar');
      if (header) header.style.zIndex = '0';
      if (sidebar) sidebar.style.zIndex = '0';

      const handleKeyDown = (e) => {
        if (e.key === "ArrowRight") nextImage();
        if (e.key === "ArrowLeft") prevImage();
        if (e.key === "Escape") closeViewer();
      };
      window.addEventListener("keydown", handleKeyDown);

      // Scroll active thumbnail into view
      setTimeout(() => {
         const activeThumb = document.getElementById(`thumb-${viewer.currentIndex}`);
         if (activeThumb) {
           activeThumb.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
         }
      }, 100);

      return () => {
        window.removeEventListener("keydown", handleKeyDown);
        if (header) header.style.zIndex = '20';
        if (sidebar) sidebar.style.zIndex = '50';
        document.body.style.overflow = 'unset';
      };
    }
  }, [viewer.isOpen, viewer.currentIndex]);

  return (
    <div className="bg-[#f4f7fe] dark:bg-transparent min-h-screen p-4 md:p-8 space-y-8 font-sans transition-colors duration-300">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-center bg-white dark:bg-card p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 transition-all hover:shadow-md">
        <div className="flex items-center gap-4">
          <div className="bg-blue-600 p-3 rounded-xl shadow-blue-200 shadow-lg">
            <Maximize2 className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#1B2559] dark:text-white">EOD Monitoring System</h1>
            <p className="text-gray-400 font-medium">Visual End of Day tracking & analytics</p>
          </div>
        </div>

        <div className="flex items-center gap-4 mt-6 md:mt-0">
          <div className="bg-[#f4f7fe] dark:bg-gray-800/50 p-1.5 rounded-xl flex border border-gray-100 dark:border-gray-700">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all duration-300 ${activeTab === "dashboard" ? "bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm" : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"}`}
            >
              Dashboard
            </button>
            <button
              onClick={() => setActiveTab("reports")}
              className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all duration-300 ${activeTab === "reports" ? "bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm" : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"}`}
            >
              Text Reports
            </button>
          </div>
        </div>
      </div>

      {activeTab === "dashboard" && (
        <div className="space-y-8">
          {/* Row 1: Date & Email Settings */}
          <div className="flex flex-col md:flex-row justify-between items-center gap-6 bg-white dark:bg-card p-5 rounded-2xl shadow-sm border border-gray-50 dark:border-gray-800 transition-all hover:shadow-md">
            <div className="flex flex-col w-full md:w-auto">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                <Calendar className="w-3 h-3" /> Select View Date
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-[#f4f7fe] dark:bg-gray-800 dark:text-white border-none rounded-xl px-5 py-3 text-sm font-bold text-[#1B2559] focus:ring-2 focus:ring-blue-500 w-full outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-4 bg-[#f4f7fe]/50 dark:bg-gray-800/30 px-6 py-3 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
              <div className="flex flex-col">
                <span className="text-sm font-bold text-[#1B2559] dark:text-white">EOD Email Daily Report</span>
                <span className="text-[10px] items-center flex gap-1 font-semibold text-gray-400 uppercase tracking-tighter">
                  <Mail className="w-2.5 h-2.5" /> Toggle status
                </span>
              </div>
              <button
                type="button"
                onClick={toggleEmailSetting}
                disabled={emailSettingLoading}
                className={`${emailEnabled ? 'bg-blue-600' : 'bg-gray-300'} relative inline-flex h-7 w-12 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${emailSettingLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span className={`${emailEnabled ? 'translate-x-5' : 'translate-x-0'} pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out`} />
              </button>
            </div>
          </div>

          {/* Row 2: Search & Stats controls */}
          <div className="flex flex-wrap items-center gap-6 bg-white dark:bg-card p-5 rounded-2xl shadow-sm border border-gray-50 dark:border-gray-800 transition-all hover:shadow-md">
            {/* SEARCH BAR */}
            <div className="flex flex-col w-full md:w-64">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                <Search className="w-3 h-3" /> Search User
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-[#f4f7fe] dark:bg-gray-800 dark:text-white border-none rounded-xl px-5 py-3 text-sm font-bold text-[#1B2559] focus:ring-2 focus:ring-blue-500 w-full outline-none"
                />
              </div>
            </div>

            {/* COUNT BOXES (Horizontal Format) */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setRoleFilter(roleFilter === "admin" ? "all" : "admin")}
                className={`${roleFilter === "admin" ? "bg-green-100 ring-2 ring-green-500 shadow-lg" : "bg-green-50"} dark:bg-green-900/20 px-4 py-3 rounded-xl border border-green-100 dark:border-green-900/50 flex items-center gap-2 min-w-[100px] justify-center shadow-sm transition-all hover:scale-105 active:scale-95`}
              >
                <span className="text-xs font-black text-green-600 uppercase tracking-widest">ADMIN</span>
                <span className="text-xl font-black text-green-700 dark:text-green-400">
                  {stats?.employees?.filter(e => e.role === 'admin' && e.captured_screenshots?.length > 0).length || 0}
                </span>
              </button>
              <button
                onClick={() => setRoleFilter(roleFilter === "employee" ? "all" : "employee")}
                className={`${roleFilter === "employee" ? "bg-blue-100 ring-2 ring-blue-500 shadow-lg" : "bg-blue-50"} dark:bg-blue-900/20 px-4 py-3 rounded-xl border border-blue-100 dark:border-blue-900/50 flex items-center gap-2 min-w-[100px] justify-center shadow-sm transition-all hover:scale-105 active:scale-95`}
              >
                <span className="text-xs font-black text-blue-600 uppercase tracking-widest">EMPLOYEE</span>
                <span className="text-xl font-black text-blue-700 dark:text-blue-400">
                  {stats?.employees?.filter(e => e.role === 'employee' && e.captured_screenshots?.length > 0).length || 0}
                </span>
              </button>
              {roleFilter !== "all" && (
                <button 
                  onClick={() => setRoleFilter("all")}
                  className="text-[10px] font-black text-gray-400 hover:text-blue-600 uppercase tracking-tighter transition-colors"
                >
                  Clear Filter
                </button>
              )}
            </div>

            {/* UNCAPTURED BUTTON */}
            <button
              onClick={() => setIsUncapturedModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-lg shadow-blue-200 dark:shadow-none transition-all flex items-center gap-2 shrink-0 ml-auto"
            >
              <Users className="w-4 h-4" />
              <span className="hidden lg:inline">Uncaptured Peoples</span>
              <span className="lg:hidden">Missing</span>
            </button>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-32 space-y-4">
              <div className="relative w-16 h-16">
                <div className="absolute top-0 left-0 w-full h-full border-4 border-blue-100 rounded-full"></div>
                <div className="absolute top-0 left-0 w-full h-full border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              </div>
              <p className="text-gray-400 font-bold text-sm uppercase tracking-widest animate-pulse">Synchronizing Data...</p>
            </div>
          ) : stats && stats.employees ? (
            <div className="grid grid-cols-1 gap-8">
              {stats.employees.filter(emp => 
                (emp.captured_screenshots?.length || 0) > 0 && 
                emp.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) &&
                (roleFilter === "all" || emp.role === roleFilter)
              ).length > 0 ? (
                stats.employees
                  .filter(emp => 
                    (emp.captured_screenshots?.length || 0) > 0 && 
                    emp.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) &&
                    (roleFilter === "all" || emp.role === roleFilter)
                  )
                  .map((emp) => (
                  <div key={emp.employee_id} className="bg-white dark:bg-card rounded-[30px] shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden transition-transform duration-300 hover:shadow-xl hover:shadow-blue-500/5 group">
                    {/* User Profile Header */}
                    <div className="px-5 py-4 md:px-8 md:py-6 bg-[#e0f2f1] dark:bg-blue-900/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#b2dfdb]/50 dark:border-blue-900/30 relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 dark:bg-blue-900/10 rounded-full -mr-32 -mt-32 blur-3xl"></div>
                      <div className="flex items-center gap-5 relative z-10">
                        <div className="relative">
                          {emp.photo ? (
                            <img src={emp.photo} alt={emp.employee_name} className="w-14 h-14 rounded-2xl object-cover ring-4 ring-white dark:ring-gray-700 shadow-md shadow-gray-200 dark:shadow-none" />
                          ) : (
                            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-gray-700 flex items-center justify-center ring-4 ring-white dark:ring-gray-700 shadow-md shadow-gray-200 dark:shadow-none">
                              <UserIcon className="w-7 h-7 text-gray-400" />
                            </div>
                          )}
                          <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 border-2 border-white dark:border-gray-800 rounded-full"></div>
                        </div>
                        <div>
                          <h3 className="text-xl font-extrabold text-[#1B2559] dark:text-white tracking-tight">{emp.employee_name}</h3>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="px-3 py-0.5 bg-white/60 dark:bg-gray-800/60 text-[10px] font-bold text-teal-700 dark:text-teal-400 uppercase tracking-widest rounded-full border border-teal-100 dark:border-teal-900/50">
                              {emp.captured_screenshots?.length || 0} Captures
                            </span>
                            <span className="text-xs text-teal-600/70 dark:text-teal-400/70 font-bold uppercase tracking-tighter">
                              {formatDateOnly(selectedDate, 'DD-MM-YYYY')}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDownloadUserZip(emp)}
                        className="w-full sm:w-auto flex items-center justify-center gap-2.5 bg-white dark:bg-gray-700 px-5 py-2.5 rounded-xl text-teal-700 dark:text-teal-400 font-bold text-sm shadow-sm hover:bg-teal-600 dark:hover:bg-teal-600 hover:text-white dark:hover:text-white transition-all duration-300 relative z-10 border border-teal-100 dark:border-teal-900"
                      >
                        <FileArchive className="w-4 h-4" />
                        Download zip
                      </button>
                    </div>

                    {/* Screenshots Strip */}
                    <div className="p-8 bg-[#f9fafc] dark:bg-black/20">
                      {emp.captured_screenshots?.length > 0 ? (
                        <div className="flex items-center gap-4">
                          <div className="flex-1 overflow-x-auto pb-4 scrollbar-hide">
                            <div className="flex gap-6 min-w-max px-2">
                              {[...emp.captured_screenshots].sort((a, b) => new Date(a.captured_at) - new Date(b.captured_at)).map((shot, idx) => (
                                <div 
                                  key={idx} 
                                  onClick={() => openViewer(emp, idx)}
                                  className="group/item relative w-48 aspect-video bg-white dark:bg-gray-800 rounded-2xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-700 cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg ring-offset-4 dark:ring-offset-gray-900 hover:ring-2 hover:ring-blue-500"
                                >
                                  <img
                                    src={`${import.meta.env.VITE_CRM_BACKEND_URL}${shot.image_url}`}
                                    alt="Capture"
                                    className="w-full h-full object-cover"
                                    onError={(e) => { e.target.src = 'https://via.placeholder.com/400?text=Load+Error'; }}
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover/item:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
                                    <span className="text-[10px] text-white font-bold tracking-widest">
                                      {formatTimeOnly(shot.captured_at)}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                          <button
                             onClick={() => openViewer(emp, 0)}
                             className="flex flex-col items-center justify-center bg-blue-600 text-white w-20 h-20 rounded-2xl shadow-xl shadow-blue-200/50 dark:shadow-blue-500/20 hover:bg-blue-700 hover:shadow-blue-300 transition-all duration-300 shrink-0 group-hover:translate-x-[-8px]"
                          >
                             <Maximize2 className="w-6 h-6 mb-1" />
                             <span className="text-[10px] font-black uppercase">View</span>
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center py-12 bg-white dark:bg-card rounded-3xl border-2 border-dashed border-gray-100 dark:border-gray-800">
                          <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-2xl mb-4">
                            <Maximize2 className="w-8 h-8 text-gray-300" />
                          </div>
                          <p className="text-gray-400 font-bold text-sm uppercase tracking-widest italic">No activity recorded for this timeline</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-20 bg-white dark:bg-card rounded-[40px] border border-gray-100 dark:border-gray-800 shadow-sm border-dashed">
                  <div className="w-20 h-20 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Calendar className="w-10 h-10 text-gray-200" />
                  </div>
                  <h3 className="text-xl font-extrabold text-[#1B2559] dark:text-white">Data Void Encountered</h3>
                  <p className="text-gray-400 font-medium max-w-xs mx-auto mt-2">No monitoring data was synchronized for the selected date transition.</p>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {activeTab === "reports" && <AdminTextReports reports={reports} />}

      {/* FULL SCREEN VIEWER OVERLAY */}
      {viewer.isOpen && createPortal(
        <div 
          className="fixed inset-0 bg-[#0b0c10] flex flex-col animate-in fade-in zoom-in-95 duration-300"
          style={{ zIndex: 1000000, top: 0, left: 0, right: 0, bottom: 0 }}
        >
          {/* Top Bar Navigation */}
          <div className="h-20 min-h-[80px] px-4 md:px-8 flex items-center justify-between bg-black/60 backdrop-blur-md border-b border-white/5 relative z-20">
            {/* User Info (Left) */}
            <div className="flex items-center gap-3 md:gap-4 min-w-0 flex-shrink-0">
              <div className="relative">
                {viewer.user?.photo ? (
                  <img src={viewer.user.photo} alt={viewer.user.employee_name} className="w-8 h-8 md:w-10 md:h-10 rounded-lg md:rounded-xl object-cover border border-white/20" />
                ) : (
                  <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg md:rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
                    <UserIcon className="text-white/40 w-4 h-4 md:w-5 md:h-5" />
                  </div>
                )}
              </div>
              <div className="flex flex-col min-w-0">
                 <h4 className="text-white font-bold text-[10px] sm:text-xs md:text-base leading-tight uppercase tracking-tight truncate max-w-[100px] md:max-w-none">{viewer.user?.employee_name}</h4>
                 <div className="flex items-center gap-1 md:gap-2 mt-0.5">
                    <div className="w-1 h-1 md:w-1.5 md:h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                    <span className="text-white/40 text-[6px] sm:text-[7px] md:text-[9px] font-black uppercase tracking-[0.1em]">Active Viewer</span>
                 </div>
              </div>
            </div>

            {/* Date Time (Center) */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none text-center z-10">
              <span className="text-white font-black text-sm md:text-xl tracking-tight uppercase leading-none whitespace-nowrap">
                {viewer.screenshots[viewer.currentIndex] ? formatUserTimezone(viewer.screenshots[viewer.currentIndex].captured_at, 'h:mm:ss A') : "--:--:--"}
              </span>
              <span className="text-blue-400 text-[8px] md:text-[10px] font-black uppercase tracking-[0.3em] mt-1 md:mt-1.5 whitespace-nowrap">
                {formatDateOnly(selectedDate, 'DD:MM:YYYY')}
              </span>
            </div>

            {/* Toolbar (Right) */}
            <div className="flex items-center gap-1.5 md:gap-3 relative z-20">
               <div className="flex items-center bg-white/5 rounded-lg md:rounded-xl px-1 md:px-2 gap-0.5 md:gap-1">
                  <button 
                    onClick={zoomOut}
                    className="w-8 h-8 md:w-10 md:h-10 flex items-center justify-center text-white hover:text-blue-400 transition-all"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4 md:w-5 md:h-5" />
                  </button>
                  <button 
                    onClick={zoomIn}
                    className="w-8 h-8 md:w-10 md:h-10 flex items-center justify-center text-white hover:text-blue-400 transition-all"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-4 h-4 md:w-5 md:h-5" />
                  </button>
               </div>
               <div className="hidden md:block w-px h-6 bg-white/10 mx-1"></div>
               <button 
                  onClick={() => handleDownloadSingle(viewer.screenshots[viewer.currentIndex], viewer.user.employee_name)}
                  className="w-8 h-8 md:w-10 md:h-10 bg-white/5 rounded-lg md:rounded-xl flex items-center justify-center text-white hover:bg-white hover:text-black transition-all"
                  title="Download Image"
               >
                  <Download className="w-4 h-4 md:w-5 md:h-5" />
               </button>
               <button 
                  onClick={() => handleDeleteScreenshot(viewer.screenshots[viewer.currentIndex].id, viewer.user.employee_id)}
                  className="w-8 h-8 md:w-10 md:h-10 bg-red-500/10 rounded-lg md:rounded-xl flex items-center justify-center text-red-500 hover:bg-red-500 hover:text-white transition-all"
                  title="Delete Entry"
               >
                  <Trash2 className="w-4 h-4 md:w-5 md:h-5" />
               </button>
               <div className="hidden md:block w-px h-6 bg-white/10 mx-1 md:mx-2"></div>
               <button 
                  onClick={closeViewer}
                  className="w-8 h-8 md:w-10 md:h-10 bg-white/10 rounded-full flex items-center justify-center text-white hover:bg-white/20 transition-all font-bold ml-1 md:ml-0"
               >
                  <X className="w-5 h-5 md:w-6 md:h-6" />
               </button>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 relative flex items-center justify-center group overflow-hidden bg-black/20">
             {/* Left Arrow */}
             <button 
                onClick={prevImage}
                className="absolute left-8 z-30 w-14 h-14 bg-black/40 border border-white/10 rounded-full flex items-center justify-center text-white hover:bg-blue-600 hover:border-blue-500 hover:scale-110 transition-all opacity-0 group-hover:opacity-100"
             >
                <ChevronLeft className="w-8 h-8" />
             </button>

             <div className="w-full h-full flex items-center justify-center p-4 md:p-12 transition-all duration-300">
                <img 
                  src={`${import.meta.env.VITE_CRM_BACKEND_URL}${viewer.screenshots[viewer.currentIndex]?.image_url}`} 
                  alt="Monitoring Catch" 
                  className="max-w-full max-h-full object-contain shadow-[0_0_80px_rgba(37,99,235,0.15)] rounded-lg pointer-events-auto transition-transform duration-300 ease-out"
                  style={{ transform: `scale(${viewer.zoom})` }}
                  onDoubleClick={() => window.open(`${import.meta.env.VITE_CRM_BACKEND_URL}${viewer.screenshots[viewer.currentIndex]?.image_url}`, '_blank')}
                />
             </div>

             {/* Right Arrow */}
             <button 
                onClick={nextImage}
                className="absolute right-8 z-30 w-14 h-14 bg-black/40 border border-white/10 rounded-full flex items-center justify-center text-white hover:bg-blue-600 hover:border-blue-500 hover:scale-110 transition-all opacity-0 group-hover:opacity-100"
             >
                <ChevronRight className="w-8 h-8" />
             </button>
          </div>

          {/* Thumbnail Strip (Bottom) */}
          <div className="h-32 min-h-[128px] bg-black/80 border-t border-white/5 flex items-center overflow-hidden backdrop-blur-xl">
             <div className="flex-1 flex overflow-x-auto py-4 px-4 md:px-8 scrollbar-hide scroll-smooth items-center">
                <div className="flex gap-4 mx-auto min-w-max px-4">
                    {viewer.screenshots.map((shot, idx) => (
                      <div 
                        key={idx}
                        id={`thumb-${idx}`}
                        onClick={() => setViewer(v => ({...v, currentIndex: idx}))}
                        className={`relative w-24 sm:w-32 aspect-video rounded-lg overflow-hidden cursor-pointer transition-all duration-300 ring-offset-2 ring-offset-[#0b0c10] ${viewer.currentIndex === idx ? 'ring-2 ring-blue-500 scale-110 translate-y-[-4px] shadow-lg shadow-blue-500/40' : 'opacity-40 hover:opacity-100 hover:scale-105'}`}
                      >
                        <img src={`${import.meta.env.VITE_CRM_BACKEND_URL}${shot.image_url}`} className="w-full h-full object-cover" />
                        <div className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 px-2">
                           <p className="text-[8px] text-white/80 font-mono text-center">{formatTimeOnly(shot.captured_at)}</p>
                        </div>
                      </div>
                    ))}
                </div>
             </div>
          </div>
        </div>,
        document.body
      )}

      {/* UNCATURED PEOPLES MODAL */}
      <UncapturedUsersModal 
        isOpen={isUncapturedModalOpen}
        onClose={() => setIsUncapturedModalOpen(false)}
        employees={stats?.employees || []}
      />

      {/* Shared Styles */}
      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        .visible-scrollbar::-webkit-scrollbar {
          width: 5px;
        }
        .visible-scrollbar::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.05);
          border-radius: 10px;
        }
        .visible-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(0, 0, 0, 0.2);
          border-radius: 10px;
        }
        .visible-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #6366f1;
        }
        .dark .visible-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
        }
        .dark .visible-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.2);
        }
        @media print {
          .bg-[#f4f7fe] { background-color: white !important; }
          button, .no-print, .shadow-sm, .shadow-md, .shadow-lg, .shadow-xl { box-shadow: none !important; }
        }
      `}</style>
    </div>
  );
}

function UncapturedUsersModal({ isOpen, onClose, employees }) {
  if (!isOpen) return null;

  const uncaptured = employees.filter(emp => !emp.captured_screenshots || emp.captured_screenshots.length === 0);
  const admins = uncaptured.filter(e => e.role === 'admin');
  const staff = uncaptured.filter(e => e.role === 'employee');

  return createPortal(
    <div className="fixed inset-0 z-[2000000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white dark:bg-gray-900 w-full max-w-2xl rounded-[32px] shadow-2xl overflow-hidden border border-white/20 dark:border-gray-800 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-8 py-6 bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center shrink-0">
          <div>
            <h3 className="text-xl font-extrabold text-[#1B2559] dark:text-white uppercase tracking-tight">Uncaptured Peoples</h3>
            <p className="text-xs font-bold text-gray-400 mt-0.5 tracking-widest uppercase">Users with no activity records</p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full transition-colors text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content - Two Column Layout with Independent Scrolling */}
        <div className="p-4 md:p-8 overflow-hidden flex-1 flex flex-row gap-4 md:gap-8">
          {/* Left Column: Admin List */}
          <section className="flex-1 space-y-4 min-w-0">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-gray-100 dark:bg-gray-800"></div>
              <h4 className="text-[8px] md:text-[10px] font-black text-green-600 uppercase tracking-[0.1em] md:tracking-[0.2em] bg-green-50 dark:bg-green-900/20 px-2 md:px-3 py-1 rounded-full shrink-0">ADMINS ({admins.length})</h4>
              <div className="h-px flex-1 bg-gray-100 dark:bg-gray-800"></div>
            </div>
            
            {admins.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 md:gap-3 max-h-[220px] overflow-y-auto visible-scrollbar pr-2">
                {admins.map(emp => (
                  <div key={emp.employee_id} className="flex items-center gap-2 md:gap-3 p-2 md:p-3 bg-gray-50 dark:bg-gray-800/30 rounded-xl md:rounded-2xl border border-gray-100 dark:border-gray-800 transition-all hover:border-green-200 group text-left">
                    <UserAvatarFallback name={emp.employee_name} photo={emp.photo} size="small" />
                    <div className="min-w-0 w-full">
                      <p className="text-[10px] md:text-sm font-bold text-[#1B2559] dark:text-white truncate">{emp.employee_name}</p>
                      <p className="hidden md:block text-[10px] text-gray-400 font-medium truncate italic">No screenshots</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center py-6 md:py-10 text-[8px] md:text-xs text-gray-400 font-bold uppercase tracking-widest italic opacity-50 bg-gray-50/50 dark:bg-gray-800/10 rounded-2xl md:rounded-3xl border border-dashed border-gray-100 dark:border-gray-800">None</p>
            )}
          </section>

          {/* Vertical Divider */}
          <div className="w-px bg-gray-100 dark:bg-gray-800 self-stretch"></div>

          {/* Right Column: Employee List */}
          <section className="flex-1 space-y-4 min-w-0">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-gray-100 dark:bg-gray-800"></div>
              <h4 className="text-[8px] md:text-[10px] font-black text-blue-600 uppercase tracking-[0.1em] md:tracking-[0.2em] bg-blue-50 dark:bg-blue-900/20 px-2 md:px-3 py-1 rounded-full shrink-0">EMPLOYEE ({staff.length})</h4>
              <div className="h-px flex-1 bg-gray-100 dark:bg-gray-800"></div>
            </div>
            
            {staff.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 md:gap-3 max-h-[220px] overflow-y-auto visible-scrollbar pr-2">
                {staff.map(emp => (
                  <div key={emp.employee_id} className="flex items-center gap-2 md:gap-3 p-2 md:p-3 bg-gray-50 dark:bg-gray-800/30 rounded-xl md:rounded-2xl border border-gray-100 dark:border-gray-800 transition-all hover:border-blue-200 group text-left">
                    <UserAvatarFallback name={emp.employee_name} photo={emp.photo} size="small" />
                    <div className="min-w-0 w-full">
                      <p className="text-[10px] md:text-sm font-bold text-[#1B2559] dark:text-white truncate">{emp.employee_name}</p>
                      <p className="hidden md:block text-[10px] text-gray-400 font-medium truncate italic">No screenshots</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center py-6 md:py-10 text-[8px] md:text-xs text-gray-400 font-bold uppercase tracking-widest italic opacity-50 bg-gray-50/50 dark:bg-gray-800/10 rounded-2xl md:rounded-3xl border border-dashed border-gray-100 dark:border-gray-800">None</p>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-8 py-4 bg-gray-50 dark:bg-gray-800/30 border-t border-gray-100 dark:border-gray-800 flex justify-end shrink-0">
          <button 
            onClick={onClose}
            className="px-6 py-2.5 bg-gray-900 dark:bg-white dark:text-gray-900 text-white rounded-xl text-sm font-bold hover:opacity-90 transition-opacity"
          >
            Close Viewer
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function UserAvatarFallback({ name, photo, size = "normal" }) {
  const sizeClasses = size === "small" ? "w-7 h-7 md:w-10 md:h-10 rounded-lg" : "w-10 h-10 rounded-xl";
  const iconSize = size === "small" ? "w-3 h-3 md:w-5 md:h-5" : "w-5 h-5";

  return (
    <div className="relative shrink-0">
      {photo ? (
        <img src={photo} alt={name} className={`${sizeClasses} object-cover ring-2 ring-white dark:ring-gray-700 shadow-sm`} />
      ) : (
        <div className={`${sizeClasses} bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center ring-2 ring-white dark:ring-gray-700 shadow-sm`}>
          <UserIcon className={`${iconSize} text-indigo-400`} />
        </div>
      )}
    </div>
  );
}

function StatCard({ title, value, color }) {
  const colors = {
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    green: "bg-green-50 text-green-700 border-green-100",
    red: "bg-red-50 text-red-700 border-red-100",
    purple: "bg-purple-50 text-purple-700 border-purple-100",
  };

  return (
    <div className={`p-6 rounded-3xl border ${colors[color]} shadow-sm flex flex-col items-center justify-center transition-all hover:scale-105`}>
      <span className="text-[10px] font-black uppercase tracking-widest opacity-60 mb-2">{title}</span>
      <span className="text-4xl font-black">{value}</span>
    </div>
  );
}
