// src/components/common/meet/ParticipantsList.jsx
import React from "react";

export default function ParticipantsList({
  participants,
  activeSpeakerId,
  isMicOn,
  onClose,
  onToggleMic,
  onToggleCamera,
  onRemove,
}) {
  return (
    <div className="w-80 bg-white h-full shadow-xl border-l flex flex-col">
      {/* HEADER */}
      <div className="flex items-center justify-between p-4 border-b">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">Participants</h2>
          <p className="text-xs text-gray-500">{participants.length} total</p>
        </div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="text-gray-600 hover:text-black text-xl leading-none"
        >
          ×
        </button>
      </div>

      {/* LIST */}
      <div className="flex-grow overflow-y-auto p-3 space-y-2">
        {participants.map((user) => {
          const isSpotlight = user.id === activeSpeakerId;
          const isYou = user.isCurrentUser === true;

          return (
            <div
              key={user.id}
              className="flex items-center gap-3 p-2 rounded-lg border hover:bg-gray-100 transition"
            >
              {/* Avatar bubble */}
              <div
                className={`flex items-center justify-center w-9 h-9 rounded-full text-white font-bold ${user.avatarColor}`}
              >
                {user.initials}
              </div>

              {/* Name + labels */}
              <div className="flex flex-col flex-grow">
                <span className="text-sm font-semibold text-gray-800">
                  {user.name}
                  {isYou && <span className="text-blue-600 text-xs ml-1">(You)</span>}
                </span>

                <div className="flex items-center gap-1 text-xs text-gray-500">
                  {isSpotlight && (
                    <span className="text-yellow-600 font-semibold">⭐ Spotlight</span>
                  )}

                  {!user.mic && (
                    <span className="text-red-600 font-bold">Muted</span>
                  )}

                  {user.camera === false && (
                    <span className="text-gray-600 font-medium">Video Off</span>
                  )}
                </div>
              </div>

              {/* Right side: controls */}
              {isYou ? (
                <span
                  className={`ml-auto text-xs px-2 py-0.5 rounded-full ${
                    isMicOn
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-600"
                  }`}
                >
                  {isMicOn ? "Mic On" : "Muted"}
                </span>
              ) : (
                <div className="ml-auto flex items-center gap-2">
                  {onToggleMic && (
                    <button
                      type="button"
                      onClick={() => onToggleMic(user.id)}
                      className={`text-xs px-2 py-1 rounded-full border ${
                        user.mic
                          ? "bg-white text-gray-700 hover:bg-gray-100"
                          : "bg-red-600 text-white border-red-600 hover:bg-red-700"
                      }`}
                    >
                      {user.mic ? "Mute" : "Unmute"}
                    </button>
                  )}

                  {onToggleCamera && (
                    <button
                      type="button"
                      onClick={() => onToggleCamera(user.id)}
                      className={`text-xs px-2 py-1 rounded-full border ${
                        user.camera
                          ? "bg-white text-gray-700 hover:bg-gray-100"
                          : "bg-gray-700 text-white border-gray-700 hover:bg-gray-800"
                      }`}
                    >
                      {user.camera ? "Video Off" : "Video On"}
                    </button>
                  )}

                  {onRemove && (
                    <button
                      type="button"
                      onClick={() => onRemove(user.id)}
                      className="text-xs px-2 py-1 rounded-full bg-red-700 text-white hover:bg-red-800 border border-red-800"
                    >
                      Remove
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
