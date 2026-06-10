import axios from "axios";

const API_BASE_URL = "/api";

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
});

// Add a request interceptor to include the token
api.interceptors.request.use((config) => {
    const USER_STORAGE_KEY = "workflow_user";
    const storedUser = localStorage.getItem(USER_STORAGE_KEY) || sessionStorage.getItem(USER_STORAGE_KEY);

    if (storedUser) {
        try {
            const user = JSON.parse(storedUser);
            if (user && user.token) {
                config.headers.Authorization = `Bearer ${user.token}`;
            }
        } catch (e) {
            // Ignore parse errors
        }
    }
    return config;
});

export const leaveApi = {
    applyLeave: async (leaveData) => {
        const response = await api.post("/leave/apply", leaveData);
        return response.data;
    },
    getMyLeaves: async (employeeId, page = 1, limit = 10) => {
        const response = await api.get(`/leave/my-leaves/${employeeId}`, {
            params: { page, limit }
        });
        return response.data;
    },
    getSummary: async (employeeId) => {
        const response = await api.get(`/leave/summary/${employeeId}`);
        return response.data;
    },
    requestCancellation: async (id) => {
        const response = await api.put(`/leave/cancel/${id}`);
        return response.data;
    }
};

// Meeting API
export const meetingApi = {
    createMeeting: async (meetingData) => {
        const response = await api.post("/meetings/create", meetingData);
        return response.data;
    },
    getAllMeetings: async () => {
        const response = await api.get("/meetings/all");
        return response.data;
    },
    getMeetingUsers: async () => {
        const response = await api.get("/meetings/users");
        return response.data;
    },
    getMeetingById: async (id) => {
        const response = await api.get(`/meetings/${id}`);
        return response.data;
    }
};

// User API
export const userApi = {
    getAllEmployees: async () => {
        const response = await api.get("/employees");
        return response.data;
    },
    getAllAdmins: async () => {
        const response = await api.get("/admin/profile/all");
        return response.data;
    }
};

// Task API
export const taskApi = {
    createTask: async (taskData) => {
        const response = await api.post("/tasks/create", taskData);
        return response.data;
    },
    getAllTasks: async () => {
        const response = await api.get("/tasks/all");
        return response.data;
    },
    addComment: async (taskId, commentData) => {
        const response = await api.post(`/tasks/${taskId}/comment`, commentData);
        return response.data;
    },
    markAsRead: async (taskId) => {
        const response = await api.put(`/tasks/${taskId}/read`);
        return response.data;
    },
    updateStatus: async (taskId, status) => {
        const response = await api.put(`/tasks/${taskId}/status`, { status });
        return response.data;
    },
    deleteTask: async (taskId) => {
        const response = await api.delete(`/tasks/${taskId}`);
        return response.data;
    }
};

// Chat API
export const chatApi = {
    getAllUsers: async () => {
        const response = await api.get("/chat/users");
        return response.data;
    },
    getMyGroups: async () => {
        const response = await api.get("/chat/groups");
        return response.data;
    },
    createGroup: async (groupData) => {
        const response = await api.post("/chat/groups", groupData);
        return response.data;
    },
    addGroupMembers: async (data) => {
        const response = await api.post("/chat/groups/members", data);
        return response.data;
    },
    leaveGroup: async (groupId) => {
        const response = await api.post("/chat/groups/leave", { groupId });
        return response.data;
    },
    removeGroupMember: async (data) => {
        const response = await api.post("/chat/groups/remove-member", data);
        return response.data;
    },
    getMessages: async (targetId, type, targetRole) => {
        const response = await api.get("/chat/messages", {
            params: { targetId, type, targetRole }
        });
        return response.data;
    },
    sendMessage: async (messageData) => {
        const isFormData = messageData instanceof FormData;
        const response = await api.post("/chat/messages", messageData, {
            headers: isFormData ? { "Content-Type": "multipart/form-data" } : {}
        });
        return response.data;
    },
    deleteGroup: async (groupId) => {
        const response = await api.delete(`/chat/groups/${groupId}`);
        return response.data;
    },
    markChatAsRead: async (targetId, type) => {
        const response = await api.post("/chat/read-chat", { targetId, type });
        return response.data;
    }
};

// Holiday API
export const holidayApi = {
    getHolidays: async (year) => {
        const response = await api.get("/holidays", { params: { year } });
        return response.data;
    },
    addHoliday: async (data) => {
        const response = await api.post("/holidays", data);
        return response.data;
    },
    deleteHoliday: async (id) => {
        const response = await api.delete(`/holidays/${id}`);
        return response.data;
    }
};

export default api;
