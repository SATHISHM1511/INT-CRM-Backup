const API_URL = "http://localhost:5000/api";

(async () => {
    try {
        console.log("1. Logging in as Sathish (developer4@madeit.com)...");
        const loginRes = await fetch(`${API_URL}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "developer4@madeit.com", password: "123456" }),
        });

        if (!loginRes.ok) {
            console.error("Login failed:", loginRes.status, await loginRes.text());
            process.exit(1);
        }

        const loginData = await loginRes.json();
        const { token, user } = loginData;
        console.log("Login Success! Token received.");
        console.log("Employee ID:", user.id);

        // 2. Fetch Dashboard Stats
        console.log(`2. Fetching Dashboard Stats for Employee ID: ${user.id}...`);
        const statsRes = await fetch(`${API_URL}/employees/dashboard-stats?employeeId=${user.id}`, {
            headers: { Authorization: `Bearer ${token}` },
        });

        if (!statsRes.ok) {
            console.error("Fetch Stats failed:", statsRes.status, await statsRes.text());
            process.exit(1);
        }

        const stats = await statsRes.json();
        console.log("\nEmployee Dashboard Data:", JSON.stringify(stats, null, 2));

    } catch (err) {
        console.error("Error:", err);
    }
})();
