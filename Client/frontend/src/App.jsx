import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { NotificationProvider } from "./context/NotificationContext";
import { SocketProvider } from "./context/SocketContext";
import { TrialProvider } from "./context/TrialContext";

// LANDING PAGE
import LandingPage from "./landing-page/LandingPage";

// LOGIN
import Login from "./pages/login/Login";

// LAYOUTS
import AdminLayout from "./layout/AdminLayout";
import EmployeeLayout from "./layout/EmployeeLayout";

// ADMIN PAGES
import AdminDashboard from "./pages/admin/Dashboard";
import AdminAttendance from "./pages/admin/Attendance";
import AdminVideoConference from "./pages/admin/VideoConference";
import AdminTasks from "./pages/admin/Tasks";
import AdminProjects from "./pages/admin/Projects";
import AdminLeave from "./pages/admin/Leave";
import AdminAnnouncements from "./pages/admin/Announcements";
import AdminChat from "./pages/admin/Chat";
import AdminMessages from "./pages/admin/Messages";
import AdminAddEmployee from "./pages/admin/AddEmployee";
import AdminEOD from "./pages/admin/EOD";
import AdminProfile from "./pages/admin/Profile";
import AdminAccessibility from "./pages/admin/AdminAccessibility";
import AdminTerms from "./pages/admin/AdminTerms";
import AdminDocuments from "./pages/admin/Documents"; // ✅ NEW
import AdminBillingHub from "./pages/admin/BillingHub"; // ✅ NEW
import AdminDevices from "./pages/admin/Devices"; // ✅ NEW
import AdminHelp from "./pages/admin/Help"; // ✅ SEPARATE ADMIN HELP

// EMPLOYEE PAGES
import EmpDashboard from "./pages/employee/Dashboard";
import EmpAttendance from "./pages/employee/Attendance";
import EmpVideoConference from "./pages/employee/VideoConference";
import EmpTasks from "./pages/employee/Tasks";
import EmpProjects from "./pages/employee/Projects";
import EmpLeave from "./pages/employee/Leave";
import EmpAnnouncements from "./pages/employee/Announcements";
import EmpChat from "./pages/employee/Chat";
import EmpMessages from "./pages/employee/Messages";
import EmpProfile from "./pages/employee/Profile";
import EmpAccessibility from "./pages/employee/EmpAccessibility";
import EmpTerms from "./pages/employee/EmpTerms";
import EmpEOD from "./pages/employee/EOD";
import EmpDocuments from "./pages/employee/Documents"; // ✅ NEW
import EmpHelp from "./pages/employee/Help"; // ✅ SEPARATE EMPLOYEE HELP

// COMMON
import CallWindow from "./pages/common/CallWindow";

import { AccessibilityProvider } from "./context/AccessibilityContext";

import AttendanceMonitor from "./components/attendance/AttendanceMonitor";

import { SidebarProvider } from "./context/SidebarContext";
import ThemeManager from "./components/ThemeManager";
import { useState } from "react";
import SplashScreen from "./components/SplashScreen";

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  return (
    <AccessibilityProvider>
      <NotificationProvider>
        <AuthProvider>
          <SocketProvider>
            <SidebarProvider>
              <TrialProvider>
                <AttendanceMonitor />
                <BrowserRouter>
                  <ThemeManager />
                  <Routes>

                    {/* LANDING PAGE */}
                    <Route path="/" element={<LandingPage />} />

                    {/* LOGIN */}
                    <Route path="/login" element={<Login />} />

                    {/* ==================== */}
                    {/* 🔵 ADMIN ROUTES      */}
                    {/* ==================== */}
                    <Route path="/admin" element={<AdminLayout />}>
                      <Route path="dashboard" element={<AdminDashboard />} />
                      <Route path="attendance" element={<AdminAttendance />} />
                      <Route path="video" element={<AdminVideoConference />} />
                      <Route path="tasks" element={<AdminTasks />} />
                      <Route path="projects" element={<AdminProjects />} />
                      <Route path="leave" element={<AdminLeave />} />
                      <Route path="announcements" element={<AdminAnnouncements />} />
                      <Route path="chat" element={<AdminChat />} />
                      <Route path="messages" element={<AdminMessages />} />
                      <Route path="employees/add" element={<AdminAddEmployee />} />
                      <Route path="eod" element={<AdminEOD />} />
                      <Route path="documents" element={<AdminDocuments />} /> {/* ✅ NEW */}
                      <Route path="billing" element={<AdminBillingHub />} /> {/* ✅ NEW */}
                      <Route path="devices" element={<AdminDevices />} /> {/* ✅ NEW */}
                      <Route path="profile" element={<AdminProfile />} />
                      <Route path="settings/accessibility" element={<AdminAccessibility />} />
                      <Route path="settings/terms" element={<AdminTerms />} />

                      {/* ✅ NEW HELP ROUTE FOR ADMIN */}
                      <Route path="help" element={<AdminHelp />} />
                    </Route>

                    {/* ==================== */}
                    {/* 🟢 EMPLOYEE ROUTES   */}
                    {/* ==================== */}
                    <Route path="/employee" element={<EmployeeLayout />}>
                      <Route path="dashboard" element={<EmpDashboard />} />
                      <Route path="attendance" element={<EmpAttendance />} />
                      <Route path="video" element={<EmpVideoConference />} />
                      <Route path="tasks" element={<EmpTasks />} />
                      <Route path="projects" element={<EmpProjects />} />
                      <Route path="leave" element={<EmpLeave />} />
                      <Route path="announcements" element={<EmpAnnouncements />} />
                      <Route path="chat" element={<EmpChat />} />
                      <Route path="messages" element={<EmpMessages />} />
                      <Route path="eod" element={<EmpEOD />} />
                      <Route path="documents" element={<EmpDocuments />} /> {/* ✅ NEW */}
                      <Route path="profile" element={<EmpProfile />} />
                      <Route path="settings/accessibility" element={<EmpAccessibility />} />
                      <Route path="settings/terms" element={<EmpTerms />} />

                      {/* ✅ NEW HELP ROUTE FOR EMPLOYEE */}
                      <Route path="help" element={<EmpHelp />} />
                    </Route>

                    {/* ============================= */}
                    {/* 📞 MEETING CALL — NEW TAB     */}
                    {/* ============================= */}
                    <Route path="/call/:id" element={<CallWindow />} />

                  </Routes>
                </BrowserRouter>
              </TrialProvider>
            </SidebarProvider>
          </SocketProvider>
        </AuthProvider>
      </NotificationProvider>
    </AccessibilityProvider>
  );
}
