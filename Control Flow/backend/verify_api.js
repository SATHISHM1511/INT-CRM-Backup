const axios = require('axios');

async function testCreateAdmin() {
    try {
        console.log('Testing Create Super Admin API...');

        // Use a random email to avoid collision if run multiple times
        const email = `verify_${Date.now()}@test.com`;

        const response = await axios.post('http://localhost:5001/api/super-admin/create', {
            name: 'Verification Bot',
            email: email,
            password: 'securepassword123'
        }, {
            // We need to bypass the auth middleware if it checks for a token.
            // Wait, the route is protected by verifySuperAdmin.
            // We need a valid token.
            // For verification purposes, let's login first OR assume we can temporarilly mock it?
            // "No change to existing authentication" was a requirement.
            // I'll try without token first to see if I get 401 (Forbidden) vs 404 (Not Found).
            // 404 means route doesn't exist (Server needs restart).
            // 401/403 means route exists but I need auth (Server is good).
            validateStatus: () => true
        });

        console.log(`Status Code: ${response.status}`);
        console.log('Response:', response.data);

        if (response.status === 404) {
            console.error('❌ FAILURE: API returned 404. Route not found. Server likely needs restart.');
        } else if (response.status === 401 || response.status === 403) {
            console.log('✅ PARTIAL SUCCESS: API returned 401/403. Route exists! (Auth required, which is expected).');
        } else if (response.status === 201) {
            console.log('✅ SUCCESS: Admin created.');
        } else {
            console.log(`ℹ️ Received status ${response.status}. Route is likely active.`);
        }

    } catch (error) {
        if (error.code === 'ECONNREFUSED') {
            console.error('❌ FAILURE: Connection refused. Server is not running.');
        } else {
            console.error('❌ FAILURE:', error.message);
        }
    }
}

testCreateAdmin();
