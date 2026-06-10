import React, { createContext, useContext, useState, useEffect } from 'react';

const AccessibilityContext = createContext();

export function AccessibilityProvider({ children }) {
    const [screenReader, setScreenReader] = useState(() => {
        return localStorage.getItem('acc_screenReader') === 'true';
    });

    const [voiceNav, setVoiceNav] = useState(() => {
        return localStorage.getItem('acc_voiceNav') === 'true';
    });

    const [eyeTracking, setEyeTracking] = useState(() => {
        return localStorage.getItem('acc_eyeTracking') === 'true';
    });

    // ── Dark Mode ──────────────────────────────────────────────────────────
    const [darkMode, setDarkMode] = useState(() => {
        return localStorage.getItem('crm_darkMode') === 'true';
    });

    // Persist Dark Mode preference
    useEffect(() => {
        localStorage.setItem('crm_darkMode', darkMode);
    }, [darkMode]);
    // ───────────────────────────────────────────────────────────────────────

    // Persist changes
    useEffect(() => {
        localStorage.setItem('acc_screenReader', screenReader);
        if (screenReader && Notification.permission !== 'granted') {
            Notification.requestPermission();
        }
    }, [screenReader]);

    useEffect(() => {
        localStorage.setItem('acc_voiceNav', voiceNav);
    }, [voiceNav]);

    useEffect(() => {
        localStorage.setItem('acc_eyeTracking', eyeTracking);
    }, [eyeTracking]);

    return (
        <AccessibilityContext.Provider
            value={{
                screenReader,
                setScreenReader,
                voiceNav,
                setVoiceNav,
                eyeTracking,
                setEyeTracking,
                darkMode,
                setDarkMode,
            }}
        >
            {children}
        </AccessibilityContext.Provider>
    );
}

export function useAccessibility() {
    const context = useContext(AccessibilityContext);
    if (!context) {
        throw new Error('useAccessibility must be used within AccessibilityProvider');
    }
    return context;
}
