import React, { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom"; // Added for Deep Linking
import io from "socket.io-client";
import ChatSidebar from "../../components/common/chat/ChatSidebar";
import ChatBubble from "../../components/common/chat/ChatBubble";
import GroupModal from "../../components/common/chat/GroupModal";
import AddMemberModal from "../../components/common/chat/AddMemberModal";
import GroupProfileModal from "../../components/common/chat/GroupProfileModal";
import { chatApi } from "../../utils/api";
import { useNotification } from "../../context/NotificationContext";
import UserAvatar from "../../components/common/meet/UserAvatar";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

const SOCKET_URL = import.meta.env.VITE_CRM_BACKEND_URL;

export default function AdminChat() {
    const location = useLocation(); // Hook
    const [selectedChat, setSelectedChat] = useState(null);
    const [isGroupModalOpen, setGroupModalOpen] = useState(false);
    const [isAddMemberModalOpen, setAddMemberModalOpen] = useState(false);
    const [isGroupProfileOpen, setGroupProfileOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [file, setFile] = useState(null);
    const [users, setUsers] = useState([]);
    const [groups, setGroups] = useState([]);
    const [currentUser, setCurrentUser] = useState(null);

    // Deep Linking (Handle Notification Clicks)
    useEffect(() => {
        if (users.length > 0 && groups.length >= 0) {
            const params = new URLSearchParams(location.search);
            const chatIdParam = params.get("chatId");
            const typeParam = params.get("type");

            if (chatIdParam) {
                const chatId = parseInt(chatIdParam);

                if (typeParam === 'group') {
                    const group = groups.find(g => g.id === chatId);
                    if (group) {
                        setSelectedChat({ ...group, type: 'group' });
                    }
                } else {
                    // Private
                    const user = users.find(u => u.id === chatId);
                    if (user) {
                        setSelectedChat({ ...user, type: 'private' });
                    }
                }
            }
        }
    }, [users, groups, location.search]);

    const boxRef = useRef();
    const fileInputRef = useRef();
    const socketRef = useRef();

    const { showNotification } = useNotification();

    // 1. Initialize User & Socket
    useEffect(() => {
        const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
        if (storedUser) {
            const user = JSON.parse(storedUser);
            setCurrentUser(user);

            // Connect Socket
            socketRef.current = io(SOCKET_URL, {
                query: {
                    role: user.role,
                    email: user.email,
                    id: user.id,
                    company_name: user.company_name
                }
            });

            socketRef.current.on("connect", () => {
                console.log("✅ Socket connected (Admin)");
            });

            socketRef.current.on("new_message", (newMsg) => {
                console.log("📩 New message received:", newMsg);

                // Update counts and timestamps for sorting/highlighting
                const isGroup = newMsg.type === 'group';
                const senderId = newMsg.senderId;
                const isMe = senderId === user.id && newMsg.senderRole === user.role;

                if (isGroup) {
                    const groupId = newMsg.targetId;
                    setGroups(prev => prev.map(g => {
                        if (g.id === groupId) {
                            const isCurrentlyOpen = selectedChat && selectedChat.id === groupId && selectedChat.type === 'group';
                            return {
                                ...g,
                                last_message_at: new Date().toISOString(),
                                unread_count: (isMe || isCurrentlyOpen) ? 0 : (parseInt(g.unread_count || 0) + 1)
                            };
                        }
                        return g;
                    }));
                } else {
                    // For private chats, if I'm the sender, newMsg.targetId is the recipient.
                    // If I'm the recipient, newMsg.senderId is the person in my list.
                    const otherPersonId = isMe ? newMsg.targetId : senderId;
                    setUsers(prev => prev.map(u => {
                        if (u.id === otherPersonId) {
                            const isCurrentlyOpen = selectedChat && selectedChat.id === otherPersonId && selectedChat.type === 'private';
                            return {
                                ...u,
                                last_message_at: new Date().toISOString(),
                                unread_count: (isMe || isCurrentlyOpen) ? 0 : (parseInt(u.unread_count || 0) + 1)
                            };
                        }
                        return u;
                    }));
                }

                setMessages((prev) => {
                    if (newMsg.tempId && prev.some(m => m.tempId === newMsg.tempId)) {
                        return prev;
                    }
                    if (prev.some(m => m.id === newMsg.id)) return prev;
                    return [...prev, newMsg];
                });
            });

            socketRef.current.on("added-to-group", (newGroup) => {
                console.log("👥 Added to group:", newGroup);
                const groupWithMeta = { ...newGroup, type: 'group' };
                showNotification({
                    title: "New Group",
                    message: `You were added to the group: ${newGroup.name}`,
                    type: "success"
                });
                setGroups(prev => {
                    if (prev.some(g => g.id === newGroup.id)) return prev;
                    return [...prev, groupWithMeta];
                });
                socketRef.current.emit("join-chat", `group_${newGroup.id}`);
            });

            socketRef.current.on("members-added", ({ groupId, members }) => {
                console.log("👥 Members added:", members);
                setGroups(prev => prev.map(g => {
                    if (g.id === parseInt(groupId)) {
                        const updatedMembers = g.members ? [...g.members, ...members] : [...members];
                        // Remove duplicates
                        const uniqueMembers = Array.from(new Map(updatedMembers.map(m => [m.id, m])).values());
                        return { ...g, members: uniqueMembers };
                    }
                    return g;
                }));

                setSelectedChat(prev => {
                    if (prev && prev.id === parseInt(groupId) && prev.type === 'group') {
                        const updatedMembers = prev.members ? [...prev.members, ...members] : [...members];
                        const uniqueMembers = Array.from(new Map(updatedMembers.map(m => [m.id, m])).values());
                        return { ...prev, members: uniqueMembers };
                    }
                    return prev;
                });
            });

            socketRef.current.on("group-deleted", ({ groupId }) => {
                console.log("❌ Group deleted:", groupId);
                setGroups(prev => prev.filter(g => g.id !== parseInt(groupId)));
                setSelectedChat(prev => (prev && prev.id === parseInt(groupId) ? null : prev));
                showNotification({
                    title: "Group Deleted",
                    message: "A group you were in has been deleted.",
                    type: "warning"
                });
            });

            socketRef.current.on("removed-from-group", ({ groupId }) => {
                console.log("🚫 Removed from group:", groupId);
                setGroups(prev => prev.filter(g => g.id !== parseInt(groupId)));
                setSelectedChat(prev => (prev && prev.id === parseInt(groupId) ? null : prev));
                showNotification({
                    title: "Removed from Group",
                    message: "You have been removed from a group.",
                    type: "warning"
                });
            });

            socketRef.current.on("member-removed", ({ groupId, memberId }) => {
                setGroups(prev => prev.map(g => {
                    if (g.id === parseInt(groupId)) {
                        return { ...g, members: g.members ? g.members.filter(m => m.id !== memberId) : [] };
                    }
                    return g;
                }));

                setSelectedChat(prev => {
                    if (prev && prev.id === parseInt(groupId) && prev.type === 'group') {
                        return { ...prev, members: prev.members ? prev.members.filter(m => m.id !== memberId) : [] };
                    }
                    return prev;
                });
            });

            socketRef.current.on("member-left", ({ groupId, memberId, memberName }) => {
                setGroups(prev => prev.map(g => {
                    if (g.id === parseInt(groupId)) {
                        return { ...g, members: g.members ? g.members.filter(m => m.id !== memberId) : [] };
                    }
                    return g;
                }));

                setSelectedChat(prev => {
                    if (prev && prev.id === parseInt(groupId) && prev.type === 'group') {
                        return { ...prev, members: prev.members ? prev.members.filter(m => m.id !== memberId) : [] };
                    }
                    return prev;
                });
            });

            return () => {
                socketRef.current.disconnect();
            };
        }
    }, []);

    // 2. Fetch Users & Groups AND Join Group Rooms
    useEffect(() => {
        const fetchData = async () => {
            try {
                const [usersData, groupsData] = await Promise.all([
                    chatApi.getAllUsers(),
                    chatApi.getMyGroups()
                ]);
                setUsers(usersData);
                setGroups(groupsData);

                // Join Group Rooms
                if (socketRef.current) {
                    groupsData.forEach(group => {
                        socketRef.current.emit("join-chat", `group_${group.id}`);
                    });
                }
            } catch (err) {
                console.error("Failed to fetch chat data", err);
            }
        };

        if (currentUser) {
            fetchData();
        }
    }, [currentUser]);

    // 3. Fetch Messages when Chat Selected
    useEffect(() => {
        if (!selectedChat || !currentUser) return;

        const fetchMessages = async () => {
            try {
                const targetRole = selectedChat.role || 'employee';
                const msgs = await chatApi.getMessages(selectedChat.id, selectedChat.type || 'private', targetRole);

                const formatted = msgs.map(m => ({
                    id: m.id,
                    text: m.content,
                    senderId: m.sender_id,
                    senderRole: m.sender_role,
                    senderName: m.sender_name,
                    time: formatTimeOnly(m.created_at),
                    file: m.file_url ? {
                        name: m.file_name || (() => {
                            if (!m.file_url) return "Attachment";
                            try {
                                const parts = m.file_url.split('/');
                                const fn = parts[parts.length - 1];
                                const match = fn.match(/^\d+-(.+)$/);
                                return match ? match[1] : fn;
                            } catch (e) { return "Attachment"; }
                        })(),
                        url: m.file_url
                    } : null,
                    type: m.group_id ? 'group' : 'private',
                    targetId: m.group_id || m.recipient_id // Use actual DB values
                }));
                setMessages(formatted);
            } catch (err) {
                console.error("Failed to fetch messages", err);
            }
        };

        fetchMessages();
    }, [selectedChat, currentUser]);

    // 4. Auto-Scroll
    useEffect(() => {
        if (boxRef.current) {
            boxRef.current.scrollTop = boxRef.current.scrollHeight;
        }
    }, [messages, selectedChat]);

    // 5. Handle Send
    const handleSend = async () => {
        if ((!input.trim() && !file) || !selectedChat || !currentUser) return;

        const targetRole = selectedChat.role || 'employee';
        const type = selectedChat.type || 'private';
        const tempId = Date.now(); // Temporary ID for optimistic update
        const tempIdString = tempId.toString(); // Ensure string for consistency

        // Optimistic Update
        const optimisticMsg = {
            id: tempId,
            tempId: tempIdString, // NEW: For deduplication
            text: input.trim(),
            senderId: currentUser.id,
            senderRole: currentUser.role,
            senderName: currentUser.name,
            time: formatTimeOnly(),
            file: file ? { name: file.name, url: URL.createObjectURL(file) } : null,
            type: type,
            targetId: selectedChat.id
        };

        setMessages((prev) => [...prev, optimisticMsg]);
        setInput("");
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";

        try {
            let msgPayload;
            if (file) {
                const formData = new FormData();
                formData.append("content", input.trim());
                formData.append("file", file);
                formData.append("targetId", selectedChat.id);
                formData.append("type", type);
                formData.append("targetRole", targetRole);
                formData.append("tempId", tempIdString); // Pass tempId
                msgPayload = formData;
            } else {
                msgPayload = {
                    content: input.trim(),
                    targetId: selectedChat.id,
                    type: type,
                    targetRole: targetRole,
                    tempId: tempIdString // Pass tempId
                };
            }

            const savedMsg = await chatApi.sendMessage(msgPayload);

            // Construct the real message object from backend response
            const realMsg = {
                id: savedMsg.id,
                text: savedMsg.content,
                senderId: savedMsg.sender_id,
                senderRole: savedMsg.sender_role,
                senderName: currentUser.name, // We know it's us
                time: formatTimeOnly(savedMsg.created_at),
                file: savedMsg.file_url ? { name: savedMsg.file_name || "Attachment", url: savedMsg.file_url } : null,
                type: type,
                targetId: selectedChat.id
            };

            // Replace optimistic message with real message
            setMessages((prev) => prev.map(m => m.id === tempId ? realMsg : m));



        } catch (err) {
            console.error("Failed to send message", err);
            // Remove optimistic message on failure
            setMessages(prev => prev.filter(m => m.id !== tempId));
            showNotification({
                title: "Error",
                message: "Failed to send message.",
                type: "error"
            });
        }
    };

    const displayedMessages = messages.filter(msg => {
        if (!selectedChat) return false;
        if (selectedChat.type === 'group') {
            return msg.type === 'group' && msg.targetId === selectedChat.id;
        } else {
            // Private Chat Logic
            const isOutgoing = msg.senderId === currentUser.id && msg.targetId === selectedChat.id;
            const isIncoming = msg.senderId === selectedChat.id && msg.targetId === currentUser.id;
            return isOutgoing || isIncoming;
        }
    });

    // Helper to refresh group data (e.g. after adding/removing members)
    const refreshGroups = async () => {
        try {
            const groupsData = await chatApi.getMyGroups();
            setGroups(groupsData);
            // Also update selectedChat if it's the one that changed
            if (selectedChat && selectedChat.type === 'group') {
                const updatedGroup = groupsData.find(g => g.id === selectedChat.id);
                if (updatedGroup) setSelectedChat({ ...updatedGroup, type: 'group' });
            }
        } catch (err) {
            console.error("Failed to refresh groups", err);
        }
    };

    if (!currentUser) return <div>Loading...</div>;

    return (
        // MAIN CONTAINER: h-screen to take full height, overflow-hidden
        <div className="flex flex-col h-screen bg-gray-50 overflow-hidden">
            {/* HEADER AREA */}
            <div className="flex-none p-4 bg-white shadow-sm z-20">
                <h1 className="text-2xl font-extrabold text-gray-800">
                    Admin Chat 💬 <span className="text-sm font-normal text-gray-500">(Active: {currentUser.name})</span>
                </h1>
            </div>
            {/* CONTENT AREA */}
            <div className="flex-1 flex overflow-hidden p-4 pt-2">

                <div className="w-full bg-white rounded-2xl shadow-xl flex overflow-hidden border border-gray-200">

                    {/* LEFT SIDEBAR */}
                    <div className={`w-full md:w-1/4 border-r flex flex-col bg-gray-50 ${selectedChat ? 'hidden md:flex' : 'flex'}`}>
                        <div className="flex-1 flex flex-col min-h-0">
                            <ChatSidebar
                                admins={users.filter(u => u.role === 'admin')}
                                employees={users.filter(u => u.role === 'employee')}
                                groups={groups}
                                onSelectChat={(chat) => {
                                    const type = (chat.members || chat.type === 'group') ? 'group' : 'private';
                                    setSelectedChat({ ...chat, type });

                                    // Mark as read in DB and update local state
                                    chatApi.markChatAsRead(chat.id, type);
                                    if (type === 'group') {
                                        setGroups(prev => prev.map(g => g.id === chat.id ? { ...g, unread_count: 0 } : g));
                                    } else {
                                        setUsers(prev => prev.map(u => u.id === chat.id ? { ...u, unread_count: 0 } : u));
                                    }
                                }}
                                openGroupModal={() => setGroupModalOpen(true)}
                                selectedChat={selectedChat}
                                activeUserId={currentUser.id}
                            />
                        </div>
                    </div>

                    {/* RIGHT CHAT SECTION */}
                    <div className={`flex-1 flex flex-col bg-white relative min-w-0 ${!selectedChat ? 'hidden md:flex' : 'flex'}`}>

                        {/* CHAT HEADER */}
                        <div className="flex-none p-4 border-b bg-white flex justify-between items-center shadow-sm z-10">
                            <div className="flex items-center gap-3 overflow-hidden">
                                {selectedChat && (
                                    <>
                                        <button
                                            onClick={() => setSelectedChat(null)}
                                            className="md:hidden p-1 rounded-full hover:bg-gray-100 text-gray-600 flex-shrink-0"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                            </svg>
                                        </button>
                                        <UserAvatar
                                            user={{
                                                name: selectedChat.name || selectedChat.employee_name,
                                                photo: selectedChat.photo,
                                                avatarColor: selectedChat.color
                                            }}
                                            size="sm"
                                        />
                                        <div className="min-w-0">
                                            <h2
                                                className={`text-lg font-bold text-gray-800 truncate ${selectedChat?.type === 'group' ? 'cursor-pointer hover:text-indigo-600 transition' : ''}`}
                                                onClick={() => {
                                                    if (selectedChat?.type === 'group') {
                                                        setGroupProfileOpen(true);
                                                    }
                                                }}
                                            >
                                                {selectedChat.name || selectedChat.employee_name}
                                            </h2>
                                            <p className={`text-[10px] uppercase tracking-wider font-bold ${selectedChat.type === 'group' ? 'text-emerald-600' : (selectedChat.role === 'admin' ? 'text-purple-600' : 'text-blue-500')}`}>
                                                {selectedChat.type === 'group' ? 'Group Chat' : (selectedChat.role === 'admin' ? 'Admin' : 'Employee')}
                                            </p>
                                        </div>
                                    </>
                                )}
                                {!selectedChat && (
                                    <h2 className="text-lg font-bold text-gray-800">Select a chat</h2>
                                )}
                            </div>

                            <div className="flex gap-2 flex-shrink-0">
                                {selectedChat && selectedChat.type === 'group' && selectedChat.creator_id === currentUser.id && (
                                    <button
                                        onClick={() => setAddMemberModalOpen(true)}
                                        className="text-xs bg-indigo-100 text-indigo-700 px-3 py-1.5 rounded-md hover:bg-indigo-200 transition font-medium"
                                    >
                                        + Add Member
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* MESSAGES LIST */}
                        <div
                            ref={boxRef}
                            className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 scroll-smooth"
                        >
                            {selectedChat ? (
                                displayedMessages.length > 0 ? (
                                    displayedMessages.map((msg, i) => (
                                        <ChatBubble
                                            key={i}
                                            msg={{
                                                ...msg,
                                                sender: msg.senderName || "Unknown",
                                                text: msg.text || msg.content
                                            }}
                                            isMe={msg.senderId === currentUser.id && msg.senderRole === currentUser.role}
                                        />
                                    ))
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-50">
                                        <span className="text-4xl mb-2">💬</span>
                                        <p>No messages yet.</p>
                                    </div>
                                )
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-gray-400">
                                    <span className="text-6xl mb-4">👋</span>
                                    <p className="text-lg">Select a chat to begin</p>
                                </div>
                            )}
                        </div>

                        {/* INPUT AREA */}
                        <div className="flex-none p-4 border-t bg-white z-10">
                            {file && (
                                <div className="p-2 bg-blue-50 text-blue-800 rounded-lg mb-2 flex justify-between items-center shadow-sm border border-blue-100">
                                    <span className="truncate flex items-center text-sm">
                                        <span className="mr-2">📎</span> {file.name}
                                    </span>
                                    <button
                                        onClick={() => setFile(null)}
                                        className="text-blue-600 hover:text-blue-800 font-bold ml-3 px-2"
                                    >
                                        &times;
                                    </button>
                                </div>
                            )}

                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={(e) => {
                                    if (e.target.files.length > 0) {
                                        setFile(e.target.files[0]);
                                    }
                                }}
                                className="hidden"
                            />

                            <div className="flex gap-3 items-center">
                                <button
                                    onClick={() => fileInputRef.current.click()}
                                    disabled={!selectedChat}
                                    className="p-3 bg-gray-100 rounded-full text-gray-600 hover:bg-gray-200 disabled:opacity-50 transition flex-shrink-0"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.578 6.578A4.5 4.5 0 0013.454 19l6.578-6.578a2.82 2.82 0 10-3.99-3.99l-6.574 6.574a1.82 1.82 0 102.574 2.574l6.578-6.578" />
                                    </svg>
                                </button>

                                <input
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSend();
                                    }}
                                    disabled={!selectedChat}
                                    className="flex-1 p-3 border border-gray-300 rounded-full focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition text-sm"
                                    placeholder="Type a message..."
                                />

                                <button
                                    onClick={handleSend}
                                    disabled={!selectedChat || (!input.trim() && !file)}
                                    className="p-3 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition flex-shrink-0 shadow-md"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 transform rotate-90" viewBox="0 0 20 20" fill="currentColor">
                                        <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.923.947l5 1.429a1 1 0 001.17-1.409l-7-14z" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* CREATE GROUP MODAL */}
                    {isGroupModalOpen && (
                        <GroupModal
                            onClose={() => setGroupModalOpen(false)}
                            users={users}
                            currentUserId={currentUser?.id}
                            currentUserRole={currentUser?.role}
                            onCreateGroup={async (groupData) => {
                                try {
                                    const membersForApi = groupData.members.filter(m => m.id !== currentUser.id);

                                    const newGroup = await chatApi.createGroup({
                                        name: groupData.name,
                                        members: membersForApi
                                    });

                                    socketRef.current.emit("group-created", {
                                        group: newGroup,
                                        members: groupData.members
                                    });

                                    setGroups(prev => [...prev, newGroup]);
                                    setSelectedChat({ ...newGroup, type: 'group' });
                                    setGroupModalOpen(false);

                                    socketRef.current.emit("join-chat", `group_${newGroup.id}`);
                                    showNotification({
                                        title: "Success",
                                        message: "Group created successfully!",
                                        type: "success"
                                    });

                                } catch (err) {
                                    console.error("Failed to create group", err);
                                    showNotification({
                                        title: "Error",
                                        message: "Failed to create group.",
                                        type: "error"
                                    });
                                }
                            }}
                        />
                    )}

                    {/* ADD MEMBER MODAL */}
                    {isAddMemberModalOpen && selectedChat && (
                        <AddMemberModal
                            onClose={() => setAddMemberModalOpen(false)}
                            users={users}
                            currentMembers={selectedChat.members || []}
                            onAddMember={async (usersToAdd) => {
                                try {
                                    const membersPayload = usersToAdd.map(u => ({
                                        userId: u.id,
                                        userRole: u.role
                                    }));

                                    const addedMembers = await chatApi.addGroupMembers({
                                        groupId: selectedChat.id,
                                        members: membersPayload
                                    });

                                    socketRef.current.emit("members-added", {
                                        groupId: selectedChat.id,
                                        members: addedMembers,
                                        groupName: selectedChat.name,
                                        allMembers: [...selectedChat.members, ...addedMembers]
                                    });

                                    // Update locally immediately
                                    const updatedMembers = [...selectedChat.members, ...addedMembers];
                                    const updatedGroup = { ...selectedChat, members: updatedMembers };

                                    setGroups(prev => prev.map(g => g.id === selectedChat.id ? updatedGroup : g));
                                    setSelectedChat(updatedGroup);

                                    showNotification({
                                        title: "Success",
                                        message: `Added ${addedMembers.length} members to group!`,
                                        type: "success"
                                    });
                                } catch (err) {
                                    console.error("Failed to add members", err);
                                    showNotification({
                                        title: "Error",
                                        message: "Failed to add members.",
                                        type: "error"
                                    });
                                }
                            }}
                        />
                    )}

                    {/* GROUP PROFILE MODAL */}
                    {isGroupProfileOpen && selectedChat && (
                        <GroupProfileModal
                            group={selectedChat}
                            currentUser={currentUser}
                            onClose={() => setGroupProfileOpen(false)}
                            onAddMember={() => {
                                setGroupProfileOpen(false);
                                setAddMemberModalOpen(true);
                            }}
                            onRemoveMember={async (member) => {
                                if (window.confirm(`Remove ${member.name} from group?`)) {
                                    try {
                                        await chatApi.removeGroupMember({
                                            groupId: selectedChat.id,
                                            userId: member.id
                                        });

                                        socketRef.current.emit("member-removed", {
                                            groupId: selectedChat.id,
                                            memberId: member.id,
                                            memberRole: member.role
                                        });

                                        // Optimistic update
                                        const updatedMembers = selectedChat.members.filter(m => m.id !== member.id);
                                        const updatedGroup = { ...selectedChat, members: updatedMembers };
                                        setGroups(prev => prev.map(g => g.id === selectedChat.id ? updatedGroup : g));
                                        setSelectedChat(updatedGroup);

                                        showNotification({
                                            title: "Success",
                                            message: "Member removed.",
                                            type: "success"
                                        });
                                    } catch (err) {
                                        console.error("Failed to remove member", err);
                                        showNotification({
                                            title: "Error",
                                            message: "Failed to remove member.",
                                            type: "error"
                                        });
                                    }
                                }
                            }}
                            onLeaveGroup={async () => {
                                if (window.confirm("Are you sure you want to leave this group?")) {
                                    try {
                                        await chatApi.leaveGroup(selectedChat.id);

                                        socketRef.current.emit("member-left", {
                                            groupId: selectedChat.id,
                                            memberId: currentUser.id,
                                            memberRole: currentUser.role,
                                            memberName: currentUser.name
                                        });

                                        setGroups(prev => prev.filter(g => g.id !== selectedChat.id));
                                        setSelectedChat(null);
                                        setGroupProfileOpen(false);
                                        showNotification({
                                            title: "Left Group",
                                            message: "You have left the group.",
                                            type: "info"
                                        });
                                    } catch (err) {
                                        console.error("Failed to leave group", err);
                                        showNotification({
                                            title: "Error",
                                            message: "Failed to leave group.",
                                            type: "error"
                                        });
                                    }
                                }
                            }}
                            onDeleteGroup={async () => {
                                if (window.confirm("Are you sure you want to DELETE this group? This cannot be undone.")) {
                                    try {
                                        await chatApi.deleteGroup(selectedChat.id);

                                        socketRef.current.emit("group-deleted", {
                                            groupId: selectedChat.id,
                                            members: selectedChat.members // Pass members so server can notify them
                                        });

                                        setGroups(prev => prev.filter(g => g.id !== selectedChat.id));
                                        setSelectedChat(null);
                                        setGroupProfileOpen(false);
                                        showNotification({
                                            title: "Group Deleted",
                                            message: "Group deleted successfully.",
                                            type: "success"
                                        });
                                    } catch (err) {
                                        console.error("Failed to delete group", err);
                                        showNotification({
                                            title: "Error",
                                            message: "Failed to delete group.",
                                            type: "error"
                                        });
                                    }
                                }
                            }}
                        />
                    )}
                </div>
            </div>
        </div >
    );
}