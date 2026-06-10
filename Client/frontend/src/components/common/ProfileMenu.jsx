import React, { useState, useRef, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function ProfileMenu({ username = "User", initials = "U", image = null }) {
  const { logout, user } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const menuRef = useRef();

  // auto-detect role (fallback = employee)
  const role = user?.role === "admin" ? "admin" : "employee";
  const basePath = `/${role}/settings`;

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={menuRef}>
      {/* Avatar Button */}
      <div
        onClick={() => setOpen(!open)}
        className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 text-white flex items-center justify-center font-bold cursor-pointer overflow-hidden border border-gray-200"
      >
        {image ? (
          <img src={image} alt="Profile" className="w-full h-full object-cover" />
        ) : (
          initials
        )}
      </div>

      {/* Dropdown Menu */}
      {open && (
        <div className="absolute right-0 mt-3 w-64 bg-white shadow-xl rounded-xl p-4 z-50">

          {/* User Info - Clickable Profile Link */}
          <div
            onClick={() => {
              navigate(`/${role}/profile`);
              setOpen(false);
            }}
            className="flex items-center gap-3 mb-4 cursor-pointer p-2 hover:bg-gray-50 rounded-lg transition-colors"
          >
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 text-white flex items-center justify-center font-bold overflow-hidden">
              {image ? (
                <img src={image} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <div>
              <h2 className="font-bold uppercase">{username}</h2>
              <p className="text-xs text-gray-500">View Profile</p>
            </div>
          </div>

          <hr className="my-2" />

          {/* MENU OPTIONS */}
          <div className="space-y-2">

            {/* ACCOUNT SETTINGS */}
            <button
              className="w-full text-left p-2 rounded hover:bg-gray-100"
              onClick={() => {
                navigate(`${basePath}/accessibility`);
                setOpen(false);
              }}
            >
              Account Settings
              <p className="text-xs text-gray-500">Privacy & preferences</p>
            </button>

            {/* TERMS & POLICIES */}
            <button
              className="w-full text-left p-2 rounded hover:bg-gray-100"
              onClick={() => {
                navigate(`${basePath}/terms`);
                setOpen(false);
              }}
            >
              Terms & Policies
              <p className="text-xs text-gray-500">Legal documents</p>
            </button>
          </div>

          <hr className="my-3" />

          {/* LOGOUT */}
          <button
            onClick={logout}
            className="w-full text-left p-2 rounded font-semibold text-red-600 hover:bg-red-50 dark:bg-slate-800 dark:text-red-500 dark:hover:bg-red-900 transition-colors"
          >
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
}

