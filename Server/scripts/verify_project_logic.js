
// import fetch from 'node-fetch'; // Native fetch used

const BASE_URL = 'http://localhost:5000/api';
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

        console.log("✅ Logged in Admin and Employee.");

        // 1. Create Project (Admin)
        console.log("🆕 Creating Project...");
        // Endpoint: /api/projects/create
        const pRes = await fetch(`${BASE_URL}/projects/create`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                title: "Test Visibility Project " + Date.now(),
                team_members: [EMP_EMAIL], // Add employee as member
                team_leader_email: EMP_EMAIL // Make employee TL
            })
        });
        const pData = await pRes.json();
        if (!pRes.ok) throw new Error("Create Project Failed: " + JSON.stringify(pData));
        const projectId = pData.project.id;
        console.log(`✅ Project Created: ID ${projectId}`);

        // 2. Employee Reply (Should go to Admin)
        console.log("💬 Employee Replying...");
        // Endpoint: /api/projects/:id/reply
        const replyUrl = `${BASE_URL}/projects/${projectId}/reply`;

        const replyEmp = await fetch(replyUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${empToken}` },
            body: JSON.stringify({ message: "Hello Admin, this is Emp" })
        });
        const reply1 = await replyEmp.json();
        console.log("✅ Employee Reply Sent:", reply1);


        // 3. Admin Reply (Should go to Employee)
        console.log("💬 Admin Replying...");
        // Endpoint: /api/projects/:id/reply
        const replyAdminRes = await fetch(replyUrl, { // Same URL
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
            body: JSON.stringify({ message: "Hello Emp, this is Admin" })
        });
        const reply2 = await replyAdminRes.json();
        console.log("✅ Admin Reply Sent:", reply2);

        // 4. Verify Visibility (Fetch as Admin)
        console.log("👀 Verifying Admin View...");
        // Endpoint: /api/projects
        const adminViewRes = await fetch(`${BASE_URL}/projects`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        const adminProjects = await adminViewRes.json();
        const adminProj = adminProjects.find(p => p.id === projectId);

        // Emp Reply: role=employee, receiver_role=admin. Admin matches receiver_role=admin.
        const empMsgVisible = adminProj.replies.find(r => r.message === "Hello Admin, this is Emp");
        if (empMsgVisible) console.log("✅ Admin can see Employee Reply!");
        else {
            console.error("❌ Admin CANNOT see Employee Reply!");
            console.log("Replies visible to Admin:", adminProj.replies.map(r => `${r.role}->${r.receiver_role}: ${r.message}`));
        }

        // 5. Verify Visibility (Fetch as Employee)
        console.log("👀 Verifying Employee View...");
        // Endpoint: /api/projects
        const empViewRes = await fetch(`${BASE_URL}/projects`, {
            headers: { 'Authorization': `Bearer ${empToken}` }
        });
        const empProjects = await empViewRes.json();
        const empProj = empProjects.find(p => p.id === projectId);

        // Admin Reply: role=admin, receiver_role=employee. Emp matches receiver_role=employee.
        const adminMsgVisible = empProj.replies.find(r => r.message === "Hello Emp, this is Admin");
        if (adminMsgVisible) console.log("✅ Employee can see Admin Reply!");
        else {
            console.error("❌ Employee CANNOT see Admin Reply!");
            console.log("Replies visible to Emp:", empProj.replies.map(r => `${r.role}->${r.receiver_role}: ${r.message}`));
        }

    } catch (err) {
        console.error("❌ Verification Failed:", err);
    }
}

verify();
