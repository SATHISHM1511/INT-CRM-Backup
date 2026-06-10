import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

// Load plugins
dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Format timestamp safely for the frontend, ensuring UTC is appropriately matched to user timezone.
 *
 * @param {string|Date|number} timestamp - The incoming timestamp
 * @param {string} format - Optional format override. Defaults to 'MM/DD/YYYY, hh:mm A'
 * @returns {string} - The safely formatted date-time string
 */
export const formatUserTimezone = (timestamp, format = 'DD/MM/YYYY, h:mm:ss A') => {
    if (!timestamp) return 'N/A';
    
    // Automatically detect the user's timezone from browser
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    try {
        // We parse the incoming timestamp as UTC to avoid Local-assumed shifts by new Date() 
        // This handles cases where timestamps like '2026-03-11 04:30:00' are missing 'Z' suffix
        const dt = typeof timestamp === 'string' && timestamp.length <= 19 && !timestamp.endsWith('Z') 
            ? dayjs.utc(timestamp) 
            : dayjs(timestamp); // IF it's ISO (with Z) or Number, dayjs handles it correctly out-of-the-box
            
        if (!dt.isValid()) return 'Invalid Date';
            
        // Convert to detected local timezone
        return dt.tz(userTimezone).format(format);
    } catch (e) {
        return formatUserTimezone(timestamp);
    }
};

/**
 * Get just the Date component safely formatted
 */
export const formatDateOnly = (timestamp, format = 'DD/MM/YYYY') => {
    if (!timestamp) return 'N/A';
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const dt = typeof timestamp === 'string' && timestamp.length <= 19 && !timestamp.endsWith('Z') ? dayjs.utc(timestamp) : dayjs(timestamp);
    return dt.isValid() ? dt.tz(userTimezone).format(format) : formatDateOnly(timestamp);
};

/**
 * Get just the Time component safely formatted
 */
export const formatTimeOnly = (timestamp, format = 'hh:mm A') => {
    if (!timestamp) return 'N/A';
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const dt = typeof timestamp === 'string' && timestamp.length <= 19 && !timestamp.endsWith('Z') ? dayjs.utc(timestamp) : dayjs(timestamp);
    return dt.isValid() ? dt.tz(userTimezone).format(format) : formatTimeOnly(timestamp);
};

/**
 * Return User's detected timezone standard name
 */
export const getUserTimezoneString = () => {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
};
