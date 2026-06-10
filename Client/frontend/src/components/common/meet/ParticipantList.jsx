import React from "react";
import { Mic, MicOff, Video, VideoOff, Hand, Lock, Unlock, UserX, Shield, ShieldAlert } from "lucide-react";

export default function ParticipantList({
    participants,
    isHost,
    currentUserId,
    onKick,
    onMute,
    onToggleVideo,
    onToggleLock,
    isLocked,
    waitingUsers,
    onApproveJoin,
    onDenyJoin
}) {
    return (
        <div className="w-80 bg-gray-800 border-l border-gray-700 flex flex-col h-full shadow-xl">
            {/* Header */}
            <div className="p-4 border-b border-gray-700 flex justify-between items-center bg-gray-900/50">
                <h2 className="font-bold text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-indigo-400" />
                    Participants ({participants.length})
                </h2>
                {isHost && (
                    <button
                        onClick={() => onToggleLock(!isLocked)}
                        className={`p-2 rounded-lg transition-colors ${isLocked ? "bg-red-500/20 text-red-400" : "bg-gray-700 text-gray-400 hover:bg-gray-600"}`}
                        title={isLocked ? "Unlock Meeting" : "Lock Meeting"}
                    >
                        {isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                    </button>
                )}
            </div>

            {/* Waiting Room (Host Only) */}
            {isHost && waitingUsers.length > 0 && (
                <div className="p-4 bg-yellow-500/10 border-b border-yellow-500/20">
                    <h3 className="text-xs font-bold text-yellow-500 uppercase mb-3 flex items-center gap-2">
                        <ShieldAlert className="w-3 h-3" />
                        Waiting Room ({waitingUsers.length})
                    </h3>
                    <div className="space-y-2">
                        {waitingUsers.map((user) => (
                            <div key={user.socketId} className="flex items-center justify-between bg-gray-900/50 p-2 rounded-lg">
                                <span className="text-sm text-gray-200 truncate max-w-[100px]">{user.userName || "Guest"}</span>
                                <div className="flex gap-1">
                                    <button
                                        onClick={() => onApproveJoin(user.socketId)}
                                        className="px-2 py-1 bg-green-600 hover:bg-green-500 text-white text-xs rounded transition-colors"
                                    >
                                        Allow
                                    </button>
                                    <button
                                        onClick={() => onDenyJoin(user.socketId)}
                                        className="px-2 py-1 bg-red-600 hover:bg-red-500 text-white text-xs rounded transition-colors"
                                    >
                                        Deny
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                {participants.map((p) => (
                    <div key={p.socketId} className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-700/50 transition-colors group">
                        <div className="flex items-center gap-3 overflow-hidden">
                            {(p.profileImage || p.profilePhoto) ? (
                                <img
                                    src={p.profileImage || p.profilePhoto}
                                    alt={p.userName || "User"}
                                    className="w-8 h-8 rounded-full object-cover shrink-0 participant-avatar"
                                />
                            ) : (
                                <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold shrink-0 text-white participant-avatar">
                                    {p.userName ? p.userName.charAt(0).toUpperCase() : "U"}
                                </div>
                            )}
                            <div className="flex flex-col min-w-0">
                                <span className="text-sm font-medium text-gray-200 truncate flex items-center gap-1">
                                    {p.userName || "User"}
                                    {p.socketId === currentUserId && <span className="text-xs text-gray-500">(You)</span>}
                                    {p.isHost && <span className="text-xs bg-indigo-500/20 text-indigo-300 px-1.5 rounded">Host</span>}
                                </span>
                                <div className="flex gap-1">
                                    {p.isHandRaised && <span className="text-xs text-yellow-400 flex items-center gap-0.5"><Hand className="w-3 h-3" /> Hand Raised</span>}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-1">
                            {/* Status Icons */}
                            <div className={`p-1.5 rounded-md ${p.isMuted ? "text-red-400 bg-red-400/10" : "text-green-400 bg-green-400/10"}`}>
                                {p.isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                            </div>
                            <div className={`p-1.5 rounded-md ${p.isVideoOff ? "text-red-400 bg-red-400/10" : "text-green-400 bg-green-400/10"}`}>
                                {p.isVideoOff ? <VideoOff className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
                            </div>

                            {/* Host Actions */}
                            {isHost && p.socketId !== currentUserId && (
                                <div className="flex items-center gap-1 ml-2 opacity-0 group-hover:opacity-100 transition-opacity border-l border-gray-600 pl-2">
                                    <button
                                        onClick={() => onMute(p.socketId, !p.isMuted)}
                                        className={`p-1.5 rounded hover:bg-gray-600 ${p.isMuted ? "text-green-400" : "text-gray-400 hover:text-white"}`}
                                        title={p.isMuted ? "Unmute User" : "Mute User"}
                                    >
                                        {p.isMuted ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                                    </button>
                                    <button
                                        onClick={() => onKick(p.socketId)}
                                        className="p-1.5 hover:bg-red-500/20 rounded text-red-400 hover:text-red-300"
                                        title="Remove User"
                                    >
                                        <UserX className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
