const axios = require('axios');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const SECRET = process.env.JWT_SECRET || 'supersecret12345';
const API_URL = 'http://localhost:5001/api/super-admin/activities/login-history';

// Generate Token
const token = jwt.sign(
    { id: 1, role: 'super_admin', email: 'admin@skandax.com' },
    SECRET,
    { expiresIn: '1h' }
);

async function testApi() {
    try {
        console.log("Testing API:", API_URL);
        const res = await axios.get(API_URL, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log("✅ API Status:", res.status);
        console.log("✅ Data Length:", res.data.length);
        if (res.data.length > 0) {
            console.log("Sample:", res.data[0]);
        } else {
            console.log("⚠️ Zero rows returned.");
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
