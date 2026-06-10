// src/components/common/meet/Meetings.jsx
import React, { useState, useEffect } from "react";
import UserBadge from "./UserBadge";
import MeetingList from "./MeetingList";
import { MeetingForm, InstantMeetForm } from "./MeetingForm";
import { meetingApi, userApi } from "../../../utils/api";
import UploadModule from "./UploadModule";

export default function Meetings() {
  const [scheduledMeetings, setScheduledMeetings] = useState([]);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [showInstantForm, setShowInstantForm] = useState(false);
  const [admins, setAdmins] = useState([]);
  const [employees, setEmployees] = useState([]);

  // UI Filter State
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL', 'ADMINS', 'EMPLOYEES'

  // Fetch meetings and users from backend
  const fetchData = async () => {
    try {
      const [meetingsRes, usersRes] = await Promise.all([
        meetingApi.getAllMeetings(),
        meetingApi.getMeetingUsers()
      ]);

      if (meetingsRes.meetings) {
        setScheduledMeetings(meetingsRes.meetings);
      }

      setEmployees(usersRes.employees || []);
      setAdmins(usersRes.admins || []);
    } catch (err) {
      console.error("Failed to fetch data:", err);
    }
  };

  useEffect(() => {
    fetchData();

    // Poll for updates every 10 seconds
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  /* -----------------------------------------------------------
      📅 CREATE SCHEDULED MEETING
  ----------------------------------------------------------- */
  const handleCreate = async (meetingData) => {
    try {
      await meetingApi.createMeeting(meetingData);
      await fetchData(); // Refresh list
      setShowScheduleForm(false);
    } catch (err) {
      console.error("Failed to create meeting:", err);
      alert("Failed to create meeting. Please try again.");
    }
  };

  /* -----------------------------------------------------------
      ⚡ INSTANT MEETING
  ----------------------------------------------------------- */
  const handleInstantCreate = async (meetingData) => {
    try {
      const response = await meetingApi.createMeeting(meetingData);
      await fetchData(); // Refresh list
      setShowInstantForm(false);

      // Open meeting in new tab
      if (response.meeting && (response.meeting.code || response.meeting.id)) {
        window.open(`/call/${response.meeting.code || response.meeting.id}`, "_blank");
      }
    } catch (err) {
      console.error("Failed to create instant meeting:", err);
      alert("Failed to create instant meeting. Please try again.");
    }
  };

  return (
    <div className="p-8 min-h-screen bg-gray-50 dark:bg-slate-950 transition-colors duration-300">
      {/* PAGE HEADER */}
      <h1 className="text-3xl font-bold text-sky-700 dark:text-sky-400 mb-6">
        Meetings Dashboard
      </h1>

      {/* TOP ACTION BAR */}
      <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4 mb-8">

        {/* START INSTANT MEET */}
        <button
          onClick={() => setShowInstantForm(true)}
          className="bg-red-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg hover:bg-red-700 transition active:scale-95 text-lg"
        >
          Instant Meet (LIVE)
        </button>

      </div>

      {/* USER LIST + MEETING LIST */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">

        {/* LEFT: USER LIST */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl shadow-lg h-[600px] flex flex-col border dark:border-slate-800 transition-all">
          <div className="shrink-0">
            <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4">
              Available Users
            </h3>

            {/* SEGMENTED FILTER TABS */}
            <div className="flex bg-gray-100 dark:bg-slate-800 p-1 rounded-lg mb-4 select-none">
              {['ALL', 'ADMINS', 'EMPLOYEES'].map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all duration-200 ${isActive
                        ? 'bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-400 shadow-sm ring-1 ring-black/5'
                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-slate-800'
                      }`}
                  >
                    {tab === 'ALL' ? 'All' : tab === 'ADMINS' ? 'Admins' : 'Employees'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 flex-1 overflow-y-auto light-scrollbar pr-2">
            {/* ADMINS SECTION */}
            {(activeTab === 'ALL' || activeTab === 'ADMINS') && admins.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2 sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur py-1 z-10">Admins</h4>
                <div className="space-y-1">
                  {admins.map((u, idx) => (
                    <UserBadge
                      key={u.id || idx}
                      user={{ ...u, role: 'Admin', type: 'admin' }}
                      status={u.status || "Available"}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* EMPLOYEES SECTION */}
            {(activeTab === 'ALL' || activeTab === 'EMPLOYEES') && employees.length > 0 && (
              <div>
                <h4 className={`text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2 sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur py-1 z-10 ${(activeTab === 'ALL' && admins.length > 0) ? 'mt-4' : ''}`}>Employees</h4>
                <div className="space-y-1">
                  {employees.map((u, idx) => (
                    <UserBadge
                      key={u.id || u.employee_id || idx}
                      user={{
                        ...u,
                        // Backend returns 'name' for both admins and employees now (aliased in controller)
                        // But just in case, fall back to employee_name
                        name: u.name || u.employee_name,
                        role: u.role || 'Employee',
                        type: 'employee'
                      }}
                      status={u.status || "Available"}
                    />
                  ))}
                </div>
              </div>
            )}

            {admins.length === 0 && employees.length === 0 && (
              <p className="text-gray-400 text-sm text-center py-4">No users found.</p>
            )}
          </div>
        </div>

        {/* RIGHT: MEETING LIST (FIXED HEIGHT WRAPPER) */}
        <div className="col-span-1 h-[600px]">
          <MeetingList
            meetings={scheduledMeetings}
            onCreate={() => setShowScheduleForm(true)}
          />
        </div>
      </div>

      {/* FULL WIDTH UPLOAD MODULE */}
      <div className="mt-8">
        <UploadModule />
      </div>

      {/* POPUP: SCHEDULE MEETING */}
      {showScheduleForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <MeetingForm
            admins={admins}
            employees={employees}
            onCreate={handleCreate}
            onClose={() => setShowScheduleForm(false)}
          />
        </div>
      )}

      {/* POPUP: INSTANT MEETING */}
      {showInstantForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <InstantMeetForm
            admins={admins}
            employees={employees}
            onCreateInstant={handleInstantCreate}
            onClose={() => setShowInstantForm(false)}
          />
        </div>
      )}
    </div>
  );
}
