// src/components/common/meet/IconButton.jsx
import React from "react";

export default function IconButton({
  icon,
  label,
  onClick,
  color = "bg-gray-700",
  active = false,
  disabled = false,
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={`flex flex-col items-center justify-center w-20 h-16 p-2 rounded-xl shadow-lg transition-all duration-200 ${
        disabled
          ? "bg-gray-400 cursor-not-allowed"
          : active
          ? "bg-sky-600 text-white"
          : `${color} text-white hover:bg-gray-800 active:scale-95`
      }`}
    >
      {icon}
      <span className="text-xs mt-1 font-medium">{label}</span>
    </button>
  );
}
