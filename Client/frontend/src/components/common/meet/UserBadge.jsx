// src/components/common/meet/UserBadge.jsx
import React from "react";
import UserAvatar from "./UserAvatar";

export default function UserBadge({ user, status }) {
  const statusClasses =
    status === "Available"
      ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400 border border-green-200 dark:border-green-800"
      : status === "Away"
      ? "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-800"
      : "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400 border border-red-200 dark:border-red-800";

  return (
    <div className="flex items-center space-x-2 p-2 rounded-lg transition duration-200 hover:bg-gray-50 dark:hover:bg-slate-800 cursor-pointer">
      <UserAvatar user={user} small />
      <div className="flex-grow">
        <div className="font-semibold text-gray-800 dark:text-gray-200">
          {user.name}{" "}
          <span className="text-xs text-gray-500 dark:text-gray-500">({user.role})</span>
        </div>
      </div>
      <div className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusClasses}`}>
        {status}
      </div>
    </div>
  );
}