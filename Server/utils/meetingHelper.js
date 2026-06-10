import crypto from 'crypto';

// 8-byte key for DES
// Using a fixed key for persistence
const KEY = Buffer.from('crm2026!', 'utf8'); // Exactly 8 bytes

/**
 * Encrypt Numeric ID to Hex Code
 * Uses DES-ECB (8-byte block) for short codes (~16 hex chars)
 */
export const encodeMeetingId = (id) => {
    if (!id) return null;
    try {
        const cipher = crypto.createCipheriv('des-ecb', KEY, null);

        // Pad ID to 8 bytes (DES block size) with spaces or zeros
        // We use space padding for simplicity in trimming later
        // Max ID length 8 digits? Safe for now.
        let strId = String(id);
        if (strId.length > 8) return strId; // Fallback if too huge

        strId = strId.padEnd(8, ' ');

        let encrypted = cipher.update(strId, 'utf8', 'hex');
        encrypted += cipher.final('hex');

        // Format: xxxx-xxxx-xxxx-xxxx (16 chars)
        // Insert hyphens for readability
        // e.g. a1b2c3d4e5f6g7h8 -> a1b2-c3d4-e5f6-g7h8
        const p1 = encrypted.substring(0, 4);
        const p2 = encrypted.substring(4, 8);
        const p3 = encrypted.substring(8, 12);
        const p4 = encrypted.substring(12, 16);

        return `${p1}-${p2}-${p3}-${p4}`;
    } catch (e) {
        console.error("ID Encode Error:", e);
        return id;
    }
};

/**
 * Decrypt Hex Code to Numeric ID
 */
export const decodeMeetingId = (code) => {
    if (!code) return null;
    try {
        // Remove hyphens
        const cleanCode = code.replace(/-/g, '');

        if (cleanCode.length !== 16) {
            // Not a valid DES encryption (must be 16 hex chars / 8 bytes)
            // It might be a raw ID if previously used?
            // Return as represents if numeric
            if (!isNaN(code)) return code;
            return null;
        }

        const decipher = crypto.createDecipheriv('des-ecb', KEY, null);
        decipher.setAutoPadding(false); // We handled padding manually

        let decrypted = decipher.update(cleanCode, 'hex', 'utf8');
        decrypted += decipher.final('utf8');

        // Trim spaces
        return decrypted.trim();
    } catch (e) {
        // console.error("ID Decode Error:", e);
        // If decryption fails, maybe it was a raw ID?
        return code;
    }
};
