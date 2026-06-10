
const API_BASE = `${import.meta.env.VITE_CONTROL_FLOW_BACKEND_URL}/api`;

export const fetchWithAuth = async (endpoint, options = {}) => {
    const token = localStorage.getItem("cf_token") || localStorage.getItem("authToken"); // Try both

    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
    };

    const res = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
    });

    if (!res.ok) {
        if (res.status === 401) {
            console.warn("Unauthorized API call to " + endpoint);
            // window.location.href = "/login"; // Optional: Redirect
        }
        throw new Error(`API Error ${res.status}: ${res.statusText}`);
    }

    return res.json();
};
