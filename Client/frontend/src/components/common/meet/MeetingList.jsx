// src/components/common/meet/MeetingList.jsx
import React from "react";
import { findUserById } from "./mockData";

function MeetingListItem({ meeting }) {
  const dbTime = meeting.meeting_time || meeting.time;
  const meetingTime = new Date(dbTime);

  // Format: "09 Dec 2025 • 3:30 PM"
  const timeDisplay = !isNaN(meetingTime)
    ? meetingTime.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }) + " • " + meetingTime.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    })
    : "Invalid Time";

  const handleJoin = () => {
    if (meeting.isDisabled) return;
    window.open(`/call/${meeting.code || meeting.id}`, "_blank");
  };

  return (
    <div
      className={`flex items-center p-4 border rounded-xl shadow-sm mb-3 transition-all hover:shadow-md ${meeting.theme}`}
    >
      <div className="flex-grow">
        <h4 className="text-lg font-bold text-gray-800 dark:text-white">{meeting.title}</h4>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 font-medium">{timeDisplay}</p>
        <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">By {meeting.created_by}</p>
      </div>

      <button
        onClick={handleJoin}
        disabled={meeting.isDisabled}
        className={`px-5 py-2.5 rounded-lg text-white font-bold text-sm shadow transition-transform active:scale-95 ${meeting.btnColor} ${meeting.isDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {meeting.joinText}
      </button>
    </div>
  );
}

export default function MeetingList({ meetings, onCreate }) {
  const now = new Date();

  /* ----------------------------------------------------
      FINAL TIME-BASED LOGIC
  ---------------------------------------------------- */
  const processed = meetings.map((m) => {
    // BACKEND RETURNS 'meeting_time' NOT 'time'
    const dbTime = m.meeting_time || m.time;
    const meetingTime = new Date(dbTime);
    const diffMs = meetingTime - now;
    const diffMin = diffMs / 60000;

     let priority = 99;
    let theme = "bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 shadow-sm";
    let joinText = "Join";
    let isDisabled = false;
    let btnColor = "bg-sky-600 hover:bg-sky-700"; // Default Blue

    // ⭐ 1️⃣ LIVE (Started within last 60 mins or starting in next 10 mins)
    // assuming meeting lasts 1 hour effectively for "Live" tag logic
    // Or closer: if (meetingTime < now && now < meetingTime + 1h)
    const isLive = diffMin <= 10 && diffMin >= -60;

    // ⭐ 2️⃣ ENDED (more than 60 mins ago)
    const isEnded = diffMin < -60;

    if (isLive) {
      priority = 1;
      theme = "bg-red-50 dark:bg-red-900/15 border-red-200 dark:border-red-900/30 shadow-md";
      joinText = "Join Now (LIVE)";
      btnColor = "bg-red-600 hover:bg-red-700 animate-pulse";
    }
    else if (isEnded) {
      priority = 5;
      theme = "bg-gray-100 dark:bg-slate-800/40 border-gray-200 dark:border-slate-700 opacity-75 grayscale-[0.3]";
      joinText = "Ended";
      isDisabled = true;
      btnColor = "bg-gray-400 cursor-not-allowed";
    }
    else {
      // FUTURE MEETING
      priority = 2;
      theme = "bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 shadow-sm hover:border-sky-300 dark:hover:border-sky-700";
      joinText = "Scheduled";

      // ALLOW JOINING IF WITHIN 24 HOURS? OR ALWAYS ALLOW JOINING?
      // User says "enabled only for active/upcoming".
      // Usually you can join a meeting early.
      isDisabled = false;
    }

    return {
      ...m,
      meeting_time: dbTime, // Ensure we carry this forward
      priority,
      theme,
      joinText,
      isDisabled,
      btnColor
    };
  });

  /* ----------------------------------------------------
      SORT BY PRIORITY
  ---------------------------------------------------- */
  const sortedMeetings = [...processed].sort(
    (a, b) => a.priority - b.priority
  );

  return (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-xl shadow-lg h-full flex flex-col border dark:border-slate-800">
      <div className="flex justify-between items-center mb-4 shrink-0">
        <h3 className="text-xl font-bold text-gray-800 dark:text-white">Meeting Schedule</h3>

        <button
          onClick={onCreate}
          className="px-4 py-2 bg-sky-600 text-white rounded-lg hover:bg-sky-700 font-semibold text-sm transition-colors"
        >
          Schedule Meet
        </button>
      </div>

      <div className="space-y-3 flex-1 overflow-y-auto pr-2 light-scrollbar">
        {sortedMeetings.map((m) => (
          <MeetingListItem key={m.id} meeting={m} />
        ))}
        {sortedMeetings.length === 0 && (
          <p className="text-gray-400 text-center py-10 italic">No scheduled meetings</p>
        )}
      </div>
    </div>
  );
}

