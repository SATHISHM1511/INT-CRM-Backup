// src/components/employee/Header.jsx
import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import ProfileMenu from "../common/ProfileMenu";
import NotificationMenu from "../common/NotificationMenu";

import { Menu } from "lucide-react"; // Import Menu

export default function EmployeeHeader({ onToggleSidebar }) { // Accept prop
  const navigate = useNavigate();
  const { user } = useAuth();

  // FIX: Get name from Auth Token (Source of Truth) to avoid Profile API overwrite issues
  // FIX: Get name from Auth Token (Source of Truth) to avoid Profile API overwrite issues
  const getAuthUsername = () => {
    if (!user) return "Employee";
    // Priority 1: Direct name from verified auth state
    if (user.name) return user.name;
    // Priority 2: Raw DB field if 'name' mapping failed
    if (user.employee_name) return user.employee_name;

    // Priority 3: Fallback to Token (if state is incomplete)
    if (!user.token) return "Employee";
    try {
      const base64Url = user.token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(atob(base64).split('').map((c) => {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      const payload = JSON.parse(jsonPayload);
      return payload.name || payload.employee_name || "Employee";
    } catch (e) {
      return "Employee";
    }
  };

  const username = getAuthUsername();
  const formattedUsername = username.charAt(0).toUpperCase() + username.slice(1);
  const initials = formattedUsername.slice(0, 2).toUpperCase();

  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);

  const searchRef = useRef(null);

  const pages = [
    { name: "Dashboard", path: "/employee/dashboard" },
    { name: "Attendance", path: "/employee/attendance" },
    { name: "Tasks", path: "/employee/tasks" },
    { name: "Projects", path: "/employee/projects" },
    { name: "Chat", path: "/employee/chat" },
    { name: "Messages", path: "/employee/messages" },
    { name: "Leave", path: "/employee/leave" },
    { name: "Announcements", path: "/employee/announcements" },
    { name: "Meetings", path: "/employee/meetings" },
    { name: "Profile", path: "/employee/profile" },
    { name: "Video Conference", path: "/employee/video" },
    { name: "EOD", path: "/employee/eod" }
  ];

  const filtered = query
    ? pages.filter((page) =>
      page.name.toLowerCase().includes(query.toLowerCase())
    )
    : [];

  const resetSearch = () => {
    setQuery("");
    setShowDropdown(false);
    setHighlightIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (!showDropdown) return;

    if (e.key === "ArrowDown") {
      setHighlightIndex((prev) =>
        prev < filtered.length - 1 ? prev + 1 : prev
      );
    } else if (e.key === "ArrowUp") {
      setHighlightIndex((prev) => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === "Enter") {
      if (filtered[highlightIndex]) {
        navigate(filtered[highlightIndex].path);
        resetSearch();
      }
    }
  };

  // ❗ CLICK OUTSIDE
  useEffect(() => {
    function handleClickOutside(event) {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        resetSearch();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () =>
      document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="dark-header backdrop-blur-xl rounded-2xl shadow-lg px-6 py-4 mb-6 flex justify-between items-center border border-gray-100 sticky top-0 z-20 mx-4 mt-4" style={{ backgroundColor: 'var(--bg-header)', borderColor: 'var(--border-color)' }}>
      <div className="flex items-center gap-4">
        {/* Hamburger Menu (Mobile Only) */}
        <button
          onClick={onToggleSidebar}
          className="md:hidden p-2 hover:bg-gray-100 rounded-lg text-primary-900"
        >
          <Menu size={24} />
        </button>

        <div>
          <h2 className="text-2xl md:text-3xl font-semibold text-primary-900 tracking-tight">
            Welcome back,{" "}
            <span className="text-primary-700 hidden sm:inline">{formattedUsername}</span>
            <span className="text-primary-700 sm:hidden">{formattedUsername.split(' ')[0]}</span>
          </h2>
          <p className="text-sm text-gray-500 mt-1">{user?.company_name || 'Company'} Employee Panel</p>
        </div>
      </div>

      <div className="flex items-center gap-4 md:gap-6">

        {/* Search */}
        <div ref={searchRef} className="relative hidden md:block">
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowDropdown(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search anything..."
            className="pl-10 pr-4 py-2 w-64 bg-white/60 backdrop-blur-md rounded-full shadow text-sm border border-gray-200 focus:border-primary-400"
          />
          <span className="absolute left-3 top-2.5 text-gray-400">🔍</span>

          {showDropdown && filtered.length > 0 && (
            <div className="absolute mt-2 w-64 bg-white shadow-lg rounded-xl border z-50 max-h-64 overflow-y-auto">
              {filtered.map((page, index) => (
                <div
                  key={index}
                  className={`px-4 py-2 text-sm cursor-pointer ${highlightIndex === index ? "bg-gray-100" : ""
                    } hover:bg-gray-100`}
                  onMouseDown={() => {
                    navigate(page.path);
                    resetSearch();
                  }}
                >
                  {page.name}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bell */}
        {/* Notification Bell */}
        <NotificationMenu />

        <ProfileMenu username={username} initials={initials} image={user?.photo} />
      </div>
    </header>
  );
}
