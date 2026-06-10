// test-cashfree.js - Standalone Cashfree API  test
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const CASHFREE_APP_ID = process.env.CASHFREE_APP_ID?.trim();
const CASHFREE_SECRET_KEY = process.env.CASHFREE_SECRET_KEY?.trim();
const CASHFREE_ENV = (process.env.CASHFREE_ENV || 'TEST').trim();
const CASHFREE_API_VERSION = (process.env.CASHFREE_API_VERSION || '2023-08-01').trim();

const BASE_URL = CASHFREE_ENV === 'PROD'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg';

console.log('═══════════════════════════════════════════════');
console.log('CASHFREE API TEST');
console.log('═══════════════════════════════════════════════');
console.log('APP_ID:', CASHFREE_APP_ID);
console.log('SECRET_KEY:', CASHFREE_SECRET_KEY?.substring(0, 15) + '...');
console.log('ENV:', CASHFREE_ENV);
console.log('API_VERSION:', CASHFREE_API_VERSION);
console.log('BASE_URL:', BASE_URL);
console.log('═══════════════════════════════════════════════\n');

async function testCashfreeAPI() {
    try {
        const url = `${BASE_URL}/orders`;

        const headers = {
            'x-client-id': CASHFREE_APP_ID,
            'x-client-secret': CASHFREE_SECRET_KEY,
            'x-api-version': CASHFREE_API_VERSION,
            'Content-Type': 'application/json'
        };

        const payload = {
            order_id: `TEST_ORD_${Date.now()}`,
            order_amount: 100.50,
            order_currency: "INR",
            customer_details: {
                customer_id: "test@example.com",
                customer_email: "test@example.com",
                customer_phone: "9999999999"
            }
        };

        console.log('Making API Request...');
        console.log('CF URL:', url);
        console.log('CF HEADERS:', JSON.stringify(headers, null, 2));
        console.log('CF PAYLOAD:', JSON.stringify(payload, null, 2));
        console.log('\n');

        const response = await axios({
            method: 'POST',
            url: url,
            headers: headers,
            data: payload
        });

        console.log('═══════════════════════════════════════════════');
        console.log('✅ SUCCESS!');
        console.log('═══════════════════════════════════════════════');
        console.log('Response Status:', response.status);
        console.log('Response Data:', JSON.stringify(response.data, null, 2));
        console.log('\n✅ Cashfree API is working correctly!');
        console.log('Payment Session ID:', response.data.payment_session_id);

    } catch (error) {
        console.log('═══════════════════════════════════════════════');
        console.log('❌ ERROR!');
        console.log('═══════════════════════════════════════════════');
        console.log('Error Message:', error.message);
        console.log('CF ERROR STATUS:', error.response?.status);
        console.log('CF ERROR DATA:', JSON.stringify(error.response?.data, null, 2));
        console.log('Response Headers:', error.response?.headers);

        console.log('\n❌ Cashfree API test failed!');
        console.log('\n⚠️  AUTHENTICATION ERROR (401)');
        console.log('This means your Cashfree credentials are invalid or mismatched.');
        console.log('\nPlease verify in Cashfree Dashboard:');
        console.log('1. Go to: https://merchant.cashfree.com/merchants/login');
        console.log('2. Navigate to: Developers → Credentials');
        console.log('3. For TEST mode, both App ID and Secret should start with TEST_');
        console.log('4. For PROD mode, App ID starts with CF_ (or numeric) and Secret has no TEST_ prefix');
        console.log('\nYour current .env shows mixed format - this will NOT work!');
    }
}

testCashfreeAPI();
