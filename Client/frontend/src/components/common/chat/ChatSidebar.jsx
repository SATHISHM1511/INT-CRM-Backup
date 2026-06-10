import React, { useState } from 'react';

import UserAvatar from '../meet/UserAvatar';

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../../utils/dateUtils";

const ChatSidebarItem = ({ chat, onSelect, isActive }) => {
    const isUser = chat.type === 'user' || chat.type === 'private';
    const hasUnread = parseInt(chat.unread_count) > 0;

    const avatarUser = {
        name: chat.name || chat.employee_name,
        photo: chat.photo,
        avatarColor: chat.color
    };

    const isGroup = chat.type === 'group';
    const displayRole = isGroup ? 'Group Chat' : (chat.role || 'User').toUpperCase();

    return (
        <div
            onClick={() => onSelect(chat)}
            className={`flex items-center p-3 rounded-xl cursor-pointer transition-all duration-200 mb-2 relative group
                ${isActive ? 'bg-indigo-50 border-l-4 border-indigo-500 shadow-sm' :
                    hasUnread ? 'bg-blue-50 border-l-4 border-blue-500' : 'hover:bg-gray-50 border-l-4 border-transparent'}
            `}
        >
            <div className="relative flex-shrink-0">
                <UserAvatar user={avatarUser} />
                {hasUnread && !isActive && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500 border-2 border-white"></span>
                    </span>
                )}
            </div>
            <div className="ml-3 flex-1 min-w-0">
                <div className="flex justify-between items-start mb-0.5">
                    <p className={`font-semibold truncate ${hasUnread && !isActive ? 'text-gray-900' : 'text-gray-800'}`}>
                        {chat.name || chat.employee_name}
                    </p>
                    {chat.last_message_at && (
                        <span className="text-[10px] text-gray-400 whitespace-nowrap ml-2">
                            {formatTimeOnly(chat.last_message_at)}
                        </span>
                    )}
                </div>
                <div className="flex justify-between items-center">
                    <p className={`text-[10px] uppercase tracking-wider font-bold ${!isGroup ? (chat.role === 'admin' ? 'text-purple-600' : 'text-blue-500') : 'text-emerald-600'}`}>
                        {displayRole}
                    </p>
                    {hasUnread && (
                        <span className="bg-blue-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center shadow-sm">
                            {chat.unread_count}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

export default function ChatSidebar({ admins = [], employees = [], groups = [], onSelectChat, openGroupModal, selectedChat, activeUserId }) {
    const [activeTab, setActiveTab] = useState("All");
    const [searchTerm, setSearchTerm] = useState("");

    // Combine and process all users
    const allUsers = [...admins, ...employees]
        .filter(u => u.id !== activeUserId)
        .map(u => ({
            ...u,
            type: 'private'
        }));

    // Deduplicate by EMAIL, prioritizing ADMIN role (Critical fix for multi-role users)
    const uniqueUsersMap = new Map();
    allUsers.forEach(u => {
        const emailKey = u.email?.toLowerCase();
        if (!emailKey) return;
        const existing = uniqueUsersMap.get(emailKey);
        // Prioritize 'admin' role over others
        if (!existing || u.role === 'admin') {
            uniqueUsersMap.set(emailKey, u);
        }
    });

    const uniqueUsers = Array.from(uniqueUsersMap.values());

    const tabs = ["All", "Admins", "Employees", "Groups"];

    const getFilteredAndSortedChats = () => {
        let list = [];
        switch (activeTab) {
            case "Admins":
                list = uniqueUsers.filter(u => u.role === 'admin');
                break;
            case "Employees":
                list = uniqueUsers.filter(u => u.role === 'employee');
                break;
            case "Groups":
                list = groups.map(g => ({ ...g, type: 'group' }));
                break;
            default: // "All"
                list = [
                    ...uniqueUsers,
                    ...groups.map(g => ({ ...g, type: 'group' }))
                ];
        }

        // Apply Search Filter
        if (searchTerm.trim()) {
            const query = searchTerm.toLowerCase();
            list = list.filter(chat => {
                const name = (chat.name || chat.employee_name || "").toLowerCase();
                const roleText = (chat.role || (chat.type === 'group' ? 'group chat' : '')).toLowerCase();
                return name.includes(query) || roleText.includes(query);
            });
        }

        return list.sort((a, b) => {
            const timeA = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
            const timeB = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
            return timeB - timeA;
        });
    };

    const filteredChats = getFilteredAndSortedChats();

    return (
        <div className="h-full flex flex-col bg-white">
            <div className="p-4 pl-5 space-y-4">
                <div className="flex justify-between items-center">
                    <h2 className="text-xl font-bold text-gray-800">Chats</h2>
                    <button
                        onClick={openGroupModal}
                        className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg shadow-md hover:bg-indigo-700 transition-all font-semibold flex items-center gap-1"
                    >
                        <span>+</span> New Group
                    </button>
                </div>

                {/* SEARCH BAR */}
                <div className="relative">
                    <input
                        type="text"
                        placeholder="Search chats..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all bg-gray-50"
                    />
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4 absolute left-3 top-2.5 text-gray-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                </div>

                <div className="flex bg-gray-100 p-1 rounded-xl">
                    {tabs.map(tab => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`flex-1 py-1.5 text-[11px] font-bold rounded-lg transition-all ${activeTab === tab
                                ? 'bg-white text-indigo-600 shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            {tab}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto pl-5 pr-2 pb-4 custom-scrollbar">
                {filteredChats.length > 0 ? (
                    filteredChats.map(chat => (
                        <ChatSidebarItem
                            key={`${chat.type}-${chat.id}`}
                            chat={chat}
                            onSelect={onSelectChat}
                            isActive={selectedChat && selectedChat.id === chat.id && (
                                (chat.type === 'group' && selectedChat.type === 'group') ||
                                (chat.type !== 'group' && selectedChat.type !== 'group')
                            )}
                        />
                    ))
                ) : (
                    <div className="flex flex-col items-center justify-center h-40 text-gray-400">
                        <span className="text-3xl mb-2">🔍</span>
                        <p className="text-xs">
                            {searchTerm ? `No results for "${searchTerm}"` : `No ${activeTab.toLowerCase()} found`}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

