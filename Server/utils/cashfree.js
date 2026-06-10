// utils/cashfree.js
import crypto from 'crypto';
import axios from 'axios';

// Trim environment variables to remove any accidental whitespace
const CASHFREE_APP_ID = process.env.CASHFREE_APP_ID?.trim();
const CASHFREE_SECRET_KEY = process.env.CASHFREE_SECRET_KEY?.trim();
const CASHFREE_ENV = (process.env.CASHFREE_ENV || 'TEST').trim();
const CASHFREE_API_VERSION = (process.env.CASHFREE_API_VERSION || '2023-08-01').trim();

// Base URL based on environment
const BASE_URL = CASHFREE_ENV === 'PROD'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg'; // Works for TEST, SANDBOX, or any non-PROD value

// Validate configuration on module load
console.log('═══════════════════════════════════════════════');
console.log('[CASHFREE CONFIG] Module Loaded');
console.log('[CASHFREE CONFIG] APP_ID:', CASHFREE_APP_ID || 'NOT SET');
console.log('[CASHFREE CONFIG] SECRET_KEY:', CASHFREE_SECRET_KEY ? `${CASHFREE_SECRET_KEY.substring(0, 15)}...` : 'NOT SET');
console.log('[CASHFREE CONFIG] ENV:', CASHFREE_ENV);
console.log('[CASHFREE CONFIG] API_VERSION:', CASHFREE_API_VERSION);
console.log('[CASHFREE CONFIG] BASE_URL:', BASE_URL);
console.log('═══════════════════════════════════════════════');

/**
 * Create a payment order in Cashfree
 * @param {Object} orderData - Order details
 * @returns {Promise<Object>} - Order creation response
 */
export const createOrder = async (orderData) => {
    try {
        const {
            orderId,
            orderAmount,
            customerEmail,
            customerPhone
        } = orderData;

        // CASHFREE PG API v2023-08-01 - EXACT FORMAT
        const url = `${BASE_URL}/orders`;

        // Payload - strict format, order_amount MUST be number
        const payload = {
            order_id: orderId,
            order_amount: parseFloat(orderAmount),
            order_currency: "INR",
            customer_details: {
                customer_id: customerEmail || "admin_1",
                customer_email: customerEmail || "admin@company.com",
                customer_phone: String(customerPhone || "9999999999")
            }
        };

        // Headers in exact order (case-sensitive)
        const headers = {
            'x-client-id': CASHFREE_APP_ID,
            'x-client-secret': CASHFREE_SECRET_KEY,
            'x-api-version': CASHFREE_API_VERSION,
            'Content-Type': 'application/json'
        };

        // Debug logs (MANDATORY)
        console.log('═══════════════════════════════════════════════');
        console.log('[CASHFREE] Creating Order...');
        console.log('[CASHFREE] CF URL:', url);
        console.log('[CASHFREE] CF HEADERS:', JSON.stringify(headers, null, 2));
        console.log('[CASHFREE] CF PAYLOAD:', JSON.stringify(payload, null, 2));
        console.log('═══════════════════════════════════════════════');

        // Make axios call with explicit config to disable defaults
        const response = await axios.post(url, payload, {
            headers: headers,
            transformRequest: [(data) => JSON.stringify(data)],
            transformResponse: [(data) => {
                try {
                    return JSON.parse(data);
                } catch (e) {
                    return data;
                }
            }],
            validateStatus: () => true, // Don't throw on any status
            maxRedirects: 0
        });

        // Check if successful
        if (response.status >= 200 && response.status < 300) {
            console.log('═══════════════════════════════════════════════');
            console.log('[CASHFREE] ✅ SUCCESS!');
            console.log('[CASHFREE] Status:', response.status);
            console.log('[CASHFREE] Response:', JSON.stringify(response.data, null, 2));
            console.log('[CASHFREE] payment_session_id:', response.data.payment_session_id);
            console.log('═══════════════════════════════════════════════');

            return {
                success: true,
                data: response.data
            };
        } else {
            // Non-2xx response
            console.error('═══════════════════════════════════════════════');
            console.error('[CASHFREE] ❌ REQUEST FAILED');
            console.error('[CASHFREE] CF ERROR STATUS:', response.status);
            console.error('[CASHFREE] CF ERROR DATA:', JSON.stringify(response.data, null, 2));
            console.error('[CASHFREE] Response Headers:', response.headers);
            console.error('═══════════════════════════════════════════════');

            return {
                success: false,
                error: response.data || { message: `HTTP ${response.status}` }
            };
        }

    } catch (error) {
        // Network or other error
        console.error('═══════════════════════════════════════════════');
        console.error('[CASHFREE] ❌ EXCEPTION');
        console.error('[CASHFREE] Error:', error.message);
        if (error.response) {
            console.error('[CASHFREE] Response Status:', error.response.status);
            console.error('[CASHFREE] Response Data:', error.response.data);
        }
        console.error('═══════════════════════════════════════════════');

        return {
            success: false,
            error: error.response?.data || { message: error.message }
        };
    }
};

/**
 * Verify webhook signature from Cashfree
 * @param {String} signature - Signature from webhook header
 * @param {String} timestamp - Timestamp from webhook header
 * @param {Object} rawBody - Raw request body
 * @returns {Boolean} - Verification result
 */
export const verifyWebhookSignature = (signature, timestamp, rawBody) => {
    try {
        // Cashfree webhook signature verification
        // Signature = Base64(HMAC-SHA256(timestamp + rawBody, secretKey))
        const payload = timestamp + JSON.stringify(rawBody);
        const expectedSignature = crypto
            .createHmac('sha256', CASHFREE_SECRET_KEY)
            .update(payload)
            .digest('base64');

        return signature === expectedSignature;
    } catch (error) {
        console.error('Signature Verification Error:', error);
        return false;
    }
};

/**
 * Fetch order details from Cashfree
 * @param {String} orderId - Cashfree order ID
 * @returns {Promise<Object>} - Order details
 */
export const getOrderDetails = async (orderId) => {
    try {
        const response = await axios.get(`${BASE_URL}/orders/${orderId}`, {
            headers: {
                'Content-Type': 'application/json',
                'x-client-id': CASHFREE_APP_ID,
                'x-client-secret': CASHFREE_SECRET_KEY,
                'x-api-version': CASHFREE_API_VERSION
            }
        });

        return {
            success: true,
            data: response.data
        };
    } catch (error) {
        console.error('Cashfree Get Order Error:', error.response?.data || error.message);
        return {
            success: false,
            error: error.response?.data || error.message
        };
    }
};

/**
 * Generate unique order ID
 * @returns {String} - Unique order ID
 */
export const generateOrderId = () => {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    return `ORD_${timestamp}_${random}`;
};

/**
 * Generate invoice ID
 * @returns {String} - Unique invoice ID
 */
export const generateInvoiceId = () => {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    return `INV_${timestamp}_${random}`;
};
