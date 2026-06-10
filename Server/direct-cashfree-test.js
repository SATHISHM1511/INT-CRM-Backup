// Direct Cashfree API test with exact specification
import axios from 'axios';

// EXACT credentials from your .env (hardcoded for this test)
const APP_ID = '929608d3f4daed7cb846dc7bfb806929';
const SECRET_KEY = '105138083757ed8a5986a19bc60280831501';

console.log('═══════════════════════════════════════════════');
console.log('DIRECT CASHFREE API TEST');
console.log('═══════════════════════════════════════════════');
console.log('APP_ID:', APP_ID);
console.log('SECRET_KEY:', SECRET_KEY);
console.log('═══════════════════════════════════════════════\n');

async function directTest() {
    try {
        const url = 'https://sandbox.cashfree.com/pg/orders';

        // EXACT headers as per Cashfree PG API v2023-08-01
        const headers = {
            'x-client-id': APP_ID,
            'x-client-secret': SECRET_KEY,
            'x-api-version': '2023-08-01',
            'Content-Type': 'application/json'
        };

        // EXACT payload format
        const payload = {
            order_id: `TEST_ORD_${Date.now()}`,
            order_amount: 79,
            order_currency: 'INR',
            customer_details: {
                customer_id: 'admin_1',
                customer_email: 'admin@test.com',
                customer_phone: '9999999999'
            }
        };

        console.log('REQUEST DETAILS:');
        console.log('URL:', url);
        console.log('Headers:', JSON.stringify(headers, null, 2));
        console.log('Payload:', JSON.stringify(payload, null, 2));
        console.log('\nSending request...\n');

        const response = await axios.post(url, payload, { headers });

        console.log('═══════════════════════════════════════════════');
        console.log('✅ SUCCESS!');
        console.log('═══════════════════════════════════════════════');
        console.log('Status:', response.status);
        console.log('Response:', JSON.stringify(response.data, null, 2));
        console.log('\npayment_session_id:', response.data.payment_session_id);
        console.log('\n✅ Your Cashfree integration is WORKING!');

    } catch (error) {
        console.log('═══════════════════════════════════════════════');
        console.log('❌ FAILED!');
        console.log('═══════════════════════════════════════════════');

        if (error.response) {
            console.log('Status:', error.response.status);
            console.log('Error:', JSON.stringify(error.response.data, null, 2));
            console.log('Headers:', error.response.headers);

            if (error.response.status === 401) {
                console.log('\n❌ AUTHENTICATION FAILED (401)');
                console.log('\n🔍 DIAGNOSIS:');
                console.log('Your APP_ID and SECRET_KEY are INVALID for Cashfree Sandbox.');
                console.log('\n📋 ACTION REQUIRED:');
                console.log('1. Go to: https://merchant.cashfree.com/merchants/login');
                console.log('2. Login with your account');
                console.log('3. Go to: Developers → API Keys (or Credentials)');
                console.log('4. Make sure you select TEST/SANDBOX environment');
                console.log('5. Copy the EXACT App ID and Secret Key');
                console.log('6. Update your .env file');
                console.log('\n⚠️ NOTE: If you don\'t have a Cashfree account, create one first!');
                console.log('🔗 https://www.cashfree.com/payment-gateway/');
            }
        } else {
            console.log('Error:', error.message);
        }
    }
}

directTest();
