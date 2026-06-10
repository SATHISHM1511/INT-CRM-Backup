// src/components/Sidebar.jsx
import React from "react";
import { NavLink } from "react-router-dom";
import {
  Home,
  Building2,
  Megaphone,
  CreditCard,
  Activity,
  Sparkles,
  Users,
  Headphones,
  Settings,
} from "lucide-react";

const navItems = [
  {
    to: "/super-admin/dashboard",
    label: "Dashboard",
    icon: Home,
  },
  {
    to: "/super-admin/companies",
    label: "Companies",
    icon: Building2,
  },
  {
    to: "/super-admin/announcements",
    label: "Announcements",
    icon: Megaphone,
  },

  {
    to: "/super-admin/activities",
    label: "System Activity",
    icon: Activity,
  },
  {
    to: "/super-admin/users",
    label: "User Management",
    icon: Users,
  },
  {
    to: "/super-admin/support",
    label: "Support Center",
    icon: Headphones,
  },
  {
    to: "/super-admin/settings",
    label: "Settings",
    icon: Settings,
  },
];

export default function Sidebar({ onMobileClose, isMobile }) {
  return (
    <aside
      className="flex flex-col w-full h-full border-r border-white/10 backdrop-blur-xl p-6"
      style={{
        backgroundColor: isMobile ? "#0e1a2e" : "rgba(14, 26, 46, 0.9)",
        zIndex: isMobile ? 100 : "auto"
      }}
    >
      {/* Brand */}
      <div className="mb-10 flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[var(--c2)] to-[var(--c1)]
          flex items-center justify-center shadow-lg glow-teal overflow-hidden">
          <img src="/skandax_int_logo.png" alt="Skandax INT Logo" className="w-full h-full object-contain" />
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
            Super Admin
          </p>
          <h1 className="text-xl font-extrabold text-white">Control Center</h1>
        </div>
      </div>

      {/* Navigation */}
      <nav className="space-y-2 flex-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end
              onClick={onMobileClose}
              className={({ isActive }) =>
                [
                  "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all",
                  "border border-transparent",
                  isActive
                    ? "bg-[var(--c2)] text-white shadow-md glow-teal border-[var(--c2)]"
                    : "text-gray-300 hover:bg-white/5 hover:border-white/10",
                ].join(" ")
              }
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="mt-6 text-xs text-gray-400">
        <p>© {new Date().getFullYear()} Skandax Nexus</p>
        <p className="opacity-70">Super Admin Console</p>
      </div>
    </aside>
  );
}
