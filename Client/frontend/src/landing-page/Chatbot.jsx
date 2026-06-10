import React, { useState, useEffect, useRef } from 'react';

const Chatbot = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        { text: "Hi there! 👋 I'm your Skandax Assistant. How can I help you today?", isBot: true }
    ]);
    const [input, setInput] = useState('');
    const chatEndRef = useRef(null);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        if (isOpen) scrollToBottom();
    }, [messages, isOpen]);

    const handleSend = (e) => {
        e.preventDefault();
        if (!input.trim()) return;

        const userMsg = input;
        setMessages(prev => [...prev, { text: userMsg, isBot: false }]);
        setInput('');

        // Simulated AI Response
        setTimeout(() => {
            let reply = "That's a great question! One of our experts at Skandax INT can definitely help with that. Would you like to schedule a demo?";
            if (userMsg.toLowerCase().includes('price')) reply = "Our plans start from ₹720/mo (Yearly). You can check the detailed pricing in our 'Pricing' section!";
            if (userMsg.toLowerCase().includes('feature')) reply = "Skandax INT includes AI Transcripts, Unified Messaging, CRM, and advanced productivity tracking. Which one would you like to know more about?";

            setMessages(prev => [...prev, { text: reply, isBot: true }]);
        }, 1000);
    };

    return (
        <div className="fixed bottom-8 right-8 z-[100] font-outfit">
            {/* Chat Button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`w-16 h-16 rounded-full bg-primary shadow-2xl shadow-primary/40 flex items-center justify-center text-white transition-all hover:scale-110 active:scale-90 ${isOpen ? 'rotate-[360deg]' : ''}`}
            >
                {isOpen ? (
                    <span className="text-2xl font-black">✕</span>
                ) : (
                    <div className="relative">
                        <span className="text-3xl">🤖</span>
                        <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-white rounded-full animate-pulse"></div>
                    </div>
                )}
            </button>

            {/* Chat Window */}
            {isOpen && (
                <div className="absolute bottom-20 right-0 w-[400px] h-[600px] bg-white rounded-[2.5rem] shadow-2xl border border-slate-100 flex flex-col overflow-hidden animate-fade-in-up">
                    {/* Header */}
                    <div className="bg-primary p-6 text-white">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-2xl">🤖</div>
                            <div>
                                <h3 className="font-bold text-lg leading-tight">Skandax Assistant</h3>
                                <div className="flex items-center gap-2 mt-1">
                                    <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
                                    <span className="text-xs font-medium text-white/70 tracking-wide uppercase">AI Active</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-4 no-scrollbar">
                        {messages.map((msg, i) => (
                            <div key={i} className={`flex ${msg.isBot ? 'justify-start' : 'justify-end'}`}>
                                <div className={`max-w-[80%] p-4 rounded-3xl text-sm font-medium leading-relaxed ${msg.isBot
                                        ? 'bg-slate-100 text-dark rounded-tl-none'
                                        : 'bg-primary text-white rounded-tr-none shadow-lg shadow-primary/10'
                                    }`}>
                                    {msg.text}
                                </div>
                            </div>
                        ))}
                        <div ref={chatEndRef} />
                    </div>

                    {/* Input */}
                    <div className="p-6 border-t border-slate-50">
                        <form onSubmit={handleSend} className="flex gap-2 relative">
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Type a message..."
                                className="w-full pl-6 pr-14 py-4 rounded-2xl bg-slate-50 border border-slate-100 focus:border-primary outline-none transition-all font-medium text-sm"
                            />
                            <button
                                type="submit"
                                className="absolute right-2 top-2 w-10 h-10 bg-primary text-white rounded-xl flex items-center justify-center shadow-lg shadow-primary/20 hover:scale-105 transition-all"
                            >
                                <b>→</b>
                            </button>
                        </form>
                        <p className="text-[10px] text-center text-slate-400 mt-3 font-bold uppercase tracking-widest italic">Powered by Skandax AI Engine</p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Chatbot;
