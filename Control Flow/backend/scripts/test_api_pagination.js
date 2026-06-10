const axios = require('axios');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const SECRET = process.env.JWT_SECRET || 'supersecret12345';
const API_URL = 'http://localhost:5001/api/super-admin/activities/login-history?page=1&limit=5';

// Generate Token
const token = jwt.sign(
    { id: 1, role: 'super_admin', email: 'admin@skandax.com' },
    SECRET,
    { expiresIn: '1h' }
);

async function testApi() {
    try {
        console.log("Testing Pagination API:", API_URL);
        const res = await axios.get(API_URL, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log("✅ API Status:", res.status);
        console.log("✅ Response Keys:", Object.keys(res.data));
        console.log("✅ Data Length:", res.data.data ? res.data.data.length : "N/A");
        console.log("✅ Current Page:", res.data.currentPage);
        console.log("✅ Total Pages:", res.data.totalPages);
        console.log("✅ Total Records:", res.data.totalRecords);

        if (res.data.data && res.data.data.length <= 5) {
            console.log("✅ Limit 5 constraint respected.");
        } else {
            console.log("❌ Limit constraint failed.");
        }

    } catch (err) {
        if (err.response) {
            console.error("❌ API Error:", err.response.status, err.response.data);
        } else {
            console.error("❌ Network/Client Error:", err.message);
        }
    }
}

testApi();
