// src/components/common/meet/MeetingRoom.jsx
import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
} from "react";
import {
  Mic,
  Video,
  ScreenShare,
  Globe,
  AlertTriangle,
  Disc,
} from "lucide-react";
import { ACTIVE_USER_ID } from "./mockData";
import MeetingControls from "./MeetingControls";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../../utils/dateUtils";

/* ---------------- SYSTEM MESSAGE (TOP BANNER) ---------------- */
const SystemMessage = ({ message, type = "warning" }) => {
  if (!message) return null;

  const color = type === "error" ? "bg-red-600" : "bg-yellow-500";

  return (
    <div
      className={`absolute top-0 left-1/2 -translate-x-1/2 mt-4 p-3 rounded-lg shadow-2xl z-50 flex items-center space-x-2 ${color} text-white transition-all duration-300 ease-in-out`}
    >
      <AlertTriangle className="w-5 h-5" />
      <span className="font-medium text-sm">{message}</span>
    </div>
  );
};

/* ---------------- MAIN MEETING ROOM ---------------- */
export default function MeetingRoom({
  meeting,
  users,
  onLeave,
  onOpenPanel,
  activeSpeakerId: externalActiveSpeakerId,
  setActiveSpeakerId: setExternalActiveSpeakerId,
}) {
  // Map meeting participant IDs -> user objects
  const allParticipants = (meeting.participants || [])
    .map((id) => users.find((u) => u.id === id))
    .filter(Boolean);

  // Active speaker (can come from inside or parent)
  const [internalActiveSpeakerId, setInternalActiveSpeakerId] = useState(
    allParticipants[0]?.id || null
  );
  const activeSpeakerId = externalActiveSpeakerId ?? internalActiveSpeakerId;
  const setActiveSpeakerId =
    setExternalActiveSpeakerId ?? setInternalActiveSpeakerId;

  const [isMicOn, setIsMicOn] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const [systemMessage, setSystemMessage] = useState(null);

  const micStreamRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const localVideoRef = useRef(null);

  const displayMessage = useCallback((message, duration = 4000) => {
    setSystemMessage(message);
    const timer = setTimeout(() => setSystemMessage(null), duration);
    return () => clearTimeout(timer);
  }, []);

  const stopStream = (streamRef) => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  /* -------------------------------------------------------
     ON MOUNT: show hint & cleanup on unmount
  ------------------------------------------------------- */
  useEffect(() => {
    displayMessage(
      "Video and audio are off by default. Turn them on when ready.",
      3000
    );

    return () => {
      stopStream(micStreamRef);
      stopStream(cameraStreamRef);
      stopStream(screenStreamRef);
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, [displayMessage]);

  /* -------------------------------------------------------
    🎤 TOGGLE MICROPHONE
  ------------------------------------------------------- */
  const handleToggleMic = async () => {
    if (isMicOn) {
      micStreamRef.current
        ?.getAudioTracks()
        .forEach((t) => (t.enabled = false));
      setIsMicOn(false);
    } else {
      try {
        if (
          micStreamRef.current &&
          micStreamRef.current.getAudioTracks().length > 0
        ) {
          micStreamRef.current
            .getAudioTracks()
            .forEach((t) => (t.enabled = true));
        } else {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
          micStreamRef.current = stream;
        }
        setIsMicOn(true);
      } catch (err) {
        console.error("Mic access denied:", err);
        displayMessage(
          "❌ Microphone access denied or in use by another app.",
          4000
        );
      }
    }
  };

  /* -------------------------------------------------------
    📹 TOGGLE CAMERA
  ------------------------------------------------------- */
  const handleToggleCamera = async () => {
    if (isCameraOn) {
      stopStream(cameraStreamRef);
      if (localVideoRef.current) localVideoRef.current.srcObject = null;
      setIsCameraOn(false);
    } else {
      try {
        const requestAudio =
          !isMicOn && !micStreamRef.current; // only ask for audio if mic is off

        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: requestAudio,
        });

        stopStream(cameraStreamRef);
        cameraStreamRef.current = stream;

        if (localVideoRef.current && !isScreenSharing) {
          localVideoRef.current.srcObject = stream;
        }

        if (requestAudio && stream.getAudioTracks().length > 0) {
          micStreamRef.current = stream;
          setIsMicOn(true);
        }

        setIsCameraOn(true);
      } catch (err) {
        console.error("Camera access denied:", err);
        displayMessage("❌ Camera access denied or blocked.", 4000);
      }
    }
  };

  /* -------------------------------------------------------
    🖥️ TOGGLE SCREEN SHARE
  ------------------------------------------------------- */
  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      stopStream(screenStreamRef);
      setIsScreenSharing(false);

      if (localVideoRef.current && cameraStreamRef.current) {
        localVideoRef.current.srcObject = cameraStreamRef.current;
      } else if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });

        stopStream(screenStreamRef);
        screenStreamRef.current = stream;

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        const track = stream.getVideoTracks()[0];
        track.onended = () => {
          displayMessage("Screen sharing stopped by browser control.", 3000);
          setIsScreenSharing(false);
          if (localVideoRef.current && cameraStreamRef.current) {
            localVideoRef.current.srcObject = cameraStreamRef.current;
          } else if (localVideoRef.current) {
            localVideoRef.current.srcObject = null;
          }
        };

        setIsScreenSharing(true);
        displayMessage("Screen sharing started.", 2000);
      } catch (err) {
        console.error("Screen sharing failed:", err);
        displayMessage("⚠️ Screen sharing was cancelled or failed.", 4000);
      }
    }
  };

  /* -------------------------------------------------------
    ⏺️ TOGGLE RECORDING
  ------------------------------------------------------- */
  const handleToggleRecording = async () => {
    const chunks = [];
    const streamToRecord =
      screenStreamRef.current ||
      cameraStreamRef.current ||
      micStreamRef.current;

    if (!isRecording) {
      if (!streamToRecord) {
        displayMessage(
          "⚠️ Start your mic, camera, or screen share before recording.",
          4000
        );
        return;
      }

      try {
        mediaRecorderRef.current = new MediaRecorder(streamToRecord, {
          mimeType: "video/webm; codecs=vp8",
        });

        mediaRecorderRef.current.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };

        mediaRecorderRef.current.onstop = () => {
          const blob = new Blob(chunks, { type: "video/webm" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.style.display = "none";
          a.href = url;
          a.download = `meeting_recording_${new Date().toISOString()}.webm`;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          displayMessage(
            "✅ Recording saved and downloaded successfully.",
            5000
          );
        };

        mediaRecorderRef.current.onerror = (event) => {
          console.error("MediaRecorder Error:", event.error);
          displayMessage(`❌ Recording error: ${event.error.name}`, 6000);
          setIsRecording(false);
        };

        mediaRecorderRef.current.start();
        setIsRecording(true);
        displayMessage("🔴 Recording in progress...", 2000);
      } catch (err) {
        console.error("Recording failed:", err);
        displayMessage("❌ Failed to start recording.", 4000);
      }
    } else {
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
        displayMessage(
          "Recording stopped. Preparing file for download...",
          4000
        );
      }
      setIsRecording(false);
    }
  };

  const handleTileClick = (id) => {
    setActiveSpeakerId(id);
  };

  const activeParticipant = allParticipants.find(
    (u) => u.id === activeSpeakerId
  );

  /* -------------------------------------------------------
    RENDER
  ------------------------------------------------------- */
  return (
    <div className="relative flex flex-col h-screen bg-[#0E1117] text-gray-100 font-sans">
      <SystemMessage message={systemMessage} />
      {/* HEADER */}
      <div className="text-white text-lg font-semibold p-4 flex items-center justify-between border-b border-gray-800 shadow-md">
        <div className="flex items-center gap-4">
          <Globe className="w-6 h-6 text-sky-400" />
          <span>
            {meeting.title} ({allParticipants.length} participants)
          </span>

          {isRecording && (
            <div className="flex items-center space-x-1 bg-red-600 text-white px-3 py-1 rounded-full text-sm font-bold">
              <Disc className="w-4 h-4 animate-pulse" />
              <span>REC</span>
            </div>
          )}

          {isScreenSharing && (
            <div className="flex items-center space-x-1 bg-green-600 text-white px-3 py-1 rounded-full text-sm font-bold">
              <ScreenShare className="w-4 h-4" />
              <span>Sharing Screen</span>
            </div>
          )}
        </div>

        <span className="text-sm text-gray-400">
          {formatTimeOnly()}
        </span>
      </div>
      {/* MAIN BODY: big view + side strip */}
      <div className="flex-grow flex p-4 gap-4 overflow-hidden">
        {/* MAIN ACTIVE VIEW */}
        <div className="flex-grow rounded-2xl bg-gray-900 shadow-2xl relative overflow-hidden">
          {activeSpeakerId === ACTIVE_USER_ID &&
            (isCameraOn || isScreenSharing) ? (
            <video
              ref={localVideoRef}
              autoPlay
              muted
              className="w-full h-full object-cover rounded-2xl"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-800/80">
              {activeParticipant ? (
                <span className="text-6xl font-extrabold text-sky-400/90 p-4 border-4 border-sky-400/50 rounded-full w-32 h-32 flex items-center justify-center">
                  {activeParticipant.initials}
                </span>
              ) : (
                <span className="text-xl text-gray-500">
                  Select a participant
                </span>
              )}
            </div>
          )}

          <div className="absolute bottom-4 left-4 bg-black/50 backdrop-blur-sm px-4 py-2 rounded-xl text-white font-bold text-xl">
            {activeParticipant?.name || "Active Speaker"}
          </div>

          {activeSpeakerId === ACTIVE_USER_ID && (
            <div className="absolute top-4 right-4 flex flex-col items-end gap-2">
              <span
                className={`text-xs px-3 py-1 rounded-full font-semibold ${isMicOn ? "bg-green-600" : "bg-red-600"
                  }`}
              >
                <Mic className="w-3 h-3 inline mr-1" />{" "}
                {isMicOn ? "Mic On" : "Muted"}
              </span>
              <span
                className={`text-xs px-3 py-1 rounded-full font-semibold ${isCameraOn ? "bg-sky-600" : "bg-gray-600"
                  }`}
              >
                <Video className="w-3 h-3 inline mr-1" />{" "}
                {isCameraOn ? "Video On" : "Video Off"}
              </span>
            </div>
          )}
        </div>

        {/* SIDE STRIP: small tiles for all participants */}
        <div className="flex flex-col gap-3 p-2 w-40 md:w-56 lg:w-64 overflow-y-auto overflow-x-hidden">
          {allParticipants.map((user) => {
            const isActive = user.id === activeSpeakerId;
            const isYou = user.id === ACTIVE_USER_ID;

            return (
              <button
                key={user.id}
                type="button"
                onClick={() => handleTileClick(user.id)}
                className={`
                  relative bg-gray-800 rounded-xl shadow-lg h-32 md:h-40 flex items-center justify-center outline-none transition-all duration-150
                  ${isActive
                    ? "ring-4 ring-sky-500 ring-offset-2 ring-offset-[#0E1117]"
                    : "hover:ring-2 hover:ring-gray-600"
                  }
                `}
              >
                <div className="text-white font-bold text-3xl opacity-80">
                  {user.initials}
                </div>

                <div className="absolute bottom-1 left-1 bg-black/60 px-2 py-0.5 rounded-md text-white text-xs font-medium">
                  {user.name}
                </div>

                <div className="absolute top-1 right-1 flex items-center gap-1">
                  <span
                    className={`p-1 rounded-full ${isYou && isMicOn ? "bg-green-500" : "bg-red-500"
                      }`}
                  >
                    <Mic className="w-3 h-3 text-white" />
                  </span>
                  <span
                    className={`p-1 rounded-full ${isYou && isCameraOn ? "bg-sky-500" : "bg-gray-600"
                      }`}
                  >
                    <Video className="w-3 h-3 text-white" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      {/* BOTTOM CONTROLS */}
      <div className="border-t border-gray-800 bg-gray-900/50 backdrop-blur-sm">
        <MeetingControls
          isMicOn={isMicOn}
          isCameraOn={isCameraOn}
          isScreenSharing={isScreenSharing}
          isRecording={isRecording}
          onToggleMic={handleToggleMic}
          onToggleCamera={handleToggleCamera}
          onToggleScreenShare={handleToggleScreenShare}
          onToggleRecording={handleToggleRecording}
          onOpenPanel={onOpenPanel}
          onLeave={onLeave}
        />
      </div>
    </div>
  );
}
