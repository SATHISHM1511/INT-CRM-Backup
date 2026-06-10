
const BASE_URL = 'http://localhost:5000/api';
// Credentials
const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_PASS = '123456';
const EMP_EMAIL = 'testemp@example.com';
const EMP_PASS = '123456';

async function login(email, password, role) {
    const res = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`Login failed for ${role}: ${JSON.stringify(data)}`);
    return data;
}

async function verify() {
    try {
        console.log("🔐 Logging in...");
        const adminAuth = await login(ADMIN_EMAIL, ADMIN_PASS, 'admin');
        const empAuth = await login(EMP_EMAIL, EMP_PASS, 'employee');
        const adminToken = adminAuth.token;
        const empToken = empAuth.token;

        console.log("✅ Logged in.");

        // 1. Clock In (Employee)
        console.log("⏰ Clocking In...");
        const clockInRes = await fetch(`${BASE_URL}/time/login`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${empToken}` }
        });
        const clockInData = await clockInRes.json();
        console.log("✅ Clock In Response:", clockInData);

        // 2. Fetch Messages as Admin (Type: attendance)
        console.log("👀 Fetching Attendance Messages as Admin...");
        const msgRes = await fetch(`${BASE_URL}/chat/messages?type=attendance`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        const messages = await msgRes.json();

        const clockInMsg = messages.find(m => m.sub_type === 'clock_in' && m.sender_role === 'employee');
        if (clockInMsg) {
            console.log("✅ FOUND Clock In Message:\n", JSON.stringify(clockInMsg, null, 2));
            if (clockInMsg.status) console.log(`   Status: ${clockInMsg.status}`);
        } else {
            console.error("❌ Clock In Message NOT FOUND!");
            console.log("All Attendance Messages:", messages);
        }

        // 3. Clock Out (Employee)
        console.log("🛑 Clocking Out...");
        const clockOutRes = await fetch(`${BASE_URL}/time/logout`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${empToken}` }
        });
        const clockOutData = await clockOutRes.json();
        console.log("✅ Clock Out Response:", clockOutData);

        // 4. Fetch Messages Again
        const msgRes2 = await fetch(`${BASE_URL}/chat/messages?type=attendance`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        const messages2 = await msgRes2.json();
        const clockOutMsg = messages2.find(m => m.sub_type === 'clock_out' && m.sender_role === 'employee');
        if (clockOutMsg) {
            console.log("✅ FOUND Clock Out Message:\n", JSON.stringify(clockOutMsg, null, 2));
        } else {
            console.error("❌ Clock Out Message NOT FOUND!");
        }

    } catch (err) {
        console.error("❌ Verification Failed:", err);
    }
}

verify();
