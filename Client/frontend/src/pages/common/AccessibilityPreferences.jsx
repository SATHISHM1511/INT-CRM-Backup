import React, { useState, useEffect } from "react";
import { Accessibility, Settings, Loader, Download, X, Moon, Sun } from "lucide-react";
import axios from "axios";
import DeviceRegisterCard from "../../components/device/DeviceRegisterCard";
import DeviceStatusCard from "../../components/device/DeviceStatusCard";
import AccessDeniedPreview from "../../components/device/AccessDeniedPreview";
import { getClientFingerprint } from "../../utils/deviceFingerprint";
import { useAccessibility } from "../../context/AccessibilityContext";
import { useAuth } from "../../context/AuthContext";

export default function AccessibilityPreferences() {
  const [activeTab, setActiveTab] = useState("accessibility");

  return (
    <div className="p-6">

      {/* TOP GRADIENT BANNER */}
      <div className="bg-gradient-to-r from-indigo-100 to-purple-100 dark-banner p-10 rounded-3xl shadow-sm text-center mb-10">

        {/* CENTER TITLE BUTTON */}
        <button className="px-6 py-3 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold flex items-center gap-2 mx-auto shadow-md text-lg">
          <Settings size={18} />
          Accessibility &amp; Preferences
        </button>

        <p className="text-gray-600 mt-3 text-sm">
          Customize your experience and accessibility options
        </p>

        {/* TAB BUTTONS */}
        <div className="flex justify-center mt-6 gap-4">

          {/* Accessibility Tab */}
          <button
            onClick={() => setActiveTab("accessibility")}
            className={`
              px-6 py-2 rounded-lg shadow font-medium transition 
              ${activeTab === "accessibility"
                ? "bg-blue-600 text-white shadow-lg scale-105"
                : "bg-white text-gray-800 border"}
            `}
          >
            Accessibility
          </button>

          {/* Advanced Settings Tab */}
          <button
            onClick={() => setActiveTab("advanced")}
            className={`
              px-6 py-2 rounded-lg shadow font-medium transition 
              ${activeTab === "advanced"
                ? "bg-purple-600 text-white shadow-lg scale-105"
                : "bg-white text-gray-800 border"}
            `}
          >
            <Settings size={16} className="inline mr-1" />
            Advanced Settings
          </button>

        </div>
      </div>

      {/* PAGES */}
      {activeTab === "accessibility" ? <AccessibilityPage /> : <AdvancedSettingsPage />}
    </div>
  );
}

/* ------------------------------------------------------------------
   ACCESSIBILITY PAGE
------------------------------------------------------------------- */
function AccessibilityPage() {
  const {
    screenReader, setScreenReader,
    voiceNav, setVoiceNav,
    eyeTracking, setEyeTracking,
    darkMode, setDarkMode,
  } = useAccessibility();

  return (
    <div className="bg-white shadow-xl rounded-3xl p-10 border border-gray-100">

      <h2 className="text-xl font-bold flex items-center gap-2 text-gray-800 mb-8">
        <Accessibility size={22} className="text-blue-600" />
        Universal Accessibility Options
      </h2>

      <div className="space-y-10 text-gray-700 text-[15px]">

        {/* EACH ROW */}
        <Row
          label="Enable Screen Reader"
          checked={screenReader}
          onChange={() => setScreenReader(!screenReader)}
        />

        <Row
          label="Voice Navigation (Speech-to-Text, Text-to-Speech)"
          checked={voiceNav}
          onChange={() => setVoiceNav(!voiceNav)}
        />

        <Row
          label="Eye-Tracking &amp; Gesture Navigation"
          checked={eyeTracking}
          onChange={() => setEyeTracking(!eyeTracking)}
        />

        {/* ── DARK MODE / LIGHT MODE TOGGLE SECTION ── */}
        <DarkModeToggle darkMode={darkMode} setDarkMode={setDarkMode} />

      </div>

      <div className="mt-12 pt-10 border-t border-gray-100">
        <IdleSettings />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   DARK MODE TOGGLE SECTION
   Placed in the red-boxed section between accessibility rows & idle settings
------------------------------------------------------------------- */
function DarkModeToggle({ darkMode, setDarkMode }) {
  return (
    <div className="border border-gray-200 rounded-2xl overflow-hidden" style={{ borderColor: 'var(--border-color)' }}>

      {/* Section Header */}
      <div
        className="px-6 py-4 bg-gradient-to-r from-slate-50 to-blue-50 border-b border-gray-200 flex items-center gap-3"
        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-card-soft)' }}
      >
        {darkMode
          ? <Moon size={20} className="text-indigo-400" />
          : <Sun size={20} className="text-amber-500" />
        }
        <div>
          <p className="font-semibold text-gray-800" style={{ color: 'var(--text-primary)' }}>
            Display Theme
          </p>
          <p className="text-xs text-gray-500 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Choose between Light and Dark appearance for the entire CRM
          </p>
        </div>
      </div>

      {/* Mode Cards */}
      <div className="p-5 grid grid-cols-2 gap-4" style={{ backgroundColor: 'var(--bg-card)' }}>

        {/* Light Mode Card */}
        <button
          onClick={() => setDarkMode(false)}
          className={`
            relative group flex flex-col items-center gap-3 p-5 rounded-xl border-2 transition-all duration-200
            ${!darkMode
              ? "border-blue-500 bg-blue-50 shadow-md shadow-blue-100"
              : "border-gray-200 bg-gray-50 hover:border-gray-300 hover:bg-gray-100"
            }
          `}
          style={darkMode
            ? { borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-card-soft)' }
            : {}
          }
        >
          {/* Preview thumbnail – Light */}
          <div className="w-full h-20 rounded-lg overflow-hidden border border-gray-200 shadow-sm flex flex-col">
            <div className="h-4 bg-indigo-900 flex items-center px-2 gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-white/40" />
              <span className="w-1.5 h-1.5 rounded-full bg-white/40" />
              <span className="w-1.5 h-1.5 rounded-full bg-white/40" />
            </div>
            <div className="flex flex-1">
              <div className="w-8 bg-indigo-800" />
              <div className="flex-1 bg-gray-100 p-1 space-y-1">
                <div className="h-1.5 bg-white rounded w-3/4" />
                <div className="h-1.5 bg-white rounded w-1/2" />
                <div className="h-1.5 bg-gray-200 rounded w-5/6" />
              </div>
            </div>
          </div>

          {/* Sun icon */}
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${!darkMode ? 'bg-amber-100' : 'bg-gray-200'}`}>
            <Sun size={20} className={!darkMode ? 'text-amber-500' : 'text-gray-400'} />
          </div>

          <span className={`text-sm font-semibold ${!darkMode ? 'text-blue-700' : 'text-gray-600'}`}
            style={darkMode ? { color: 'var(--text-secondary)' } : {}}
          >
            Light Mode
          </span>

          {!darkMode && (
            <span className="absolute top-2.5 right-2.5 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
              <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </span>
          )}
        </button>

        {/* Dark Mode Card */}
        <button
          onClick={() => setDarkMode(true)}
          className={`
            relative group flex flex-col items-center gap-3 p-5 rounded-xl border-2 transition-all duration-200
            ${darkMode
              ? "border-indigo-500 bg-indigo-950 shadow-md shadow-indigo-900/40"
              : "border-gray-200 bg-gray-50 hover:border-gray-300 hover:bg-gray-100"
            }
          `}
          style={!darkMode
            ? { borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-card-soft)' }
            : {}
          }
        >
          {/* Preview thumbnail – Dark */}
          <div className="w-full h-20 rounded-lg overflow-hidden border border-slate-700 shadow-sm flex flex-col">
            <div className="h-4 bg-slate-950 flex items-center px-2 gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
              <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
              <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
            </div>
            <div className="flex flex-1">
              <div className="w-8 bg-slate-900" />
              <div className="flex-1 bg-slate-800 p-1 space-y-1">
                <div className="h-1.5 bg-slate-600 rounded w-3/4" />
                <div className="h-1.5 bg-slate-600 rounded w-1/2" />
                <div className="h-1.5 bg-slate-700 rounded w-5/6" />
              </div>
            </div>
          </div>

          {/* Moon icon */}
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${darkMode ? 'bg-indigo-900/60' : 'bg-gray-200'}`}>
            <Moon size={20} className={darkMode ? 'text-indigo-300' : 'text-gray-400'} />
          </div>

          <span className={`text-sm font-semibold ${darkMode ? 'text-indigo-300' : 'text-gray-600'}`}>
            Dark Mode
          </span>

          {darkMode && (
            <span className="absolute top-2.5 right-2.5 w-5 h-5 bg-indigo-500 rounded-full flex items-center justify-center">
              <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </span>
          )}
        </button>

      </div>

      {/* Status pill */}
      <div
        className="px-5 py-3 border-t border-gray-100 flex items-center gap-2"
        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-card)' }}
      >
        <div className={`w-2 h-2 rounded-full ${darkMode ? 'bg-indigo-400' : 'bg-amber-400'} animate-pulse`} />
        <p className="text-xs text-gray-500" style={{ color: 'var(--text-secondary)' }}>
          Currently using <strong className="text-gray-700" style={{ color: 'var(--text-primary)' }}>
            {darkMode ? 'Dark Mode' : 'Light Mode'}
          </strong>. Theme is saved and will persist after logout.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   IDLE & BREAK SETTINGS COMPONENT
------------------------------------------------------------------- */
function IdleSettings() {
  const [settings, setSettings] = useState({
    idle_timeout_minutes: 15,
    morning_break_start: "11:00",
    morning_break_end: "11:15",
    lunch_break_start: "13:00",
    lunch_break_end: "13:45",
    evening_break_start: "16:15",
    evening_break_end: "16:30"
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const stored = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      if (!stored) return;
      const token = JSON.parse(stored).token;

      const res = await axios.get("/api/company-settings", {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Format times to HH:mm for inputs if needed, or rely on API returning compatible format
      // API returns HH:mm:ss usually from Postgres TIME, we slice to HH:mm
      const fmt = (time) => time ? time.slice(0, 5) : "";

      setSettings({
        idle_timeout_minutes: res.data.idle_timeout_minutes,
        morning_break_start: fmt(res.data.morning_break_start),
        morning_break_end: fmt(res.data.morning_break_end),
        lunch_break_start: fmt(res.data.lunch_break_start),
        lunch_break_end: fmt(res.data.lunch_break_end),
        evening_break_start: fmt(res.data.evening_break_start),
        evening_break_end: fmt(res.data.evening_break_end),
      });
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const stored = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
      const token = JSON.parse(stored).token;

      await axios.post("/api/company-settings", settings, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert("Settings updated!");
    } catch (err) {
      console.error(err);
      alert("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e) => {
    setSettings({ ...settings, [e.target.name]: e.target.value });
  };

  if (loading) return <div>Loading settings...</div>;

  return (
    <div>
      <h2 className="text-xl font-bold flex items-center gap-2 text-gray-800 mb-6">
        <Settings size={22} className="text-orange-500" />
        Idle Time &amp; Break Settings (Company Wide)
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Idle Time */}
        <div className="bg-gray-50 p-4 rounded-xl border">
          <label className="block text-sm font-semibold text-gray-700 mb-2">Idle Time Limit (Minutes)</label>
          <input
            type="number"
            name="idle_timeout_minutes"
            value={settings.idle_timeout_minutes}
            onChange={handleChange}
            disabled={!isAdmin}
            className={`w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-400 outline-none ${!isAdmin ? 'bg-gray-100 text-gray-500' : ''}`}
          />
          <p className="text-xs text-gray-500 mt-2">Auto clock-out after user is inactive for this duration.</p>
        </div>

        {/* Morning Break */}
        <div className="bg-gray-50 p-4 rounded-xl border">
          <label className="block text-sm font-semibold text-gray-700 mb-2">Morning Break</label>
          <div className="flex gap-2 items-center">
            <input type="time" name="morning_break_start" value={settings.morning_break_start} onChange={handleChange} disabled={!isAdmin} className={`p-2 border rounded-lg w-full ${!isAdmin ? 'bg-gray-100 text-gray-500' : ''}`} />
            <span>to</span>
            <input type="time" name="morning_break_end" value={settings.morning_break_end} onChange={handleChange} disabled={!isAdmin} className={`p-2 border rounded-lg w-full ${!isAdmin ? 'bg-gray-100 text-gray-500' : ''}`} />
          </div>
        </div>

        {/* Lunch Break */}
        <div className="bg-gray-50 p-4 rounded-xl border">
          <label className="block text-sm font-semibold text-gray-700 mb-2">Lunch Break</label>
          <div className="flex gap-2 items-center">
            <input type="time" name="lunch_break_start" value={settings.lunch_break_start} onChange={handleChange} disabled={!isAdmin} className={`p-2 border rounded-lg w-full ${!isAdmin ? 'bg-gray-100 text-gray-500' : ''}`} />
            <span>to</span>
            <input type="time" name="lunch_break_end" value={settings.lunch_break_end} onChange={handleChange} disabled={!isAdmin} className={`p-2 border rounded-lg w-full ${!isAdmin ? 'bg-gray-100 text-gray-500' : ''}`} />
          </div>
        </div>

        {/* Evening Break */}
        <div className="bg-gray-50 p-4 rounded-xl border">
          <label className="block text-sm font-semibold text-gray-700 mb-2">Evening Break</label>
          <div className="flex gap-2 items-center">
            <input type="time" name="evening_break_start" value={settings.evening_break_start} onChange={handleChange} disabled={!isAdmin} className={`p-2 border rounded-lg w-full ${!isAdmin ? 'bg-gray-100 text-gray-500' : ''}`} />
            <span>to</span>
            <input type="time" name="evening_break_end" value={settings.evening_break_end} onChange={handleChange} disabled={!isAdmin} className={`p-2 border rounded-lg w-full ${!isAdmin ? 'bg-gray-100 text-gray-500' : ''}`} />
          </div>
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        {isAdmin && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-indigo-700 transition disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        )}
      </div>
    </div>
  );
}


/* ------------------------------------------------------------------
   ADVANCED SETTINGS PAGE (Real Implementation)
------------------------------------------------------------------- */
function AdvancedSettingsPage() {
  const { user } = useAuth();
  const [deviceState, setDeviceState] = useState({
    loading: true,
    isRegistered: false,
    device: null,
    isCurrentDevice: false
  });

  // Modal State
  const [showAgentModal, setShowAgentModal] = useState(false);

  const fetchStatus = async () => {
    try {
      const fingerprint = getClientFingerprint();
      // Fix: Get token correctly
      let token = user?.token;
      if (!token) {
        const stored = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
        if (stored) token = JSON.parse(stored).token;
      }

      const res = await axios.get(`${import.meta.env.VITE_CRM_BACKEND_URL}/api/device/status`, {
        headers: {
          "Authorization": `Bearer ${token}`,
          "x-device-fingerprint": fingerprint
        }
      });

      setDeviceState({
        loading: false,
        isRegistered: res.data.isRegistered,
        device: res.data.device,
        isCurrentDevice: res.data.isCurrentDevice
      });
    } catch (err) {
      console.error("Failed to fetch device status", err);
      setDeviceState(prev => ({ ...prev, loading: false }));
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleRegisterSuccess = () => {
    fetchStatus();
  };

  const handleDownload = () => {
    // Direct file download without page reload
    const link = document.createElement('a');
    link.href = 'https://api.int.skandax.nexus/uploads/SS-Agent.exe';
    link.setAttribute('download', 'SS-Agent.exe');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setShowAgentModal(false);
  };

  return (
    <div className="bg-white shadow-xl rounded-3xl p-10 border border-gray-100 relative">

      <h2 className="text-xl font-bold flex items-center gap-2 text-gray-800 mb-8">
        <Settings size={22} className="text-purple-600" />
        Advanced App &amp; System Settings
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">

        {/* LEFT COLUMN: Stacked Application & System Settings */}
        <div className="space-y-10">

          {/* APPLICATION SETTINGS */}
          <div className="p-6 bg-gray-50 rounded-xl border">
            <h3 className="text-lg font-semibold mb-4 text-blue-700">Application Settings</h3>
            <ul className="space-y-3 text-gray-700">
              <li>• High Contrast Theme</li>
              <li>• Color Blind Mode</li>
              <li>• Reduce Motion / Animations</li>
              <li>• Font Size Control</li>
              <li>• Automatic UI Enhancements</li>
            </ul>
          </div>

          {/* SYSTEM SETTINGS */}
          <div className="p-6 bg-gray-50 rounded-xl border">
            <h3 className="text-lg font-semibold mb-4 text-purple-700">System Settings</h3>
            <ul className="space-y-3 text-gray-700">
              <li>• OS-Level Voice Control</li>
              <li>• Keyboard Navigation Sync</li>
              <li>• Display Scaling &amp; DPI</li>
              <li>• System Accessibility Sync</li>
              <li>• Backup &amp; Restore Preferences</li>
            </ul>
          </div>

        </div>

        {/* RIGHT COLUMN: Device Registration Panel */}
        <div className="flex flex-col h-full">
          <div className="flex-grow">
            {deviceState.loading ? (
              <div className="flex justify-center items-center h-40">
                <Loader className="animate-spin text-blue-500" />
              </div>
            ) : (
              <>
                {/* Scenario 1: Not Registered -> Show Register Card */}
                {!deviceState.isRegistered && (
                  <DeviceRegisterCard user={user} onRegisterSuccess={handleRegisterSuccess} />
                )}

                {/* Scenario 2: Registered & Match -> Show Status */}
                {deviceState.isRegistered && deviceState.isCurrentDevice && (
                  <DeviceStatusCard device={deviceState.device} />
                )}

                {/* Scenario 3: Registered & Mismatch -> Show Access Denied (or Warning) */}
                {deviceState.isRegistered && !deviceState.isCurrentDevice && (
                  <AccessDeniedPreview />
                )}
              </>
            )}
          </div>
        </div>

      </div>

      {/* MODAL */}
      {showAgentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-fade-in-up">

            {/* Modal Header */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 flex justify-between items-center text-white">
              <h3 className="font-bold text-lg">Download Screenshort Agent</h3>
              <button onClick={() => setShowAgentModal(false)} className="text-white/80 hover:text-white transition">
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-8 text-center space-y-4">
              <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto text-blue-600 mb-2">
                <Download size={32} />
              </div>
              <h4 className="text-xl font-bold text-gray-800">Download the Screenshort Agent</h4>
              <p className="text-gray-500">
                Install the agent to enhance your CRM
              </p>
            </div>

            {/* Modal Footer */}
            <div className="p-6 bg-gray-50 flex gap-3">
              <button
                onClick={() => setShowAgentModal(false)}
                className="flex-1 py-2.5 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-100 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDownload}
                className="flex-1 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg shadow-blue-500/30 transition flex justify-center items-center gap-2"
              >
                <Download size={18} />
                Download
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

/* ------------------------------------------------------------------
   ROW COMPONENT (Label + Toggle Switch)
------------------------------------------------------------------- */
function Row({ label, checked, onChange }) {
  return (
    <div className="flex justify-between items-center">
      <p>{label}</p>
      <label className="relative inline-block w-14 h-7">
        <input type="checkbox" className="opacity-0 w-0 h-0" checked={checked} onChange={onChange} />
        <span
          className={`
            absolute cursor-pointer inset-0 rounded-full transition
            ${checked ? "bg-blue-500" : "bg-gray-300"}
          `}
        ></span>
        <span
          className={`
            absolute h-6 w-6 bg-white rounded-full top-0.5 left-0.5 transition 
            ${checked ? "translate-x-7" : ""}
          `}
        ></span>
      </label>
    </div>
  );
}
