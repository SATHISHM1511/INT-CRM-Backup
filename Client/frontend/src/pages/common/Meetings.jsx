// src/components/common/meet/Meetings.jsx
import React, { useState, useEffect } from "react";
import { MOCK_USERS } from "./mockData";
import UserBadge from "./UserBadge";
import MeetingList from "./MeetingList";
import { MeetingForm } from "./MeetingForm";
import UploadModule from "../../components/common/meet/UploadModule";

export default function Meetings() {
  // Load from localStorage
  const [scheduledMeetings, setScheduledMeetings] = useState(() => {
    return JSON.parse(localStorage.getItem("meetings")) || [];
  });

  const [showScheduleForm, setShowScheduleForm] = useState(false);

  // Save meetings to localStorage whenever changed
  useEffect(() => {
    localStorage.setItem("meetings", JSON.stringify(scheduledMeetings));
  }, [scheduledMeetings]);

  // 📅 Schedule new meeting (FUTURE)
  const handleCreate = (newMeeting) => {
    setScheduledMeetings((prev) => [...prev, newMeeting]);
    setShowScheduleForm(false);
  };

  // ⚡ Create Instant Meeting
  const createInstantMeet = () => {
    const selected = MOCK_USERS.slice(0, 3); // example: pick 3 users

    const instantMeeting = {
      id: Date.now(),
      title: `Instant Meeting (${selected.length} people)`,
      time: new Date().toISOString(),
      participants: selected.map((u) => ({
        id: u.id,
        name: u.name,
        initials: u.initials,
        avatarColor: u.avatarColor,
        isCurrentUser: u.id === 1,
        mic: true,
      })),
      adminId: 1,
      live: true,
      chat: [],
      status: "LIVE",
      theme: "bg-red-100 border-red-300",
      joinText: "Join Now",
    };

    // Save to dashboard + localStorage
    setScheduledMeetings((prev) => [instantMeeting, ...prev]);

    // Open meeting window
    window.open(`/call/${instantMeeting.id}`, "_blank");
  };

  return (
    <div className="p-8 min-h-screen bg-gray-50">
      <h1 className="text-3xl font-bold text-sky-700 mb-6">
        Meetings Dashboard
      </h1>

      {/* Top buttons */}
      <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4 mb-8">
        <button
          onClick={createInstantMeet}
          className="bg-red-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg hover:bg-red-700 transition active:scale-95 text-lg"
        >
          Instant Meet (LIVE)
        </button>

        <div className="flex-grow relative">
          <input
            type="text"
            placeholder="Search meetings or people..."
            className="w-full h-full border border-gray-300 rounded-xl shadow-inner p-3 pl-10 focus:ring-sky-500 focus:border-sky-500"
          />
          {/* Search icon */}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </div>
      </div>

      {/* Available users + Meeting list */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Available Users */}
        <div className="col-span-1">
          <div className="bg-white p-6 rounded-xl shadow-lg">
            <h3 className="text-xl font-bold text-gray-800 mb-4">
              Available Users
            </h3>
            <div className="space-y-1">
              {MOCK_USERS.map((u) => (
                <UserBadge key={u.id} user={u} status={u.status} />
              ))}
            </div>
          </div>
        </div>

        {/* Meeting List & Upload Module */}
        <div className="col-span-1 lg:col-span-2 space-y-8">
          <MeetingList
            meetings={scheduledMeetings}
            onCreate={() => setShowScheduleForm(true)}
          />
          <UploadModule />
        </div>
      </div>

      {/* Schedule Meeting Modal */}
      {showScheduleForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <MeetingForm
            users={MOCK_USERS}
            onCreate={handleCreate}
            onClose={() => setShowScheduleForm(false)}
          />
        </div>
      )}
    </div>
  );
}
