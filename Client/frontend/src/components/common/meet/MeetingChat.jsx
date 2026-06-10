import React, { useState, useEffect, useRef } from "react";
import { Send, Smile, X } from "lucide-react";

const COMMON_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "👏", "🎉", "🔥"];

export default function MeetingChat({ messages, onSendMessage, onSendReaction, currentUserId, onClose }) {
    const [input, setInput] = useState("");
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = (e) => {
        e.preventDefault();
        if (!input.trim()) return;
        onSendMessage(input);
        setInput("");
        setShowEmojiPicker(false);
    };

    const handleEmojiClick = (emoji) => {
        setInput(prev => prev + emoji);
        setShowEmojiPicker(false);
    };

    return (
        <div className="w-full bg-[#202124] flex flex-col h-full shadow-xl relative text-gray-200">
            {/* Header */}
            <div className="p-4 border-b border-gray-700/50 flex justify-between items-center bg-[#202124]">
                <h2 className="font-[500] text-[#e8eaed] text-[18px]">In-call messages</h2>
                <button onClick={onClose} className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-full transition-colors">
                    <X className="w-5 h-5" />
                </button>
            </div>


            {/* Messages */}
            <style>
                {`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 8px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: #202124;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #3c4043;
                    border-radius: 10px;
                    border: 2px solid #202124;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: #5f6368;
                }
                `}
            </style>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 custom-scrollbar min-h-0 bg-[#202124] border-r border-[#202124]">
                {messages.length === 0 && (
                    <div className="text-center text-gray-500 text-sm mt-10">
                        No messages yet. Start the conversation!
                    </div>
                )}
                {messages.map((msg, idx) => {
                    const isMe = msg.senderId === currentUserId;
                    return (
                        <div key={idx} className={`flex gap-3 mb-4 mx-2 ${isMe ? "flex-row-reverse" : "flex-row"}`}>
                            {msg.senderProfilePhoto ? (
                                <img
                                    src={msg.senderProfilePhoto}
                                    alt={msg.senderName}
                                    className="w-8 h-8 rounded-full border border-gray-700 shadow-sm shrink-0 object-cover mt-1"
                                />
                            ) : (
                                <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-sm font-bold text-white shrink-0 mt-1 shadow-sm">
                                    {msg.senderName?.charAt(0).toUpperCase() || "U"}
                                </div>
                            )}
                            <div className={`flex flex-col max-w-[75%] ${isMe ? "items-end" : "items-start"}`}>
                                <div className={`flex items-baseline gap-2 mb-1 ${isMe ? "flex-row-reverse" : "flex-row"}`}>
                                    <span className="font-semibold text-[13px] text-gray-200 truncate max-w-[120px]">{msg.senderName}</span>
                                    <span className="text-[11px] text-gray-500 whitespace-nowrap">{msg.time}</span>
                                </div>
                                <div className={`text-[14px] leading-snug whitespace-pre-wrap break-words px-3 py-2 rounded-2xl ${isMe ? "bg-[#8ab4f8] text-gray-900 rounded-tr-sm" : "bg-[#3c4043] text-gray-200 rounded-tl-sm"
                                    }`}>
                                    {msg.text}
                                </div>
                            </div>
                        </div>
                    );
                })}
                <div ref={messagesEndRef} className="pb-2" />
            </div>

            {/* Reactions */}
            <div className="px-4 py-2 bg-[#202124] border-t border-gray-700/50 flex justify-start gap-2 overflow-x-auto shrink-0 z-10 custom-scrollbar">
                {COMMON_EMOJIS.map(emoji => (
                    <button
                        key={emoji}
                        onClick={() => onSendReaction(emoji)}
                        className="text-xl hover:scale-125 transition-transform p-1.5 hover:bg-white/10 rounded-full cursor-pointer"
                        title="React"
                    >
                        {emoji}
                    </button>
                ))}
            </div>

            {/* Input */}
            <form onSubmit={handleSend} className="p-4 border-t border-gray-700/50 bg-[#202124] relative shrink-0 z-20">
                {showEmojiPicker && (
                    <div className="absolute bottom-20 left-4 bg-[#202124] border border-gray-600 rounded-lg p-2 shadow-xl grid grid-cols-4 gap-2 z-10">
                        {COMMON_EMOJIS.map(emoji => (
                            <button
                                key={emoji}
                                type="button"
                                onClick={() => handleEmojiClick(emoji)}
                                className="text-2xl hover:bg-gray-700 p-2 rounded transition-colors"
                            >
                                {emoji}
                            </button>
                        ))}
                    </div>
                )}

                <div className="flex items-center gap-2 bg-[#303134] rounded-full p-1 pl-3 shadow-inner">
                    <button
                        type="button"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        className="p-2 rounded-full text-gray-400 hover:bg-white/10 hover:text-[#8ab4f8] transition-colors"
                    >
                        <Smile className="w-5 h-5" />
                    </button>
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Send a message"
                        className="flex-1 bg-transparent border-none px-2 py-2 text-[14px] text-white focus:ring-0 outline-none placeholder-gray-400"
                    />
                    <button
                        type="submit"
                        disabled={!input.trim()}
                        className="p-2 rounded-full text-gray-400 hover:bg-white/10 hover:text-[#8ab4f8] disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-gray-400 transition-colors"
                    >
                        <Send className="w-5 h-5 -ml-1 border-none" />
                    </button>
                </div>
            </form>
        </div>
    );
}
