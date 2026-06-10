// src/components/common/meet/MeetingChatBox.jsx
import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../../../context/AuthContext";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../../utils/dateUtils";

function ChatMessage({ message, currentUserId }) {
  const isMe = message.senderId === currentUserId;
  const name = message.senderName || (isMe ? "You" : "Unknown");

  return (
    <div className={`flex mb-4 ${isMe ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] p-3 rounded-xl shadow ${
          isMe
            ? "bg-sky-600 text-white rounded-br-none"
            : "bg-gray-200 text-gray-800 rounded-tl-none"
        }`}
      >
        {/* Sender name + time for everyone */}
        <div className="flex items-center justify-between mb-1 text-xs font-medium opacity-80">
          <span className="mr-2 truncate">{name}</span>
          <span className="ml-2 text-[0.7rem]">
            {message.time}
          </span>
        </div>

        <p className="text-sm">{message.text}</p>
      </div>
    </div>
  );
}

export default function MeetingChatBox({ meeting, onSendChat }) {
  const { user } = useAuth();
  const currentUserId = user?.id || "me"; // temporary fallback

  const [input, setInput] = useState("");
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [meeting.chat]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const currentTime = formatTimeOnly();

    const newMessage = {
      senderId: currentUserId,
      senderName: user?.name || user?.email?.split("@")[0] || "You",
      text: input.trim(),
      time: currentTime,
    };

    onSendChat(meeting.id, newMessage);
    setInput("");
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-2xl">
      {/* HEADER */}
      <div className="flex-shrink-0 p-4 border-b">
        <h3 className="text-xl font-bold text-gray-800">In-Call Chat</h3>
        <p className="text-sm text-gray-500">{meeting.title}</p>
      </div>

      {/* CHAT BODY */}
      <div className="flex-grow p-4 overflow-y-auto space-y-2">
        {meeting.chat.map((message, index) => (
          <ChatMessage
            key={index}
            message={message}
            currentUserId={currentUserId}
          />
        ))}
        <div ref={chatEndRef} />
      </div>

      {/* INPUT BOX */}
      <form
        onSubmit={handleSend}
        className="flex-shrink-0 p-4 border-t flex space-x-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Send a message..."
          className="flex-grow border border-gray-300 rounded-lg p-3 focus:ring-sky-500 focus:border-sky-500"
        />

        <button
          type="submit"
          className="bg-sky-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-sky-700 transition active:scale-95"
        >
          {/* Send icon */}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M22 2 11 13" />
            <path d="m22 2-7 20-4-9-9-4 20-7z" />
          </svg>
        </button>
      </form>
    </div>
  );
}
