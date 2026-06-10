// import fetch from "node-fetch";

const BASE_URL = "http://localhost:5000/api";

// Helper to login as admin
async function loginAdmin() {
    const res = await fetch(`${BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "testadmin@madeit.com", password: "123456" })
    });
    const data = await res.json();
    return data.token;
}

(async () => {
    try {
        console.log("Logging in as Admin...");
        const token = await loginAdmin();
        console.log("✅ Admin Logged In");

        console.log("Creating Announcement...");
        const createRes = await fetch(`${BASE_URL}/announcements/create`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                title: "Test Announcement " + Date.now(),
                message: "This is a test message",
                type: "critical",
                audience: "all"
            })
        });

        const createData = await createRes.json();
        console.log("Create Response:", createData);

        if (createRes.status !== 200) throw new Error("Failed to create announcement");

        console.log("Fetching Announcements...");
        const fetchRes = await fetch(`${BASE_URL}/announcements/all`, {
            headers: { "Authorization": `Bearer ${token}` }
        });

        const announcements = await fetchRes.json();
        console.log(`Fetched ${announcements.length} announcements.`);

        const found = announcements.find(a => a.title === createData.notification.title);

        if (found && found.priority === "critical") {
            console.log("✅ Announcement verified successfully!");
            console.log("Title:", found.title);
            console.log("Priority:", found.priority);
        } else {
            console.error("❌ Announcement verification failed!");
            console.log("Found:", found);
        }

    } catch (err) {
        console.error("Error:", err);
    }
})();
