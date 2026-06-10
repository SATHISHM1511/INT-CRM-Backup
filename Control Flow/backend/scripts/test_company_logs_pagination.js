const axios = require('axios');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const SECRET = process.env.JWT_SECRET || 'supersecret12345';
const API_URL = 'http://localhost:5001/api/super-admin/activities/company-logs?page=1&limit=5';

// Generate Token
const token = jwt.sign(
    { id: 1, role: 'super_admin', email: 'admin@skandax.com' },
    SECRET,
    { expiresIn: '1h' }
);

async function testCompanyLogsApi() {
    try {
        console.log("Testing Company Logs API:", API_URL);
        const res = await axios.get(API_URL, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log("✅ API Status:", res.status);
        console.log("✅ Response Keys:", Object.keys(res.data));
        console.log("✅ Data Length:", res.data.data ? res.data.data.length : "N/A");
        console.log("✅ Current Page:", res.data.currentPage);
        console.log("✅ Total Pages:", res.data.totalPages);
        console.log("✅ Total Records:", res.data.totalRecords);

        if (res.data.data && res.data.data.length > 0) {
            console.log("✅ Sample Record:", res.data.data[0]);
            if (res.data.data[0].created_at) console.log("✅ timestamp aliased to created_at correctly");
            else console.log("❌ timestamp NOT aliased");
        }

    } catch (err) {
        if (err.response) {
            console.error("❌ API Error:", err.response.status, err.response.data);
        } else {
            console.error("❌ Network/Client Error:", err.message);
        }
    }
}

testCompanyLogsApi();
