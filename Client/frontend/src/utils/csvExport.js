import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "./dateUtils";
/**
 * Converts an array of objects to a CSV string and triggers a download.
 * @param {Array} data - Array of objects containing the data.
 * @param {string} filename - The name of the file to download.
 */
export const downloadCSV = (data, filename) => {
    if (!data || !data.length) {
        alert("No data available to export.");
        return;
    }

    // Define Headers
    const headers = ["Name", "Role", "Date", "Login Time", "Logout Time", "Total Hours", "Type of Work", "Status"];

    // Convert Data to CSV Rows
    const csvRows = data.map(row => {
        // Helper to format 12h time for CSV if needed (or keep raw if preferred, but usually display match is best)
        const formatTime = (isoString) => {
            if (!isoString) return "-";
            return formatTimeOnly(isoString);
        };

        const values = [
            `"${row.name}"`, // Quote strings to handle commas
            `"${row.role}"`,
            `"${row.date}"`,
            `"${formatTime(row.loginTime)}"`,
            `"${formatTime(row.logoutTime)}"`,
            `"${row.totalHours}"`,
            `"${row.typeOfWork}"`,
            `"${row.status}"`
        ];
        return values.join(",");
    });

    // Add Headers to beginning
    const csvContent = [headers.join(","), ...csvRows].join("\n");

    // Create Blob and Trigger Download
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};
