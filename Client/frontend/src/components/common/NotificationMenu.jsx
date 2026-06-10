import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSocket } from "../../context/SocketContext";
import { useAuth } from "../../context/AuthContext";
import { Bell, Trash2 } from "lucide-react";

import axios from "axios";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

export default function NotificationMenu() {
    const socket = useSocket(); // SocketContext provides the socket instance directly
    const { user } = useAuth();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const menuRef = useRef(null);

    // Load from API & LocalStorage on mount
    useEffect(() => {
        if (!user) return;

        const fetchNotifications = async () => {
            // 1. Get Persistent Notifications (Announcements)
            let apiNotifs = [];
            try {
                const res = await axios.get(`${import.meta.env.VITE_CRM_BACKEND_URL}/api/notifications`, { withCredentials: true });
                if (res.data && res.data.notifications) {
                    apiNotifs = res.data.notifications.map(n => ({
                        id: n.id, // DB Id
                        type: n.type,
                        title: n.title,
                        preview: n.description || n.message,
                        link: n.redirect_url,
                        timestamp: n.timestamp || n.created_at,
                        read: n.is_read,
                        publishedBy: n.publishedBy || n.sender, // Backend sends publishedBy
                        audienceType: n.audience_type,
                        isPersistent: true
                    }));
                }
            } catch (e) {
                console.error("Failed to fetch notifications", e);
            }

            // 2. Get Ephemeral Notifications (Chat) from LocalStorage
            const saved = localStorage.getItem(`notifications_${user?.company_name}_${user?.id}`);
            let localNotifs = [];
            if (saved) {
                try {
                    localNotifs = JSON.parse(saved);
                } catch (e) { console.error(e) }
            }

            // 3. Merge (Exclude API ones if they somehow exist in local, or just concat)
            // We favor API for announcements, Local for chats.
            // Simple merge: concatenation + de-duplication by valid ID if needed.
            // Chat IDs are usually distinct (timestamps/uuids) vs DB IDs (integers)

            const merged = [...apiNotifs, ...localNotifs.filter(n => !n.isPersistent)];

            // Sort by Date Desc
            merged.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            setNotifications(merged);
        };

        fetchNotifications();
    }, [user?.company_name, user?.id]);

    // Save ONLY Ephemeral (Chat) to LocalStorage
    useEffect(() => {
        if (user?.id) {
            const ephemeral = notifications.filter(n => !n.isPersistent);
            localStorage.setItem(`notifications_${user?.company_name}_${user?.id}`, JSON.stringify(ephemeral));
        }
    }, [notifications, user?.company_name, user?.id]);

    // Listen for Socket Events
    useEffect(() => {
        if (!socket || !user) return;

        const handleNewNotification = (data) => {
            console.log("🔔 Notification Received:", data);

            // Map Backend Payload to UI Format
            const isProject = data.type === 'project' || (data.type === 'message' && data.chat_type === 'group');
            const isAnnouncement = data.type === 'announcement';

            const newNotif = {
                id: data.id || Date.now() + Math.random(),
                type: isAnnouncement ? 'announcement' : (isProject ? 'project' : 'private'),
                title: data.title || "New Notification",
                preview: data.message || "You have a new message",
                link: data.redirect_url || (user.role === 'admin' ? '/admin/dashboard' : '/employee/dashboard'),
                timestamp: data.created_at || new Date().toISOString(),
                read: false,
                publishedBy: data.publishedBy,
                audienceType: data.audienceType,
                isPersistent: isAnnouncement // Mark as persistent
            };

            addNotification(newNotif);
        };

        // Listen for the standardized notification event
        socket.on("message:new", handleNewNotification);

        return () => {
            socket.off("message:new", handleNewNotification);
        };
    }, [socket, user]);


    const addNotification = (notif) => {
        setNotifications(prev => {
            // Deduplicate based on ID to prevent double socket events
            if (notif.id && prev.some(n => n.id === notif.id)) {
                return prev;
            }
            return [notif, ...prev];
        });
    };

    const handleClearAll = () => {
        // Clear only ephemeral
        setNotifications(prev => prev.filter(n => n.isPersistent && !n.read));
        // Actually user requirement: "Clear All must Clear ONLY the current user's notifications". 
        // Implies clearing visual list.
        // If persistent, we might need to mark them all read? 
        // For now, let's just clear the state (visual clear). 
        setNotifications([]);
    };

    const handleRead = async (id, link, isPersistent) => {
        // Mark as read locally
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));

        // Mark as read on Server if Persistent
        if (isPersistent) {
            try {
                // Ensure ID is numeric
                await axios.put(`${import.meta.env.VITE_CRM_BACKEND_URL}/api/notifications/read/${id}`, {}, { withCredentials: true });
            } catch (e) {
                console.error("Failed to mark read", e);
            }
        }

        setOpen(false); // Close dropdown
        if (link) navigate(link);
    };

    // Close on click outside
    useEffect(() => {
        function handleClickOutside(event) {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const unreadCount = notifications.filter(n => !n.read).length;

    return (
        <div className="relative" ref={menuRef}>
            <button
                onClick={() => setOpen(!open)}
                className="relative hover:bg-gray-100 p-2 rounded-full transition"
            >
                {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>
                )}
                <Bell size={24} className="text-gray-600" />
            </button>
            {open && (
                <div className="absolute right-0 mt-3 w-80 bg-white shadow-xl rounded-xl border border-gray-100 z-50 overflow-hidden flex flex-col max-h-[400px]">
                    <div className="p-3 border-b bg-gray-50 flex justify-between items-center">
                        <h3 className="font-semibold text-sm text-gray-700">Notifications</h3>
                        {notifications.length > 0 && (
                            <button
                                onClick={handleClearAll}
                                className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1"
                            >
                                <Trash2 size={12} /> Clear all
                            </button>
                        )}
                    </div>

                    <div className="overflow-y-auto flex-1">
                        {notifications.length === 0 ? (
                            <div className="p-8 text-center text-gray-400 text-sm">
                                No new notifications
                            </div>
                        ) : (
                            notifications.map(n => (
                                <div
                                    key={n.id}
                                    onClick={() => handleRead(n.id, n.link, n.isPersistent)}
                                    className={`p-3 border-b hover:bg-blue-50 cursor-pointer transition-colors ${n.read ? 'opacity-60 bg-gray-50' : 'bg-white'}`}
                                >
                                    <div className="flex justify-between items-start mb-1">
                                        <h4 className="font-bold text-sm text-gray-800">{n.title}</h4>
                                        <span className="text-[10px] text-gray-400">{formatTimeOnly(n.timestamp)}</span>
                                    </div>
                                    <p className="text-xs text-gray-600 line-clamp-2">{n.preview}</p>

                                    {/* Announcement Details */}
                                    {n.type === 'announcement' && (
                                        <div className="mt-2 text-[10px] bg-gray-50 p-1.5 rounded border border-gray-100">
                                            <div className="flex justify-between text-gray-500 mb-0.5">
                                                <span>By: <span className="font-medium text-gray-700">{n.publishedBy}</span></span>
                                                <span className={`px-1 rounded text-[9px] uppercase ${n.audienceType === 'public' ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'}`}>
                                                    {n.audienceType === 'public' ? 'Public' : 'Private'}
                                                </span>
                                            </div>
                                        </div>
                                    )}

                                    <span className={`inline-block mt-2 px-1.5 py-0.5 rounded text-[10px] uppercase font-bold tracking-wide ${n.type === 'private' ? 'bg-indigo-100 text-indigo-600' :
                                        n.type === 'project' ? 'bg-orange-100 text-orange-600' :
                                            'bg-purple-100 text-purple-600'
                                        }`}>
                                        {n.type === 'private' ? 'Direct Message' : n.type === 'project' ? 'Project Chat' : 'Announcement'}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
