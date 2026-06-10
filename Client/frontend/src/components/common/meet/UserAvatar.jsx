// src/components/common/meet/UserAvatar.jsx
import React from "react";

/**
 * UserAvatar Component
 * Displays user profile image or fallback initial avatar
 * 
 * @param {Object} user - User object with name and photo
 * @param {boolean} small - Use small size (deprecated, use size prop)
 * @param {string} size - Size variant: 'xs', 'sm', 'md', 'lg'
 * @param {string} className - Additional CSS classes
 */
export default function UserAvatar({ user, small = false, size, className = "", ...rest }) {
  // Determine size class
  let sizeClass = "w-10 h-10 text-sm"; // default (md)

  if (size === "xs") {
    sizeClass = "w-6 h-6 text-[10px]";
  } else if (size === "sm" || small) {
    sizeClass = "w-8 h-8 text-xs";
  } else if (size === "lg") {
    sizeClass = "w-12 h-12 text-base";
  }

  // If user has a photo, display it
  if (user?.photo || user?.profileImage) {
    return (
      <img
        src={user.photo || user.profileImage}
        alt={user.name || "User"}
        className={`rounded-full object-cover border border-gray-200 shadow-sm ${sizeClass} ${className}`}
        {...rest}
      />
    );
  }

  // Fallback: Generate initials and color
  const name = user?.name || "?";
  const initials = user?.initials || name.split(" ").map(n => n.charAt(0).toUpperCase()).slice(0, 2).join("");

  // Generate consistent background color based on name
  const colors = [
    "bg-blue-500",
    "bg-green-500",
    "bg-purple-500",
    "bg-pink-500",
    "bg-indigo-500",
    "bg-red-500",
    "bg-yellow-500",
    "bg-teal-500",
  ];

  const colorIndex = name.charCodeAt(0) % colors.length;
  const bgColor = colors[colorIndex];

  return (
    <div
      className={`flex items-center justify-center font-bold text-white rounded-full shadow-sm ${bgColor} ${sizeClass} shrink-0 ${className}`}
      {...rest}
    >
      {initials}
    </div>
  );
}
