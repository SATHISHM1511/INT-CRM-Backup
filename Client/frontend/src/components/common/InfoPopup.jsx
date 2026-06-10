import React from "react";
import { Info } from "lucide-react";

export default function InfoPopup({ show, message, onClose }) {
  if (!show) return null;

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999]">
      <div className="bg-white shadow-lg rounded-lg px-4 py-3 w-[300px] relative border">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-2 right-2 text-gray-500 hover:text-gray-700"
        >
          ✕
        </button>

        {/* Content */}
        <div className="flex items-center gap-3">
          <div className="text-blue-500 bg-blue-100 p-2 rounded-full">
            <Info className="w-5 h-5" />
          </div>

          <p className="text-gray-700 text-sm font-medium">{message}</p>
        </div>

        {/* Bottom Loading Bar */}
        <div className="mt-3 h-1 w-full bg-blue-100 overflow-hidden rounded">
          <div className="h-full bg-blue-500 animate-slide"></div>
        </div>
      </div>
    </div>
  );
}
