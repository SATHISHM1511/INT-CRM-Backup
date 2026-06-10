// src/components/common/meet/MeetFullScreen.jsx
import React from "react";
import MeetingRoom from "./MeetingRoom";

export default function MeetFullScreen({ meeting, users, onClose }) {
  return (
    <div className="fixed inset-0 z-[100] bg-gray-900 flex flex-col p-4">
      <div className="flex-shrink-0 flex justify-between items-center pb-2">
        <h1 className="text-2xl font-bold text-white">
          {meeting.title} (Full Screen)
        </h1>
        <button
          onClick={onClose}
          className="p-2 bg-red-600 text-white rounded-full hover:bg-red-700 transition"
          title="Exit Full Screen"
        >
          {/* exit icon */}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 14h4v4m-4-4 6-6m10-2h-4V4m4 4-6 6m-10 6v-4h4m-4 4 6-6m10-2v4h-4m4-4-6 6" />
          </svg>
        </button>
      </div>

      <div className="flex-grow min-h-0">
        <MeetingRoom
          meeting={meeting}
          users={users}
          onLeave={onClose}
          onOpenPanel={() => {}}
        />
      </div>
    </div>
  );
}

