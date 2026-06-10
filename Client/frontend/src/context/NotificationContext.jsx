import React, { createContext, useContext, useState, useCallback } from 'react';
import FloatingNotification from '../components/common/FloatingNotification';
import { useAccessibility } from './AccessibilityContext';

const NotificationContext = createContext();

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const { screenReader } = useAccessibility();

  const showNotification = useCallback(
    ({
      title,
      message = '',
      type = 'info',
      duration = 5000,
      icon = null,
      actionLabel = null,
      onAction = null,
    }) => {
      const id = Date.now();
      setNotifications((prev) => [
        ...prev,
        { id, title, message, type, duration, icon, actionLabel, onAction },
      ]);

      // SCREEN READER & BROWSER NOTIFICATION LOGIC
      if (screenReader) {
        // 1. Text-to-Speech
        const textToRead = `${type === 'error' ? 'Error: ' : ''}${title}. ${message}`;
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel(); // Stop previous
          const utterance = new SpeechSynthesisUtterance(textToRead);
          window.speechSynthesis.speak(utterance);
        }

        // 2. Browser Notification (Background support)
        if (Notification.permission === 'granted' && document.hidden) {
          new Notification(title, {
            body: message,
            icon: '/skandax_logo.png' // Optional: Add app icon
          });
        }
      }

      return id;
    },
    [screenReader]
  );

  const removeNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  return (
    <NotificationContext.Provider value={{ showNotification, removeNotification }}>
      {children}

      {/* Render all floating notifications */}
      <div>
        {notifications.map((n) => (
          <FloatingNotification
            key={n.id}
            id={n.id}
            title={n.title}
            message={n.message}
            type={n.type}
            duration={n.duration}
            icon={n.icon}
            actionLabel={n.actionLabel}
            onAction={n.onAction}
            onClose={removeNotification}
          />
        ))}
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within NotificationProvider');
  }
  return context;
}
