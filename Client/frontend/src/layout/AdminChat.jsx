import React, { useState, useRef } from "react";

import ChatSidebar from "../../components/common/chat/ChatSidebar";
import ChatBubble from "../../components/common/chat/ChatBubble";
import GroupModal from "../../components/common/chat/GroupModal";

import { users, groups, messagesData } from "../../data/chatData";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../utils/dateUtils";

export default function AdminChat() {
  const [selectedChat, setSelectedChat] = useState(null);
  const [isGroupModalOpen, setGroupModalOpen] = useState(false);
  const [messages, setMessages] = useState(messagesData);
  const [input, setInput] = useState("");
  const [file, setFile] = useState(null);

  const boxRef = useRef();
  const fileInputRef = useRef();

  // Find the active user (JD) to mark 'isMe' messages
  const activeUser = users.find((u) => u.id === "JD"); 

  const handleSend = () => {
    if ((!input.trim() && !file) || !selectedChat) return;

    const newMsg = {
      id: Date.now(),
      sender: activeUser.name,
      senderId: activeUser.id,
      text: input,
      file: file ? { name: file.name } : null,
      time: formatTimeOnly(),
    };

    setMessages((prev) => [...prev, newMsg]);
    setInput("");
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    
    // Auto-scroll to the bottom after sending
    setTimeout(() => {
        if (boxRef.current) {
            boxRef.current.scrollTop = boxRef.current.scrollHeight;
        }
    }, 50);
  };

  return (
    <div className="p-6 w-full bg-gray-100 min-h-screen">
      <h1 className="text-3xl font-extrabold text-indigo-700 mb-8">
        Admin Chat 💬
      </h1>

      <div className="max-w-[1200px] mx-auto h-[80vh]">
        {/* INNER COMPACT CHAT CARD - Elevated Shadow */}
        <div className="grid grid-cols-12 h-full bg-white rounded-2xl shadow-xl overflow-hidden">

          {/* SIDEBAR - Clean Separator */}
          <div className="col-span-4 lg:col-span-3 border-r border-gray-100"> 
            <ChatSidebar
              users={users}
              groups={groups}
              onSelectChat={setSelectedChat}
              openGroupModal={() => setGroupModalOpen(true)}
              selectedChat={selectedChat}
            />
          </div>

          {/* CHAT AREA */}
          <div className="col-span-8 lg:col-span-9 flex flex-col">

            {/* HEADER - Sticky and Distinct */}
            <div className="p-4 border-b border-gray-100 bg-white sticky top-0 z-10">
              <h2 className="text-xl font-bold text-gray-800">
                {selectedChat ? selectedChat.name : "Select a chat"}
              </h2>
            </div>

            {/* MESSAGES */}
            <div
              ref={boxRef}
              className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50" // Soft background for messages
            >
              {selectedChat ? (
                messages.map((msg) => (
                  <ChatBubble
                    key={msg.id}
                    msg={msg}
                    isMe={msg.senderId === activeUser.id}
                  />
                ))
              ) : (
                <div className="h-full flex items-center justify-center text-xl text-gray-400">
                  👋 Select a chat to begin messaging.
                </div>
              )}
            </div>

            {/* INPUT */}
            <div className="p-4 border-t border-gray-100 bg-white">
              {file && (
                <div className="p-3 bg-indigo-50 text-indigo-800 rounded-lg mb-3 flex justify-between items-center text-sm font-medium">
                  <span>📎 Attached: **{file.name}**</span>
                  <button onClick={() => setFile(null)} className="text-indigo-600 hover:text-indigo-800 transition">
                    ✕ Remove
                  </button>
                </div>
              )}

              <input
                type="file"
                ref={fileInputRef}
                onChange={(e) => setFile(e.target.files[0])}
                className="hidden"
              />

              <div className="flex gap-3 items-center">

                <button
                  onClick={() => fileInputRef.current.click()}
                  disabled={!selectedChat}
                  className={`p-3 rounded-xl transition shadow-sm ${
                    selectedChat ? "bg-gray-100 text-gray-600 hover:bg-gray-200" : "bg-gray-50 text-gray-400 cursor-not-allowed"
                  }`}
                  title="Attach File"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 7l-6.5 6.5A4.5 4.5 0 014 13.5v-2a4.5 4.5 0 019-4.5h2a2 2 0 012 2v2M8 17l6.5-6.5M12 11l-2 2"/></svg>
                </button>

                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={!selectedChat}
                  className="flex-1 p-3 border border-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl transition disabled:bg-gray-50 disabled:border-gray-100"
                  placeholder={selectedChat ? "Type your message..." : "Select a chat to send a message"}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                />

                <button
                  onClick={handleSend}
                  disabled={!selectedChat || (!input.trim() && !file)}
                  className={`p-3 px-5 rounded-xl transition shadow-md font-semibold flex items-center gap-1 ${
                    selectedChat && (input.trim() || file)
                      ? "bg-indigo-600 text-white hover:bg-indigo-700"
                      : "bg-gray-300 text-gray-500 cursor-not-allowed"
                  }`}
                >
                  Send 
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.923.947l5 1.429a1 1 0 001.17-1.409l-7-14z" />
                  </svg>
                </button>

              </div>
            </div>

          </div>
        </div>
      </div>

      {/* GROUP MODAL */}
      {isGroupModalOpen && (
        <GroupModal
          onClose={() => setGroupModalOpen(false)}
          users={users}
          currentUserId={activeUser?.id}
          onCreateGroup={(g) => setSelectedChat(g)}
        />
      )}
    </div>
  );
}