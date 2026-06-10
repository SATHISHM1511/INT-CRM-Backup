
import { io } from "socket.io-client";
import fetch from "node-fetch";

const SERVER_URL = "http://localhost:5000";
const PROJECT_ID = 1; // Assuming project ID 1 exists
const ADMIN_TOKEN = "test_token"; // We might need a real token or mock auth

// Mock socket client
const socket = io(SERVER_URL, {
    query: { role: "admin", email: "admin@madeit.com", id: 1 }
});

console.log("Waiting for connection...");

socket.on("connect", async () => {
    console.log("✅ Connected to Socket.IO");

    // Setup listener
    socket.on("dashboard-update", (data) => {
        console.log("📩 Received Event:", data);
        if (data.type === "project_reply") {
            console.log("✅ SUCCESS: Project Reply Event Received!");
            console.log("Reply Content:", data.reply.message);
            process.exit(0);
        }
    });

    // Login to get token (optional, or assuming we bypass auth for test?)
    // Actually, we need a valid token for the API call.
    // Let's assume we can get one or just try the call if I can mock it.
    // For now, let's try to just listen. State that user needs to manually trigger if I can't auth.
    // Better: Login as admin first.

    try {
        const loginRes = await fetch(`${SERVER_URL}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "admin@madeit.com", password: "123" }) // Trying standard creds
            // Wait, password might be different. I'll read DB or try my luck.
            // Previous artifacts said admin@madeit.com / 123456
        });

        let token;
        if (loginRes.status === 401) {
            // Try 123456
            const loginRes2 = await fetch(`${SERVER_URL}/api/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: "admin@madeit.com", password: "123456" })
            });
            const data2 = await loginRes2.json();
            token = data2.token;
        } else {
            const data = await loginRes.json();
            token = data.token;
        }

        if (!token) {
            console.error("❌ Login Failed");
            process.exit(1);
        }

        console.log("🔑 Authenticated. Posting Reply...");

        // Post Reply
        const res = await fetch(`${SERVER_URL}/api/projects/${PROJECT_ID}/reply`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ message: "Socket Test Message " + Date.now() })
        });

        const replyData = await res.json();
        console.log("📤 Reply Posted HTTP:", res.status, replyData);

    } catch (e) {
        console.error("Error:", e);
    }
});
