const axios = require('axios');
require('dotenv').config();

const CRM_API_URL = process.env.CRM_API_URL || `${process.env.CRM_BACKEND_URL}/api`;
// In a real scenario, use an API Key or shared secret for S2S auth
const API_KEY = process.env.CRM_API_KEY;

const apiClient = axios.create({
    baseURL: CRM_API_URL,
    headers: {
        'x-crm-api-key': API_KEY || "crm_to_control_flow_secure_key", // Match Server's expected header
        'Content-Type': 'application/json'
    },
    timeout: 5000 // 5s timeout
});

const crmService = {
    // Get all companies from CRM
    getCompanies: async () => {
        try {
            // This endpoint must exist on the main CRM or be created
            const response = await apiClient.get('/admin/companies');
            return response.data;
        } catch (error) {
            console.error('Error fetching companies from CRM:', error.message);
            return []; // Return empty on failure to prevent crash
        }
    },

    // Get system stats for dashboard
    getSystemStats: async () => {
        try {
            // const response = await apiClient.get('/admin/stats');
            const response = await apiClient.get('/metrics/stats');
            return response.data;
        } catch (error) {
            console.error('Error fetching stats from CRM:', error.message);
            return null;
        }
    },

    // Get all users (if needed for User Management)
    getUsers: async () => {
        try {
            const response = await apiClient.get('/admin/users');
            return response.data;
        } catch (error) {
            console.error('Error fetching users from CRM:', error.message);
            return [];
        }
    }
};

module.exports = crmService;
