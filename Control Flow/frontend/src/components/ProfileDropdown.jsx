import React, { useRef, useEffect } from "react";
import { LogOut, User, Settings, FileText } from "lucide-react";
import { socket } from "../services/socket";

export default function ProfileDropdown({ isOpen, onClose, user }) {
    const dropdownRef = useRef(null);

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                onClose();
            }
        };

        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isOpen, onClose]);

    const handleLogout = async () => {
        try {
            // Optional: Call backend to log outgoing activity (fire and forget)
            await fetch(`${import.meta.env.VITE_CONTROL_FLOW_BACKEND_URL}/api/auth/logout`, { method: "POST" });
        } catch (e) {
            // ignore error on logout
        }

        // 1. Clear Storage
        localStorage.removeItem("cf_token");

        // 2. Disconnect Socket
        if (socket.connected) {
            socket.disconnect();
        }

        // 3. Redirect to CRM Login
        // Using window.location.href ensures a full state reset
        window.location.href = `${import.meta.env.VITE_CRM_FRONTEND_URL}/`;
    };

    if (!isOpen) return null;

    return (
        <div
            ref={dropdownRef}
            className="absolute right-0 top-full mt-2 w-64 bg-[#1a1f37] border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden transform origin-top-right transition-all duration-200"
        >
            {/* Header Section */}
            <div className="p-4 border-b border-white/10 bg-white/5">
                <p className="text-sm text-gray-400">Signed in as</p>
                <p className="text-white font-bold truncate">{user?.name || "Super Admin"}</p>
                {user?.email && <p className="text-xs text-gray-500 truncate">{user.email}</p>}
            </div>

            {/* Menu Options */}
            {/* <div className="p-2">
                <button className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
                    <Settings size={16} />
                    Account Settings
                </button>
                <button className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
                    <FileText size={16} />
                    Terms & Policies
                </button>
            </div> */}

            {/* Logout Section */}
            <div className="p-2 border-t border-white/10">
                <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors font-medium"
                >
                    <LogOut size={16} />
                    Sign Out
                </button>
            </div>
        </div>
    );
}
