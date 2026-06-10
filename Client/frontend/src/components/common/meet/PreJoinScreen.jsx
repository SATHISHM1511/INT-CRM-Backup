import React, { useEffect, useRef } from "react";
import { Mic, MicOff, Video, VideoOff, Settings, User } from "lucide-react";

export default function PreJoinScreen({
    localStream,
    isMuted,
    isVideoOff,
    onToggleMute,
    onToggleVideo,
    onJoin,
    onRetry,
    userName,
    userProfilePhoto, // NEW PROP
    permissionError,
    meetingTitle
}) {
    const videoRef = useRef(null);

    useEffect(() => {
        if (videoRef.current && localStream) {
            videoRef.current.srcObject = localStream;
        }
    }, [localStream]);

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white p-4">
            {/* Fix: Meeting Title at Top Center */}
            {meetingTitle && (
                <h1 className="text-2xl md:text-4xl font-bold mb-8 text-center tracking-tight drop-shadow-lg text-white">
                    {meetingTitle}
                </h1>
            )}

            <div className="w-full max-w-4xl flex flex-col md:flex-row gap-8 items-center justify-center">

                {/* Video Preview Area */}
                <div className="relative w-full md:w-2/3 aspect-video bg-gray-800 rounded-2xl overflow-hidden shadow-2xl border border-gray-700 group">
                    {permissionError ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-gray-900/90 z-10">
                            <div className="bg-red-500/20 p-4 rounded-full mb-4 animate-pulse">
                                <VideoOff className="w-10 h-10 text-red-400" />
                            </div>
                            <h3 className="text-xl font-bold text-red-400 mb-2">
                                {permissionError.type === 'denied' ? "Camera/Mic Access Blocked" :
                                    permissionError.type === 'not_found' ? "No Devices Found" :
                                        "Media Access Error"}
                            </h3>
                            <p className="text-gray-400 mb-6 max-w-md">
                                {permissionError.type === 'denied' ? "Please allow camera and microphone permissions in your browser settings to join the meeting." :
                                    permissionError.type === 'not_found' ? "We couldn't find a camera or microphone. Please check your devices." :
                                        "An error occurred while accessing your camera or microphone."}
                            </p>
                            <button
                                onClick={onRetry}
                                className="px-6 py-2 bg-gray-700 hover:bg-gray-600 rounded-full text-white font-medium transition-colors flex items-center gap-2"
                            >
                                <Settings className="w-4 h-4" />
                                Retry Permissions
                            </button>
                        </div>
                    ) : (
                        <>
                            <video
                                ref={videoRef}
                                autoPlay
                                muted
                                playsInline
                                className={`w-full h-full object-cover transform scale-x-[-1] ${isVideoOff ? 'hidden' : ''}`}
                            />

                            {/* Video Off Placeholder */}
                            {isVideoOff && (
                                <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
                                    {userProfilePhoto ? (
                                        <img
                                            src={userProfilePhoto}
                                            alt={userName}
                                            className="w-24 h-24 rounded-full object-cover shadow-lg border-2 border-indigo-600"
                                        />
                                    ) : (
                                        <div className="w-24 h-24 rounded-full bg-indigo-600 flex items-center justify-center text-3xl font-bold shadow-lg">
                                            {userName ? userName.charAt(0).toUpperCase() : <User className="w-10 h-10" />}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Status Indicators */}
                            <div className="absolute top-4 right-4 flex gap-2">
                                {isMuted && (
                                    <div className="bg-black/60 px-3 py-1 rounded-full text-xs font-medium backdrop-blur-sm flex items-center gap-1">
                                        <MicOff className="w-3 h-3 text-red-400" /> Muted
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {/* Controls Overlay - Always Visible */}
                    <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 flex gap-4 z-20">
                        <button
                            onClick={permissionError ? onRetry : onToggleMute}
                            className={`p-4 rounded-full transition-all duration-200 shadow-lg ${isMuted || permissionError ? 'bg-red-500 hover:bg-red-600' : 'bg-gray-700/80 hover:bg-gray-600 backdrop-blur-sm'}`}
                            title={permissionError ? "Retry Mic" : (isMuted ? "Unmute" : "Mute")}
                        >
                            {isMuted || permissionError ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                        </button>
                        <button
                            onClick={permissionError ? onRetry : onToggleVideo}
                            className={`p-4 rounded-full transition-all duration-200 shadow-lg ${isVideoOff || permissionError ? 'bg-red-500 hover:bg-red-600' : 'bg-gray-700/80 hover:bg-gray-600 backdrop-blur-sm'}`}
                            title={permissionError ? "Retry Camera" : (isVideoOff ? "Turn Video On" : "Turn Video Off")}
                        >
                            {isVideoOff || permissionError ? <VideoOff className="w-6 h-6" /> : <Video className="w-6 h-6" />}
                        </button>
                    </div>
                </div>

                {/* Join Controls Area */}
                <div className="w-full md:w-1/3 flex flex-col items-center text-center space-y-6">
                    <div>
                        <h1 className="text-3xl font-bold mb-2">Ready to join?</h1>
                        <p className="text-gray-400">
                            {permissionError ? "Fix permissions to continue" : "Check your audio and video settings"}
                        </p>
                    </div>

                    <div className="bg-gray-800 p-6 rounded-xl w-full shadow-lg border border-gray-700">
                        <div className="flex items-center justify-center gap-3 mb-6">
                            {userProfilePhoto ? (
                                <img
                                    src={userProfilePhoto}
                                    alt={userName}
                                    className="w-10 h-10 rounded-full object-cover border border-indigo-500"
                                />
                            ) : (
                                <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-lg font-bold">
                                    {userName ? userName.charAt(0).toUpperCase() : <User className="w-5 h-5" />}
                                </div>
                            )}
                            <div className="text-left">
                                <div className="font-semibold">{userName || "Guest"}</div>
                                <div className="text-xs text-gray-400">Joining as participant</div>
                            </div>
                        </div>

                        <button
                            onClick={onJoin}
                            disabled={!!permissionError}
                            className="w-full py-3 px-6 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-semibold text-lg transition-all shadow-lg hover:shadow-indigo-500/25 flex items-center justify-center gap-2"
                        >
                            Join Now
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
