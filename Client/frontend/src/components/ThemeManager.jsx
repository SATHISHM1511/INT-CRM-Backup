import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAccessibility } from '../context/AccessibilityContext';

export default function ThemeManager() {
    const { darkMode } = useAccessibility();
    const location = useLocation();

    useEffect(() => {
        // We only want to apply the dark theme to dashboard/internal routes.
        // The landing page ('/') and login page ('/login') should ALWAYS remain in the default (light) theme.
        const isDashboard = location.pathname.startsWith('/admin') ||
            location.pathname.startsWith('/employee') ||
            location.pathname.startsWith('/call');

        if (darkMode && isDashboard) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [darkMode, location.pathname]);

    return null;
}
