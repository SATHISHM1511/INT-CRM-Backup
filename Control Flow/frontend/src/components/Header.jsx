import React from "react";
import { Bell, Menu } from "lucide-react";
import { useState } from "react";
import ProfileDropdown from "./ProfileDropdown";

export default function Header({ title, subtitle, onMenuClick, headerActions }) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [user, setUser] = useState(null);

  // Fetch logged-in user details
  React.useEffect(() => {
    const fetchUser = async () => {
      const token = localStorage.getItem("cf_token");
      if (!token) return;

      try {
        const response = await fetch(`${import.meta.env.VITE_CONTROL_FLOW_BACKEND_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (response.ok) {
          const data = await response.json();
          setUser(data);
        }
      } catch (error) {
        console.error("Failed to fetch user:", error);
      }
    };

    fetchUser();
  }, []);

  // Helper to get initials (e.g., "Karthick R" -> "KR")
  const getInitials = (name) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <header
      className="backdrop-blur-xl sticky top-0 z-50 px-6 py-4 border-b border-white/10 flex items-center justify-between"
      style={{ backgroundColor: "rgba(255, 255, 255, 0.05)" }}
    >
      {/* Left Section */}
      <div className="flex items-center gap-4">
        {/* Mobile Menu Toggle */}
        <button
          className="lg:hidden p-2 rounded-lg bg-white/10 hover:bg-white/20 transition"
          onClick={onMenuClick}
        >
          <Menu size={22} className="text-white" />
        </button>



        <div>
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          {subtitle && (
            <p className="text-gray-300 text-sm mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Right Section */}
      <div className="flex items-center gap-5">
        {/* Helper Actions (injected) */}
        {headerActions && <div>{headerActions}</div>}

        {/* Notification */}
        <button className="relative hover:opacity-80 transition">
          <Bell size={22} className="text-white" />
          <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-[var(--c1)] animate-pulse"></span>
        </button>

        {/* User Profile Badge */}
        <div className="relative">
          <div
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer select-none"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[var(--c2)] to-[var(--c1)] flex items-center justify-center text-white font-bold shadow-md">
              {getInitials(user?.name)}
            </div>
            <div className="text-sm">
              <p className="text-white font-semibold">
                {user?.name || "Super Admin"}
              </p>
              <p className="text-gray-300 text-xs">Admin Panel</p>
            </div>
          </div>

          {/* Dropdown */}
          <ProfileDropdown
            isOpen={isProfileOpen}
            onClose={() => setIsProfileOpen(false)}
            user={user}
          />
        </div>
      </div>
    </header>
  );
}
