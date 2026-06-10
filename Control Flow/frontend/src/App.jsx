// src/App.jsx

import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import PrivateRoute from "./components/PrivateRoute";

// Existing Pages
import GlobalAnnouncements from "./pages/GlobalAnnouncements";

import CompanyManagement from "./pages/CompanyManagement";
import SystemActivities from "./pages/SystemActivities";
import UserManagement from "./pages/UserManagement";

// Support Page
import SupportApp from "./pages/SupportApp";

// ⭐ NEW — Settings Page
import SettingsApp from "./pages/Settings";

// ⭐ NEW — Dashboard Page
import Dashboard from "./pages/Dashboard";

import { useEffect } from "react";

function App() {
  // Capture Token from URL (for Super Admin Redirect)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    if (token) {
      localStorage.setItem("cf_token", token);
      // Clean URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);
  return (
    <Router>
      <Routes>

        {/* PROTECTED ROUTES */}
        <Route element={<PrivateRoute />}>
          <Route path="/super-admin/dashboard" element={<Dashboard />} />
          <Route path="/super-admin/companies" element={<CompanyManagement />} />
          <Route path="/super-admin/announcements" element={<GlobalAnnouncements />} />
          <Route path="/super-admin/activities" element={<SystemActivities />} />
          <Route path="/super-admin/users" element={<UserManagement />} />
          <Route path="/super-admin/support" element={<SupportApp />} />
          <Route path="/super-admin/settings" element={<SettingsApp />} />
          {/* Default Redirect to Dashboard if logged in */}
          <Route path="/" element={<Dashboard />} />
        </Route>

      </Routes>
    </Router>
  );
}

export default App;
