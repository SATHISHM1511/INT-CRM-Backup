const API_URL = "http://localhost:5000/api";

(async () => {
    try {
        console.log("1. Logging in...");
        const loginRes = await fetch(`${API_URL}/admin/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "admin@example.com", password: "admin123" })
        });

        if (!loginRes.ok) throw new Error(`Login failed: ${loginRes.statusText}`);
        const loginData = await loginRes.json();
        const token = loginData.token;
        console.log("✅ Login successful. Token obtained.");

        console.log("2. Fetching Dashboard Stats...");
        const statsRes = await fetch(`${API_URL}/admin/dashboard-stats`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        if (!statsRes.ok) throw new Error(`Stats fetch failed: ${statsRes.statusText}`);
        const statsData = await statsRes.json();

        console.log("✅ Stats fetched successfully:");
        console.log(JSON.stringify(statsData, null, 2));

    } catch (err) {
        console.error("❌ Error:", err.message);
    }
})();
