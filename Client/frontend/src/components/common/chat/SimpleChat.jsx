// src/components/common/chat/SimpleChat.jsx
import React, { useRef, useState } from "react";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../../utils/dateUtils";

export default function SimpleChat() {
  const [messages, setMessages] = useState([
    {
      id: 1,
      from: "Sarah (TL)",
      text:
        "Team, just a quick reminder about the Alpha Project deadline this Friday.",
      time: "10:15 AM",
    },
    {
      id: 2,
      from: "You",
      text: "Thanks Sarah! Will submit by tomorrow.",
      time: "10:18 AM",
    },
  ]);

  const [text, setText] = useState("");
  const [file, setFile] = useState(null); // Added file state
  const boxRef = useRef();
  const fileInputRef = useRef(); // Ref for file input

  const send = () => {
    if (!text.trim() && !file) return; // Check for file too

    setMessages((m) => [
      ...m,
      {
        id: Date.now(),
        from: "You",
        text,
        file: file ? { name: file.name } : null, // Include file info
        time: formatTimeOnly(),
      },
    ]);

    setText("");
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = ""; // Reset file input


    setTimeout(() => {
      if (boxRef.current) {
        boxRef.current.scrollTop = boxRef.current.scrollHeight;
      }
    }, 50);
  };
  
  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  const ChatBubble = ({ m }) => {
    const isMe = m.from === "You";
    const hasFile = m.file;
    return (
      <div
        key={m.id}
        className={isMe ? "flex justify-end" : "flex items-start"}
      >
        <div
          className={`max-w-md shadow-md ${
            isMe
              ? "bg-primary-600 text-white rounded-t-xl rounded-bl-xl"
              : "bg-gray-200 rounded-t-xl rounded-br-xl"
          }`}
        >
          <div className="p-3">
            {!isMe && <div className="text-xs font-semibold mb-1 text-gray-600">{m.from}</div>}
            <div className="text-sm break-words">{m.text}</div>

            {/* File Attachment Card */}
            {hasFile && (
              <a 
                href="#" 
                className={`mt-2 p-3 flex items-center space-x-2 rounded-lg border transition ${
                  isMe ? "bg-primary-700 border-primary-800 hover:bg-primary-800" : "bg-white border-gray-300 hover:bg-gray-100 text-gray-800"
                }`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 10a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1-5a1 1 0 000 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                </svg>
                <span className="text-xs font-semibold truncate">{m.file.name}</span>
              </a>
            )}
          </div>
          <div className={`text-[10px] mt-1 px-3 py-1 ${isMe ? "text-primary-200 text-right" : "text-gray-500 text-left"}`}>
            {m.time}
          </div>
        </div>
      </div>
    );
  };


  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* CHAT BOX */}
      <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-2xl flex flex-col h-[600px]">

        <h2 className="text-xl font-bold mb-4 border-b pb-2 text-gray-700">
          Team Chat Channel: #general
        </h2>

        <div
          ref={boxRef}
          className="flex-1 overflow-y-auto space-y-4 p-4 mb-4 bg-gray-50 rounded-lg"
        >
          {messages.map((m) => (
            <ChatBubble key={m.id} m={m} />
          ))}
        </div>

        {/* INPUT */}
        <div className="border-t pt-4">
          {file && (
            <div className="p-2 mb-2 bg-blue-50 text-blue-800 rounded flex justify-between items-center">
              <span>File attached: **{file.name}**</span>
              <button onClick={() => setFile(null)} className="text-blue-500 hover:text-blue-700 font-bold">
                &times;
              </button>
            </div>
          )}
          <div className="flex items-center space-x-2">
          
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" />

            <button
              onClick={() => fileInputRef.current.click()}
              className="p-3 rounded-xl text-gray-500 hover:text-primary-600 transition"
              title="Attach File"
            >
              {/* Paperclip Icon */}
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.578 6.578A4.5 4.5 0 0013.454 19l6.578-6.578a2.82 2.82 0 10-3.99-3.99l-6.574 6.574a1.82 1.82 0 102.574 2.574l6.578-6.578" />
              </svg>
            </button>

            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 p-3 border border-gray-300 focus:ring-2 focus:ring-primary-500 rounded-xl"
              onKeyDown={(e) => e.key === "Enter" && send()}
            />
            
            <button
              onClick={send}
              disabled={!text.trim() && !file}
              className={`p-3 rounded-xl transition ${
                text.trim() || file
                  ? "bg-primary-600 text-white hover:bg-primary-700"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"
              }`}
              title="Send Message"
            >
              {/* Paper Plane Icon */}
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.923.947l5 1.429a1 1 0 001.17-1.409l-7-14z" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* ONLINE USERS */}
      <div className="bg-white p-6 rounded-xl shadow-lg">
        <h2 className="text-xl font-bold mb-4 text-gray-700 border-b pb-2">Online Team Members</h2>
        <ul className="space-y-3">
          <li className="flex items-center p-3 rounded-lg hover:bg-gray-50 transition">
            <div className="h-10 w-10 bg-pink-300 rounded-full mr-3 border-2 border-green-500"></div>
            <div className="flex flex-col">
                <span className="font-medium">Sarah (TL)</span>
                <span className="text-xs text-gray-500">Online</span>
            </div>
          </li>

          <li className="flex items-center p-3 rounded-lg hover:bg-gray-50 transition">
            <div className="h-10 w-10 bg-indigo-300 rounded-full mr-3 border-2 border-green-500"></div>
            <div className="flex flex-col">
                <span className="font-medium">Mike Thompson</span>
                <span className="text-xs text-gray-500">Online</span>
            </div>
          </li>
        </ul>
      </div>
    </div>
  );
}