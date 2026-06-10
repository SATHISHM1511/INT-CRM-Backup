// src/components/common/meet/MeetingControls.jsx
import React from "react";
import {
  Mic,
  Video,
  ScreenShare,
  PhoneOff,
  Users,
  MessageSquare,
  Menu,
  Disc,
} from "lucide-react";

export default function MeetingControls({
  isMicOn,
  isCameraOn,
  isScreenSharing,
  isRecording,
  onToggleMic,
  onToggleCamera,
  onToggleScreenShare,
  onToggleRecording,
  onOpenPanel,
  onLeave,
}) {
  const Button = ({
    icon: Icon,
    onClick,
    isActive,
    label,
    disabled = false,
    isDanger = false,
  }) => {
    const activeClass = isActive
      ? "bg-sky-600 text-white"
      : "bg-gray-700 text-gray-300 hover:bg-gray-600";
    const dangerClass = isDanger
      ? "bg-red-600 hover:bg-red-700 text-white"
      : "";

    return (
      <button
        onClick={onClick}
        disabled={disabled}
        className={`
          p-3 rounded-full shadow-lg transition-colors duration-200
          flex items-center justify-center 
          ${isDanger ? dangerClass : activeClass}
          ${disabled ? "opacity-50 cursor-not-allowed" : ""}
        `}
        aria-label={label}
        title={label}
      >
        <Icon className="w-6 h-6" />
      </button>
    );
  };

  return (
    <div className="flex justify-center items-center py-3 px-6 gap-6">
      {/* Mic Toggle */}
      <Button
        icon={Mic}
        onClick={onToggleMic}
        isActive={isMicOn}
        label={isMicOn ? "Mute Microphone" : "Unmute Microphone"}
      />

      {/* Camera Toggle */}
      <Button
        icon={Video}
        onClick={onToggleCamera}
        isActive={isCameraOn}
        label={isCameraOn ? "Turn Off Camera" : "Turn On Camera"}
      />

      {/* Screen Share Toggle */}
      <Button
        icon={ScreenShare}
        onClick={onToggleScreenShare}
        isActive={isScreenSharing}
        label={isScreenSharing ? "Stop Sharing" : "Start Screen Share"}
      />

      {/* Recording Toggle */}
      <Button
        icon={Disc}
        onClick={onToggleRecording}
        isActive={isRecording}
        label={isRecording ? "Stop Recording" : "Start Recording"}
        isDanger={isRecording}
      />

      {/* Participants */}
      <Button
        icon={Users}
        onClick={() => onOpenPanel && onOpenPanel("participants")}
        isActive={false}
        label="Participants"
      />

      {/* Chat */}
      <Button
        icon={MessageSquare}
        onClick={() => onOpenPanel && onOpenPanel("chat")}
        isActive={false}
        label="Chat"
      />

      {/* Leave Button */}
      <Button
        icon={PhoneOff}
        onClick={onLeave}
        isActive={true}
        isDanger={true}
        label="Leave Meeting"
      />
    </div>
  );
}
