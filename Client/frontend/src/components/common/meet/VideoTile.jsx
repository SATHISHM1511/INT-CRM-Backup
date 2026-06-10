// src/components/common/meet/VideoTile.jsx
import React from "react";
import { ACTIVE_USER_ID } from "./mockData";

export default function VideoTile({ user, active }) {
  return (
    <div
      className="
        relative 
        w-full h-full 
        rounded-xl 
        bg-[#1C1F26] 
        flex items-center justify-center
        shadow-lg 
        overflow-hidden
      "
      style={{
        border: active ? "3px solid #1DA1F2" : "1px solid #2A2D35",
      }}
    >
      {/* INITIALS */}
      <div
        className="text-white font-bold"
        style={{ fontSize: "3rem" }}
      >
        {user.initials}
      </div>

      {/* NAME BOTTOM LEFT */}
      <div className="absolute bottom-2 left-2 bg-black/50 px-3 py-1 rounded text-white text-xs">
        {user.name}
      </div>

      {/* MUTE / PERM DENIED */}
      {user.id === ACTIVE_USER_ID && (
        <div className="absolute top-2 right-2 bg-red-600 px-2 py-1 text-xs rounded text-white">
          Muted
        </div>
      )}
    </div>
  );
}
