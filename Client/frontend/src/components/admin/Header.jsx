// src/components/admin/Header.jsx
import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import ProfileMenu from "../common/ProfileMenu";
import NotificationMenu from "../common/NotificationMenu";

import { Menu } from "lucide-react"; // Import Menu icon

export default function AdminHeader({ onToggleSidebar }) { // Accept prop
  const navigate = useNavigate();
  const { user } = useAuth();

  const username = user?.fullName || user?.name || "Admin";
  const initials = username.slice(0, 2).toUpperCase();

  // 🔍 Search states
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);

  // Click outside ref
  const searchRef = useRef(null);

  // Admin searchable pages
  const pages = [
    { name: "Dashboard", path: "/admin/dashboard" },
    { name: "Attendance", path: "/admin/attendance" },
    { name: "Tasks", path: "/admin/tasks" },
    { name: "Projects", path: "/admin/projects" },
    { name: "Chat", path: "/admin/chat" },
    { name: "Messages", path: "/admin/messages" },
    { name: "Leave", path: "/admin/leave" },
    { name: "Announcements", path: "/admin/announcements" },
    { name: "Add Employee", path: "/admin/add-employee" },
    { name: "Meetings", path: "/admin/meetings" },
    { name: "Profile", path: "/admin/profile" },
    { name: "Devices", path: "/admin/devices" },
    { name: "Video Conference", path: "/admin/video" },
    { name: "EOD", path: "/admin/eod" },
    { name: "Accessibility", path: "/admin/accessibility" },
    { name: "Terms & Policies", path: "/admin/terms" }
  ];

  const filtered = query
    ? pages.filter((p) =>
      p.name.toLowerCase().includes(query.toLowerCase())
    )
    : [];

  // Keyboard navigation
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

  // Reset search
  const resetSearch = () => {
    setQuery("");
    setShowDropdown(false);
    setHighlightIndex(-1);
  };

  // ❗ CLICK OUTSIDE TO CLOSE SEARCH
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
      {/* LEFT */}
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
            <span className="text-primary-700 hidden sm:inline">{username}</span>
            <span className="text-primary-700 sm:hidden">{username.split(' ')[0]}</span>
          </h2>
          <p className="text-sm text-gray-500 mt-1">{user?.company_name || 'Company'} Admin Panel</p>
        </div>
      </div>

      {/* RIGHT */}
      <div className="flex items-center gap-3 md:gap-6">

        {/* Search Box */}
        <div ref={searchRef} className="relative hidden md:block">
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowDropdown(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search pages..."
            className="pl-10 pr-4 py-2 w-64 bg-white/60 backdrop-blur-md rounded-full shadow focus:outline-none text-sm border border-gray-200 focus:border-primary-400"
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

        {/* Profile */}
        <ProfileMenu username={username} initials={initials} image={user?.photo} />
      </div>
    </header>
  );
}
