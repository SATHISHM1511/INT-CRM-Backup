// src/layout/AdminLayout.jsx
import { Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import AdminSidebar from "../components/admin/Sidebar.jsx";
import AdminHeader from "../components/admin/Header.jsx";
import TrialPopup from "../components/common/TrialPopup.jsx";
import TrialExpiredOverlay from "../components/common/TrialExpiredOverlay.jsx";

export default function AdminLayout() {
  const [isSidebarOpen, setSidebarOpen] = useState(false);

  // 🔥 Ensures lucide icons update on every page render
  useEffect(() => {
    if (window.lucide) window.lucide.createIcons();
  });

  return (
    <div className="flex h-screen overflow-hidden dark-layout" style={{ backgroundColor: 'var(--bg-page)' }}>

      {/* TRIAL EXPIRED – full-screen block (highest z-index) */}
      <TrialExpiredOverlay />

      {/* Trial Popup – info/warning during active trial */}
      <TrialPopup />

      {/* Sidebar - passed state for mobile toggle */}
      <AdminSidebar isOpen={isSidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Right Section */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Header - passed toggle function */}
        <AdminHeader onToggleSidebar={() => setSidebarOpen(!isSidebarOpen)} />

        <main className="px-4 md:px-6 pb-6 flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto dark-card p-6 rounded-xl shadow" style={{ backgroundColor: 'var(--bg-card)' }}>
            <Outlet />
          </div>
        </main>

      </div>
    </div>
  );
}
