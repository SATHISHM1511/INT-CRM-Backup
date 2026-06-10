// src/components/common/chat/ChatWindow.jsx
import { useState, useRef, useEffect } from "react";
import ChatSidebar from "./ChatSidebar";
import ChatBubble from "./ChatBubble";
import GroupModal from "./GroupModal";
import { users, groups, messagesData } from "../../../data/chatData";
import { useSocket } from "../../../context/SocketContext";
import { useAuth } from "../../../context/AuthContext";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../../utils/dateUtils";

export default function ChatWindow() {
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState(messagesData); // Ideally fetch from API
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const boxRef = useRef();
  const fileInputRef = useRef();

  const socket = useSocket();
  const { user } = useAuth();

  // Auto-scroll to bottom
  useEffect(() => {
    if (boxRef.current) {
      boxRef.current.scrollTop = boxRef.current.scrollHeight;
    }
  }, [messages, activeChat]);

  // Socket: Join Room & Listen for Messages
  useEffect(() => {
    if (!socket || !activeChat) return;

    const handleMessage = (data) => {
      // Check if message belongs to current active chat
      const isRelevant =
        (activeChat.isGroup && data.targetId === activeChat.id) ||
        (!activeChat.isGroup && (data.senderId === activeChat.id || data.targetId === activeChat.id));

      if (isRelevant) {
        setMessages((prev) => {
          // Avoid duplicates if we already added it optimistically (check by ID if possible, but here we use Date.now() which is risky for sync)
          // Better: just append.
          return [...prev, {
            id: Date.now(),
            sender: data.senderName || "Unknown",
            message: data.message,
            file: data.file,
            time: formatTimeOnly(),
            isMe: data.senderId === user.id
          }];
        });
      }
    };

    socket.on("receive-message", handleMessage);

    return () => {
      socket.off("receive-message", handleMessage);
    };
  }, [socket, activeChat, user]);

  const send = () => {
    if ((!text.trim() && !file) || !activeChat) return;

    const msgData = {
      senderId: user.id,
      senderName: user.name || user.email,
      senderRole: user.role,
      targetId: activeChat.id,
      targetRole: activeChat.role, // specific for private
      type: activeChat.isGroup ? "group" : "private",
      message: text,
      file: file ? { name: file.name, type: file.type } : null,
      time: new Date().toISOString(),
    };

    // Optimistic UI Update
    // const newMsg = {
    //   id: Date.now(),
    //   sender: "You",
    //   message: text,
    //   file: file ? { name: file.name, type: file.type } : null,
    //   time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    //   isMe: true
    // };
    // setMessages((prev) => [...prev, newMsg]);

    // Emit to server
    if (socket) {
      socket.emit("send-message", msgData);
    }

    setText("");
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Handler for file selection
  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  return (
    <div className="grid grid-cols-12 gap-0 h-[85vh] bg-white rounded-xl shadow-2xl overflow-hidden"> {/* Shadow-2xl for better look */}

      {/* LEFT SIDEBAR */}
      <div className="col-span-3 border-r flex flex-col"> {/* Added flex-col */}
        <div className="p-4 border-b">
          <h2 className="text-xl font-bold">Chats</h2>
        </div>
        <div className="flex-1 overflow-y-auto">
          <ChatSidebar
            users={users}
            groups={groups}
            onSelectChat={setActiveChat}
            openGroupModal={() => setShowModal(true)}
            activeChatId={activeChat?.id} // Pass active ID for styling
          />
        </div>
      </div>

      {/* RIGHT CHAT WINDOW */}
      <div className="col-span-9 flex flex-col h-full"> {/* Added h-full to ensure it takes full height */}

        {/* TOP TITLE - Enhanced */}
        <div className="p-4 border-b text-xl font-bold bg-gray-50 flex items-center h-[60px] flex-shrink-0"> {/* flex-shrink-0 to prevent shrinking */}
          {activeChat ? (
            <>
              <div className={`h-3 w-3 rounded-full mr-3 ${activeChat.isGroup ? 'bg-indigo-500' : 'bg-green-500'}`}></div>
              <span className="capitalize">{activeChat.name}</span>
            </>
          ) : (
            "Select a chat to begin"
          )}
        </div>

        {/* MESSAGE LIST - FIXED SCROLLING */}
        <div ref={boxRef} className="flex-1 overflow-y-auto p-6 space-y-4 bg-white"> {/* flex-1 ensures it takes remaining space */}
          {activeChat ? (
            messages.map((m) => <ChatBubble key={m.id} msg={m} />)
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400">
              <p>Your messages will appear here.</p>
            </div>
          )}
        </div>

        {/* INPUT BOX - FIXED AT BOTTOM */}
        <div className="p-4 border-t bg-white flex-shrink-0"> {/* flex-shrink-0 ensures it doesn't shrink */}
          {file && (
            <div className="p-2 mb-2 bg-blue-50 text-blue-800 rounded flex justify-between items-center">
              <span>File attached: **{file.name}**</span>
              <button onClick={() => setFile(null)} className="text-blue-500 hover:text-blue-700 font-bold">
                &times;
              </button>
            </div>
          )}

          <div className="flex items-center space-x-2">

            {/* HIDDEN FILE INPUT */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              className="hidden"
            />

            {/* ATTACH BUTTON (Triggers hidden input) */}
            <button
              onClick={() => fileInputRef.current.click()}
              disabled={!activeChat}
              className={`p-3 rounded-xl transition ${activeChat
                  ? "text-gray-500 hover:text-primary-600"
                  : "text-gray-300 cursor-not-allowed"
                }`}
              title="Attach File"
            >
              {/* Simple Paperclip Icon (using SVG) */}
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.578 6.578A4.5 4.5 0 0013.454 19l6.578-6.578a2.82 2.82 0 10-3.99-3.99l-6.574 6.574a1.82 1.82 0 102.574 2.574l6.578-6.578" />
              </svg>
            </button>

            {/* MESSAGE INPUT */}
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={activeChat ? "Type a message..." : "Select a chat to send a message"}
              className="flex-1 p-3 border border-gray-300 focus:ring-2 focus:ring-primary-500 rounded-xl disabled:bg-gray-100"
              onKeyDown={(e) => e.key === "Enter" && send()}
              disabled={!activeChat}
            />

            {/* SEND BUTTON - Using Icon */}
            <button
              onClick={send}
              disabled={!activeChat || (!text.trim() && !file)}
              className={`p-3 rounded-xl transition ${activeChat && (text.trim() || file)
                  ? "bg-primary-600 text-white hover:bg-primary-700"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"
                }`}
              title="Send Message"
            >
              {/* Simple Paper Plane Icon (using SVG) */}
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.923.947l5 1.429a1 1 0 001.17-1.409l-7-14z" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* GROUP MODAL */}
      {showModal && <GroupModal onClose={() => setShowModal(false)} />}
    </div>
  );
}