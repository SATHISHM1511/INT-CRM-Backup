const API_URL = "http://localhost:5000/api";

(async () => {
    try {
        // 1. Login
        const loginRes = await fetch(`${API_URL}/admin/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "admin@example.com", password: "admin123" }),
        });

        if (!loginRes.ok) {
            throw new Error(`Login failed: ${loginRes.statusText}`);
        }
        const loginData = await loginRes.json();
        const token = loginData.token;

        // 2. Fetch Stats
        const res = await fetch(`${API_URL}/admin/dashboard-stats`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!res.ok) {
            throw new Error(`API Error: ${res.status} ${res.statusText}`);
        }

        const data = await res.json();
        console.log("Projects Data:", JSON.stringify(data.projects, null, 2));

    } catch (err) {
        console.error("Verification Failed:", err.message);
    }
})();
