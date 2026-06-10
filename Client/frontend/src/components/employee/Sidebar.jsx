import { useRef, useEffect } from "react";
import { NavLink } from "react-router-dom";
import { Settings, HelpCircle, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useSidebar } from "../../context/SidebarContext";

// UPDATED LINKS (EOD ADDED)
const links = [
  { to: "/employee/dashboard", label: "Dashboard" },
  { to: "/employee/attendance", label: "Attendance" },
  { to: "/employee/tasks", label: "Tasks" },
  { to: "/employee/projects", label: "Projects" },
  { to: "/employee/video", label: "Meetings" },
  { to: "/employee/chat", label: "Chat" },
  { to: "/employee/messages", label: "Messages" },
  { to: "/employee/leave", label: "Leave" },
  { to: "/employee/announcements", label: "Announcements" },
  { to: "/employee/eod", label: "EOD Reports" },
  { to: "/employee/documents", label: "Documents" }, // ✅ ADDED MENU
  { to: "/employee/profile", label: "Profile" },
];

const moduleMap = {
  "/employee/tasks": "tasks",
  "/employee/attendance": "attendance",
  "/employee/projects": "projects",
  "/employee/video": "meetings",
  "/employee/chat": "chat",
  "/employee/leave": "leave",
  "/employee/announcements": "announcements",
  "/employee/eod": "eod",
  "/employee/documents": "documents",
  "/employee/help": "help",
  "/employee/messages": "messages"
};

export default function EmployeeSidebar({ isOpen, onClose }) {
  const { user } = useAuth();
  const { unreadModules, markAsRead } = useSidebar();
  const sidebarRef = useRef(null);

  // Close sidebar when clicking outside on mobile
  useEffect(() => {
    function handleClickOutside(event) {
      if (isOpen && sidebarRef.current && !sidebarRef.current.contains(event.target)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, onClose]);

  return (
    <>
      {/* OVERLAY for mobile */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={onClose} />
      )}

      <aside
        ref={sidebarRef}
        className={`
          fixed md:relative 
          inset-y-0 left-0 
          z-50 
          w-64 
          bg-primary-900 
          text-white 
          h-screen 
          p-4 
          flex flex-col justify-between 
          overflow-y-auto
          transition-transform duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
        `}
      >
        {/* TOP MENU */}
        <div>

          {/* LOGO + TITLE + CLOSE BUTTON */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <img
                src="/skandax_int_logo.png"
                alt="Skandax INT Logo"
                className="w-10 h-10 object-contain rounded-lg"
              />
              <h1 className="text-2xl font-bold">Employee Panel</h1>
            </div>

            {/* Mobile Close Button */}
            <button onClick={onClose} className="md:hidden text-gray-300 hover:text-white">
              <X size={24} />
            </button>
          </div>

          <nav>
            {links.map((l) => {
              const moduleKey = moduleMap[l.to];
              const hasUnread = Array.isArray(unreadModules) && unreadModules.includes(moduleKey);

              return (
                <NavLink
                  key={l.to}
                  to={l.to}
                  onClick={() => {
                    if (hasUnread) markAsRead(moduleKey);
                    if (window.innerWidth < 768) onClose();
                  }}
                  className={({ isActive }) =>
                    `flex items-center justify-between p-3 rounded-lg mb-2 transition ${isActive
                      ? "bg-white text-primary-700 font-semibold shadow"
                      : "hover:bg-primary-700"
                    }`
                  }
                >
                  <span>{l.label}</span>
                  {hasUnread && (
                    <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.6)]"></span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* BOTTOM SECTION */}
        <div className="mt-6 border-t border-primary-700 pt-4 space-y-3">

          {/* USER INFO */}
          <div className="text-xs text-gray-300">
            Logged in as:
            <div className="mt-2 bg-primary-800 p-2 rounded text-secondary text-sm break-all">
              {user?.email || "employee@example.com"}
            </div>
          </div>

          {/* SETTINGS */}
          <NavLink
            to="/employee/settings/accessibility"
            className={({ isActive }) =>
              `flex items-center gap-3 p-3 rounded-lg transition ${isActive
                ? "bg-white text-primary-700 font-semibold shadow"
                : "hover:bg-primary-700"
              }`
            }
          >
            <Settings size={20} />
            Settings
          </NavLink>

          {/* HELP */}
          <NavLink
            to="/employee/help"
            onClick={() => markAsRead('help')}
            className={({ isActive }) =>
              `flex items-center justify-between p-3 rounded-lg transition ${isActive
                ? "bg-white text-primary-700 font-semibold shadow"
                : "hover:bg-primary-700"
              }`
            }
          >
            <div className="flex items-center gap-3">
              <HelpCircle size={20} />
              Help
            </div>
            {Array.isArray(unreadModules) && unreadModules.includes('help') && (
              <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.6)]"></span>
            )}
          </NavLink>
        </div>
      </aside>
    </>
  );
}
