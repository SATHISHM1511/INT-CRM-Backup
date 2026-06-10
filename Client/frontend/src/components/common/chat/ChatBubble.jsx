import React from 'react';

export default function ChatBubble({ msg, isMe }) {

    // Determine bubble styling
    const alignment = isMe ? 'justify-end' : 'justify-start';
    const bubbleColor = isMe ? 'bg-indigo-500 text-white' : 'bg-gray-200 text-gray-800';
    const corner = isMe ? 'rounded-br-none' : 'rounded-bl-none';
    // Use senderColor for the text of non-me messages (sender name)
    const senderColor = isMe ? '#FFFFFF' : msg.senderColor || '#000000';

    // Check if the message is from a system user (like an admin) or a group message 
    // to decide whether to display the sender's name above the bubble.
    const showSenderName = !isMe && (msg.type === 'group' || msg.type === 'private');

    return (
        <div className={`flex ${alignment} mb-2`}>
            <div className={`max-w-[75%] md:max-w-[60%] lg:max-w-[50%] p-3 rounded-xl shadow-sm ${bubbleColor} ${corner}`}>

                {/* Sender Name Display */}
                {showSenderName && (
                    <p className="font-semibold text-xs mb-1 opacity-90" style={{ color: senderColor }}>
                        {/* Remove the (Active) part for clean display */}
                        {msg.sender.replace(' (Active)', '').replace(' (TL)', '')}
                    </p>
                )}

                {/* File Attachment Display */}
                {msg.file && (
                    <div className="mb-2 p-2 bg-white bg-opacity-20 rounded border border-white border-opacity-30">
                        {msg.file.name && msg.file.name.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                            <img
                                src={msg.file.url}
                                alt="attachment"
                                className="max-w-full h-auto rounded mb-2 object-cover max-h-60"
                            />
                        ) : (
                            <p className="text-xs font-semibold flex items-center mb-1 truncate">
                                <span className='mr-1'>📎</span> {msg.file.name || 'Attachment'}
                            </p>
                        )}

                        <div className="flex gap-3 mt-1">
                            <a
                                href={msg.file.url || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`text-xs underline font-medium ${isMe ? 'text-white' : 'text-indigo-600'}`}
                                onClick={(e) => {
                                    if (!msg.file.url || msg.file.url === '#') e.preventDefault();
                                }}
                            >
                                Preview
                            </a>
                            <a
                                href={msg.file.url || '#'}
                                download={msg.file.name || 'download'}
                                className={`text-xs underline font-medium ${isMe ? 'text-white' : 'text-indigo-600'}`}
                                onClick={(e) => {
                                    e.preventDefault();
                                    if (!msg.file.url || msg.file.url === '#') return;

                                    fetch(msg.file.url)
                                        .then(resp => resp.blob())
                                        .then(blob => {
                                            const url = window.URL.createObjectURL(blob);
                                            const a = document.createElement('a');
                                            a.style.display = 'none';
                                            a.href = url;
                                            a.download = msg.file.name || 'download';
                                            document.body.appendChild(a);
                                            a.click();
                                            window.URL.revokeObjectURL(url);
                                            document.body.removeChild(a);
                                        })
                                        .catch(() => window.open(msg.file.url, '_blank'));
                                }}
                            >
                                Download
                            </a>
                        </div>
                    </div>
                )}

                {/* Message Text */}
                {msg.text && msg.text.length > 0 && (
                    <p className="text-sm break-words whitespace-pre-wrap leading-relaxed">
                        {msg.text}
                    </p>
                )}

                {/* Time Stamp */}
                <p className={`mt-1 text-[10px] text-right opacity-80 ${isMe ? 'text-indigo-100' : 'text-gray-500'}`}>
                    {msg.time}
                </p>
            </div>
        </div>
    );
}