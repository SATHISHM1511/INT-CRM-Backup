// src/layout/EmployeeLayout.jsx
import { Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import EmployeeSidebar from "../components/employee/Sidebar.jsx";
import EmployeeHeader from "../components/employee/Header.jsx";
import TrialPopup from "../components/common/TrialPopup.jsx";
import TrialExpiredOverlay from "../components/common/TrialExpiredOverlay.jsx";

export default function EmployeeLayout() {
  const [isSidebarOpen, setSidebarOpen] = useState(false);

  // 🔥 Auto-load lucide icons on every render/route
  useEffect(() => {
    if (window.lucide) window.lucide.createIcons();
  });

  return (
    <div className="flex h-screen overflow-hidden dark-layout" style={{ backgroundColor: 'var(--bg-page)' }}>

      {/* TRIAL EXPIRED – full-screen block (highest z-index) */}
      <TrialExpiredOverlay />

      {/* Trial Popup – informational for employees */}
      <TrialPopup />

      {/* LEFT SIDEBAR */}
      <EmployeeSidebar isOpen={isSidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* RIGHT MAIN AREA */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* HEADER */}
        <EmployeeHeader onToggleSidebar={() => setSidebarOpen(!isSidebarOpen)} />

        {/* MAIN CONTENT AREA */}
        <main className="px-4 md:px-6 pb-6 flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto dark-card p-6 rounded-xl shadow" style={{ backgroundColor: 'var(--bg-card)' }}>
            <Outlet />
          </div>
        </main>

      </div>
    </div>
  );
}
