import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { useSocket } from './SocketContext';
import { useAuth } from './AuthContext';

const SidebarContext = createContext();

export function SidebarProvider({ children }) {
    const [unreadModules, setUnreadModules] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const socket = useSocket();
    const { user } = useAuth();

    const fetchUnreadModules = useCallback(async () => {
        if (!user || !user.id || !user.token) return;

        try {
            console.log(`🔔 [Sidebar] Fetching Unread Modules for User ID: ${user.id}...`);

            const res = await axios.get('/api/user/unread-modules', {
                withCredentials: true,
                headers: { Authorization: `Bearer ${user.token}` }
            });

            // Expected: { unreadModules: ["tasks", "chat", ...] }
            const modules = res.data.unreadModules || [];

            console.log("🔔 [Sidebar] Received Unread Modules (API):", modules);
            setUnreadModules(modules);

        } catch (err) {
            console.error("❌ [Sidebar] Error fetching unread modules:", err);
        } finally {
            setIsLoading(false);
        }
    }, [user]);

    // Initial Fetch on Mount / Login
    useEffect(() => {
        if (user?.id && user?.token) {
            fetchUnreadModules();
        } else {
            if (user === null) {
                setUnreadModules([]);
                setIsLoading(false);
            }
        }

        // Polling (optional, but good for redundancy)
        const interval = setInterval(() => {
            if (user?.id) fetchUnreadModules();
        }, 60000);

        return () => clearInterval(interval);
    }, [user, fetchUnreadModules]);

    // Socket Listeners (Live Updates)
    useEffect(() => {
        if (!socket || !user?.id) return;

        const handleSidebarUpdate = ({ module, has_unread }) => {
            console.log(`🔔 [Socket] Sidebar Update: ${module} (Unread: ${has_unread})`);
            if (has_unread) {
                setUnreadModules(prev => {
                    if (prev.includes(module)) return prev;
                    return [...prev, module];
                });
            } else {
                setUnreadModules(prev => prev.filter(m => m !== module));
            }
        };

        const triggerRefetch = () => {
            console.log("🔔 [Socket] Triggered Refetch");
            fetchUnreadModules();
        };

        socket.on('sidebar_update', handleSidebarUpdate);
        socket.on('dashboard-update', triggerRefetch);
        socket.on('message:new', triggerRefetch);
        socket.on('task:assigned', triggerRefetch);
        socket.on('project_created', triggerRefetch);
        socket.on('meeting:created', triggerRefetch);
        socket.on('new-help-request', triggerRefetch);
        socket.on('help_priority_updated', triggerRefetch);
        socket.on('help-request-reply', triggerRefetch);

        return () => {
            socket.off('sidebar_update', handleSidebarUpdate);
            socket.off('dashboard-update', triggerRefetch);
            socket.off('message:new', triggerRefetch);
            socket.off('task:assigned', triggerRefetch);
            socket.off('project_created', triggerRefetch);
            socket.off('meeting:created', triggerRefetch);
            socket.off('new-help-request', triggerRefetch);
            socket.off('help_priority_updated', triggerRefetch);
            socket.off('help-request-reply', triggerRefetch);
        };
    }, [socket, user, fetchUnreadModules]);

    const markAsRead = async (moduleName) => {
        if (!user?.id || !user?.token) return;

        console.log(`✅ [Sidebar] Marking ${moduleName} as read (Optimistic)`);

        // 1. Optimistic Update
        setUnreadModules(prev => prev.filter(m => m !== moduleName));

        // 2. Sync with Server
        try {
            await axios.put(`/api/user/mark-read/${moduleName}`, {}, {
                withCredentials: true,
                headers: { Authorization: `Bearer ${user.token}` }
            });
            console.log(`✅ [Sidebar] Set ${moduleName} READ on Server`);
        } catch (err) {
            console.error("MarkAsRead Failed:", err);
            // Re-fetch to ensure sync if failure occurs
            fetchUnreadModules();
        }
    };

    return (
        <SidebarContext.Provider value={{ unreadModules, markAsRead, isLoading }}>
            {children}
        </SidebarContext.Provider>
    );
}

export const useSidebar = () => useContext(SidebarContext);
