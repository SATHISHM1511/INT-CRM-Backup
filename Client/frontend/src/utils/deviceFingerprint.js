import { v4 as uuidv4 } from 'uuid';

/**
 * Generates or retrieves a persistent device identifier.
 * Also collects browser signals.
 */
export const getClientFingerprint = () => {
    let deviceId = localStorage.getItem('device_fingerprint_id');
    if (!deviceId) {
        deviceId = uuidv4();
        localStorage.setItem('device_fingerprint_id', deviceId);
    }
    return deviceId;
};

/**
 * Returns browser info for display.
 */
export const getBrowserInfo = () => {
    const ua = navigator.userAgent;
    let os = "Unknown OS";
    if (ua.indexOf("Win") !== -1) os = "Windows";
    if (ua.indexOf("Mac") !== -1) os = "macOS";
    if (ua.indexOf("Linux") !== -1) os = "Linux";
    if (ua.indexOf("Android") !== -1) os = "Android";
    if (ua.indexOf("like Mac") !== -1) os = "iOS";

    return {
        os,
        userAgent: ua,
        screen: `${window.screen.width}x${window.screen.height}`
    };
};
