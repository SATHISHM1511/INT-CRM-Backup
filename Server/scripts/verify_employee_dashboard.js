const API_URL = "http://localhost:5000/api";

(async () => {
    try {
        console.log("1. Logging in as Employee...");
        const loginRes = await fetch(`${API_URL}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "hr@madeit.com", password: "121212" }),
        });

        if (!loginRes.ok) {
            const errText = await loginRes.text();
            throw new Error(`Login failed: ${loginRes.status} ${errText}`);
        }
        const loginData = await loginRes.json();
        const token = loginData.token;
        const employeeId = loginData.user.employee_id || loginData.user.id;

        console.log(`✅ Login successful. Token obtained. Employee ID: ${employeeId}`);

        // 2. Fetch Stats
        console.log("2. Fetching Employee Dashboard Stats...");
        const res = await fetch(`${API_URL}/employees/dashboard-stats?employeeId=${employeeId}`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`API Error: ${res.status} ${errText}`);
        }

        const data = await res.json();
        console.log("Employee Dashboard Data:", JSON.stringify(data, null, 2));

    } catch (err) {
        console.error("Verification Failed:", err.message);
    }
})();
