import React, { useEffect, useState } from 'react';
// Fix: Use ES module import for Vite asset handling
import popupSound from '../../assets/popup.mp3';

export default function FloatingNotification({
  id,
  title,
  message,
  type = 'info', // 'success', 'error', 'warning', 'info'
  duration = 5000,
  onClose,
  icon = null,
  actionLabel = null,
  onAction = null,
}) {
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    // Play notification sound
    try {
      const audio = new Audio(popupSound);
      const playPromise = audio.play();

      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          // Auto-play was prevented or file not found
          console.log('Sound play prevented:', err);
        });
      }
    } catch (e) {
      console.log('Audio error:', e);
    }

    // Auto-dismiss after duration
    const timer = setTimeout(() => {
      setIsExiting(true);
      setTimeout(() => onClose(id), 300); // allow exit animation
    }, duration);

    return () => clearTimeout(timer);
  }, [id, duration, onClose]);

  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => onClose(id), 300);
  };

  const bgColor = {
    success: 'bg-green-50 border-green-300',
    error: 'bg-red-50 border-red-300',
    warning: 'bg-yellow-50 border-yellow-300',
    info: 'bg-blue-50 border-blue-300',
    attendance: 'bg-white border border-gray-100 shadow-2xl', // Modern white card
  }[type] || 'bg-gray-50 border-gray-300';

  const textColor = {
    success: 'text-green-800',
    error: 'text-red-800',
    warning: 'text-yellow-800',
    info: 'text-blue-800',
    attendance: 'text-gray-900', // Dark text
  }[type] || 'text-gray-800';

  const iconBg = {
    success: 'bg-green-100',
    error: 'bg-red-100',
    warning: 'bg-yellow-100',
    info: 'bg-blue-100',
    attendance: 'bg-gray-50', // Subtle icon bg
  }[type] || 'bg-gray-100';

  const defaultIcon = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ',
    attendance: '🕒',
  }[type] || '•';

  return (
    <div
      className={`fixed top-6 right-6 max-w-sm transform transition-all duration-300 ${isExiting ? 'translate-x-96 opacity-0' : 'translate-x-0 opacity-100'
        }`}
      style={{ zIndex: 9999 + (id || 0) }}
    >
      <div className={`border rounded-lg shadow-lg p-4 flex gap-3 ${bgColor}`}>
        {/* Icon */}
        <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-bold ${iconBg} ${textColor}`}>
          {icon || defaultIcon}
        </div>

        {/* Content */}
        <div className="flex-1">
          <h4 className={`font-semibold ${textColor}`}>{title}</h4>
          {message && <p className={`text-sm ${textColor} opacity-80`}>{message}</p>}
        </div>

        {/* Action button or close */}
        <div className="flex gap-2 flex-shrink-0">
          {actionLabel && onAction && (
            <button
              onClick={() => {
                onAction();
                handleClose();
              }}
              className={`text-sm font-semibold px-3 py-1 rounded transition ${textColor} hover:opacity-75`}
            >
              {actionLabel}
            </button>
          )}
          <button
            onClick={handleClose}
            className={`text-sm font-bold ${textColor} hover:opacity-50 transition`}
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
