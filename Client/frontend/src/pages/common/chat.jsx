// src/pages/common/ChatPage.jsx

import React, { useState, useRef } from "react";

import ChatSidebar from "../../components/common/chat/ChatSidebar";
import ChatBubble from "../../components/common/chat/ChatBubble";
import GroupModal from "../../components/common/chat/GroupModal";

import { users, groups, messagesData } from "../../data/chatData";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

export default function ChatPage() {
  const [selectedChat, setSelectedChat] = useState(null);
  const [isGroupModalOpen, setGroupModalOpen] = useState(false);
  const [messages, setMessages] = useState(messagesData);
  const [input, setInput] = useState("");
  const [file, setFile] = useState(null);

  const boxRef = useRef();
  const fileInputRef = useRef();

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
  };

  return (
    <div className="p-6 w-full bg-gray-50 min-h-screen">
      <h1 className="text-3xl font-extrabold text-gray-800 mb-4">
        Chat 💬
      </h1>

      <div className="bg-white rounded-2xl shadow-xl p-4 h-[80vh] flex flex-col">
        <div className="grid grid-cols-12 gap-6 flex-1 overflow-hidden">

          <div className="col-span-4 border-r pr-4">
            <ChatSidebar
              users={users}
              groups={groups}
              onSelectChat={setSelectedChat}
              openGroupModal={() => setGroupModalOpen(true)}
              selectedChat={selectedChat}
            />
          </div>

          <div className="col-span-8 flex flex-col">
            <div className="p-4 border-b bg-gray-50 rounded-t-xl">
              <h2 className="text-xl font-bold">
                {selectedChat ? selectedChat.name : "Select a chat"}
              </h2>
            </div>

            <div ref={boxRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-white">
              {selectedChat ? (
                messages.map((msg, i) => (
                  <ChatBubble
                    key={i}
                    msg={msg}
                    isMe={msg.senderId === activeUser.id}
                  />
                ))
              ) : (
                <div className="h-full flex items-center justify-center text-gray-400">
                  Select a chat to begin
                </div>
              )}
            </div>

            <div className="p-4 border-t">
              {file && (
                <div className="p-2 bg-blue-50 text-blue-800 rounded mb-2 flex justify-between">
                  <span>📎 {file.name}</span>
                  <button onClick={() => setFile(null)} className="text-blue-600">✕</button>
                </div>
              )}

              <input
                type="file"
                ref={fileInputRef}
                onChange={(e) => setFile(e.target.files[0])}
                className="hidden"
              />

              <div className="flex gap-2">
                <button
                  onClick={() => fileInputRef.current.click()}
                  disabled={!selectedChat}
                  className="p-3 bg-gray-200 rounded-lg"
                >📎</button>

                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={!selectedChat}
                  className="flex-1 p-3 border rounded-lg"
                  placeholder="Type message..."
                />

                <button
                  onClick={handleSend}
                  disabled={!selectedChat || (!input.trim() && !file)}
                  className="p-3 px-5 rounded-lg bg-primary-600 text-white"
                >
                  Send
                </button>
              </div>
            </div>

          </div>

        </div>
      </div>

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
