import React, { useEffect, useState, useRef, useCallback, useReducer } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { useSocket, usePythonSocket } from "../../context/SocketContext";
import { useAuth } from "../../context/AuthContext";
import ParticipantList from "../../components/common/meet/ParticipantList";
import MeetingChat from "../../components/common/meet/MeetingChat";
import PreJoinScreen from "../../components/common/meet/PreJoinScreen";
import MeetingConsentModal from "../../components/common/meet/MeetingConsentModal";
import {
    Mic, MicOff, Video, VideoOff, PhoneOff, Monitor, Users,
    MessageSquare, ScreenShare, Disc, Square, Download, Hand, Lock,
    Pin, PinOff, Maximize2, Minimize2, Grid, Smile, Captions, CaptionsOff, ArrowDown
} from "lucide-react";

const COMMON_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "👏", "🎉", "🔥"];

const STUN_SERVERS = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:global.stun.twilio.com:3478" }
    ]
};

// Color cache for dominant colors from profile images
const colorCache = new Map();

/**
 * Extract dominant color from an image URL
 * Returns a promise that resolves to RGB tuple [r, g, b]
 */
const extractDominantColor = (imgUrl) => {
    return new Promise((resolve, reject) => {
        if (!imgUrl) {
            reject('No image URL');
            return;
        }

        // Check cache first
        if (colorCache.has(imgUrl)) {
            resolve(colorCache.get(imgUrl));
            return;
        }

        const img = new Image();
        img.crossOrigin = 'Anonymous'; // Handle CORS
        img.src = imgUrl;

        img.onload = () => {
            // Create canvas and draw image
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            // Scale down for performance (max 100px)
            const maxSize = 100;
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > maxSize) {
                    height *= maxSize / width;
                    width = maxSize;
                }
            } else {
                if (height > maxSize) {
                    width *= maxSize / height;
                    height = maxSize;
                }
            }

            canvas.width = width;
            canvas.height = height;

            // Draw and sample pixels
            ctx.drawImage(img, 0, 0, width, height);
            const imageData = ctx.getImageData(0, 0, width, height).data;

            // Simple dominant color algorithm (color quantization)
            const colorMap = new Map();
            let maxCount = 0;
            let dominantColor = [64, 64, 64]; // Fallback gray

            // Sample every 5th pixel for performance
            for (let i = 0; i < imageData.length; i += 20) {
                const r = imageData[i];
                const g = imageData[i + 1];
                const b = imageData[i + 2];

                // Skip very dark or very bright pixels
                const brightness = (r + g + b) / 3;
                if (brightness < 30 || brightness > 225) continue;

                // Quantize colors to reduce variations
                const quantizedR = Math.round(r / 10) * 10;
                const quantizedG = Math.round(g / 10) * 10;
                const quantizedB = Math.round(b / 10) * 10;

                const key = `${quantizedR},${quantizedG},${quantizedB}`;
                const count = (colorMap.get(key) || 0) + 1;
                colorMap.set(key, count);

                if (count > maxCount) {
                    maxCount = count;
                    dominantColor = [quantizedR, quantizedG, quantizedB];
                }
            }

            // Cache the result
            colorCache.set(imgUrl, dominantColor);

            // Cleanup cache periodically
            if (colorCache.size > 500) {
                const keys = Array.from(colorCache.keys());
                for (let i = 0; i < 100; i++) {
                    colorCache.delete(keys[i]);
                }
            }

            resolve(dominantColor);
        };

        img.onerror = () => {
            reject('Failed to load image');
        };
    });
};

/**
 * Convert RGB to HSL
 */
const rgbToHsl = (r, g, b) => {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;

    if (max === min) {
        h = s = 0; // achromatic
    } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }

    return [h * 360, s * 100, l * 100];
};

/**
 * Clamp HSL values to professional range
 */
const clampHsl = (h, s, l) => {
    // Clamp saturation to 40-60% for professional look
    const clampedS = Math.min(60, Math.max(40, s));

    // Clamp lightness to 35-50% for dark mode
    const clampedL = Math.min(50, Math.max(35, l));

    return [h % 360, clampedS, clampedL];
};

// Redundant getUserGradient removed (defined later)
//             light = 40;
//         }
//     } else {
//         // No profile photo: use deterministic hash
//         let hash = 5381;
//         for (let i = 0; i < seed.length; i++) {
//             hash = Math.imul((hash << 5) + hash, 1) ^ seed.charCodeAt(i);
//         }
//         const absHash = Math.abs(hash);

//         hue = absHash % 360;
//         sat = 45 + (absHash % 16);
//         light = 35 + ((absHash >> 4) % 16);
//     }

//     // 2-stop gradient: slightly lighter top-left → 8% darker bottom-right
//     const lightTop = `hsl(${hue}, ${sat}%, ${light}%)`;
//     const lightBottom = `hsl(${hue}, ${sat}%, ${Math.max(light - 8, 18)}%)`;

//     // Avatar circle color: slightly brighter than tile base
//     const avatarLight = Math.min(light + 10, 60);
//     const avatarBg = `hsl(${hue}, ${sat}%, ${avatarLight}%)`;

//     return {
//         background: `linear-gradient(135deg, ${lightTop} 0%, ${lightBottom} 100%)`,
//         avatarBg,
//         // Add data attribute to identify if using real image color
//         dataRealColor: useImageColor ? 'true' : 'false'
//     };
// };

// Helper for Audio Playback
const useAudioLevel = (stream, audioContext, isMuted, elementRef = null, onSpeakingChange = null, userId = null) => {
    const [isSpeaking, setIsSpeaking] = useState(false);
    const sourceRef = useRef(null);
    const animationRef = useRef(null);
    const smoothedVolumeRef = useRef(0);
    const lastSpeakingRef = useRef(false);

    useEffect(() => {
        if (!stream || !audioContext || isMuted) {
            setIsSpeaking(false);
            if (elementRef?.current) {
                elementRef.current.style.transform = "scale(1)";
            }
            return;
        }

        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length === 0) {
            setIsSpeaking(false);
            if (elementRef?.current) elementRef.current.style.transform = "scale(1)";
            return;
        }

        try {
            const analyser = audioContext.createAnalyser();
            analyser.fftSize = 256;
            const bufferLength = analyser.frequencyBinCount;
            const dataArray = new Uint8Array(bufferLength);

            const source = audioContext.createMediaStreamSource(stream);
            source.connect(analyser);
            sourceRef.current = source;

            const update = () => {
                analyser.getByteFrequencyData(dataArray);
                let sum = 0;
                for (let i = 0; i < bufferLength; i++) {
                    sum += dataArray[i];
                }
                const average = sum / bufferLength;

                // Speaking Detection (Binary for rings & Diarization)
                const speaking = average > 10;
                if (speaking !== lastSpeakingRef.current) {
                    lastSpeakingRef.current = speaking;
                    setIsSpeaking(speaking);
                    if (onSpeakingChange) {
                        onSpeakingChange(userId, speaking);
                    }
                }

                // Smooth Scaling (Continuous for bounce)
                const currentVolume = Math.min(average / 40, 1);

                // LERP: smooth = prev + (curr - prev) * lerpFactor
                smoothedVolumeRef.current += (currentVolume - smoothedVolumeRef.current) * 0.12;

                if (elementRef?.current) {
                    const scale = 1 + smoothedVolumeRef.current * 0.20; // 20% max bounce
                    elementRef.current.style.transform = `scale(${scale})`;
                }

                animationRef.current = requestAnimationFrame(update);
            };

            update();

            return () => {
                if (animationRef.current) cancelAnimationFrame(animationRef.current);
                if (sourceRef.current) {
                    try { sourceRef.current.disconnect(); } catch (e) { }
                }
            };
        } catch (e) {
            console.error("Audio Analysis Error:", e);
        }
    }, [stream, audioContext, isMuted, elementRef, onSpeakingChange, userId]);

    return isSpeaking;
};

const PeerAudio = React.memo(({ stream, peerId }) => {
    const audioRef = useRef(null);
    const [trackCount, setTrackCount] = useState(0);

    useEffect(() => {
        if (!stream) return;

        const updateTracks = () => {
            const tracks = stream.getAudioTracks();
            setTrackCount(tracks.length);
            if (audioRef.current) {
                audioRef.current.srcObject = stream;
                // Important: Only play if there is at least one audio track
                if (tracks.length > 0) {
                    audioRef.current.play().catch(e => {
                        // Suppress expected errors (like browser blocking autoplay)
                        if (e.name !== 'NotAllowedError') console.error(`[Audio] Play fail for ${peerId}:`, e);
                    });
                }
            }
        };

        updateTracks();

        // Listen for track additions
        stream.onaddtrack = updateTracks;
        stream.onremovetrack = updateTracks;

        return () => {
            stream.onaddtrack = null;
            stream.onremovetrack = null;
        };
    }, [stream, peerId]);

    return (
        <audio
            ref={audioRef}
            autoPlay
            playsInline
            controls={false}
            muted={false}
            style={{ display: 'none' }}
        />
    );
});

// --- PERFORMANCE FIX: MEMOIZED CAPTION BUBBLE ---
// By using React.memo, React completely skips re-rendering historical bubbles
// when new words are spoken. This brings rendering lag to 0% even with 500+ bubbles.
const CaptionBubble = React.memo(({ cap }) => {
    return (
        <div 
            className="bg-black/80 backdrop-blur-xl border border-white/10 p-3.5 rounded-2xl shadow-2xl animate-fade-in flex items-start gap-4 ring-1 ring-white/10"
        >
            <div className="flex-shrink-0 mt-0.5">
                {cap.avatar ? (
                    <img src={cap.avatar} className="w-8 h-8 rounded-full border border-sky-400/30 object-cover" alt="" />
                ) : (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-600 to-indigo-800 flex items-center justify-center text-white text-[10px] font-bold border border-white/10 uppercase">
                        {cap.name.charAt(0)}
                    </div>
                )}
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                    <span className="text-sky-300 text-[11px] font-bold uppercase tracking-widest truncate">
                        {cap.name}
                    </span>
                    {cap.interimText && (
                        <span className="flex gap-0.5">
                            <span className="w-0.5 h-0.5 bg-sky-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                            <span className="w-0.5 h-0.5 bg-sky-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                            <span className="w-0.5 h-0.5 bg-sky-400 rounded-full animate-bounce" />
                        </span>
                    )}
                </div>
                <div className="text-white text-[15px] font-medium leading-relaxed break-words text-shadow-sm">
                    <span className="opacity-100">{cap.finalText}</span>
                    {cap.interimText && <span className="text-white/70 font-normal italic">{cap.interimText}</span>}
                </div>
            </div>
        </div>
    );
});

export default function CallWindow() {
    const { id: meetingId } = useParams();
    const navigate = useNavigate();
    const socket = useSocket();
    const pythonSocket = usePythonSocket();
    const { user } = useAuth();
    const userProfilePhoto = user?.photo || user?.profileImage || null;

    if (!user) return null;


    // State
    const [localStream, setLocalStream] = useState(null);
    const [peers, setPeers] = useState({}); // { socketId: { stream, peerConnection } }
    const [isMuted, setIsMuted] = useState(false);
    const isMutedRef = useRef(false);
    useEffect(() => {
        isMutedRef.current = isMuted;
    }, [isMuted]);
    const [isVideoOff, setIsVideoOff] = useState(false);
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [meetingTitle, setMeetingTitle] = useState("");
    const [startTime, setStartTime] = useState(null);
    const [duration, setDuration] = useState("00:00:00");

    // NEW STATES for Host Control
    const [isCreator, setIsCreator] = useState(false);
    const [remoteRecording, setRemoteRecording] = useState(false);
    const [recordingMode, setRecordingMode] = useState(null); // 'auto' | 'manual'

    // Pre-Join State
    const [hasJoined, setHasJoined] = useState(false);
    const [showRecordingModal, setShowRecordingModal] = useState(false);
    const [autoRecordingPending, setAutoRecordingPending] = useState(false); // NEW: Flag to trigger auto-record
    const [showRecordingRetry, setShowRecordingRetry] = useState(false); // NEW: Fallback UI
    const [permissionError, setPermissionError] = useState(null);

    // Host & Participant State
    const [participants, setParticipants] = useState([]);
    useEffect(() => {
        participantsRef.current = participants;
    }, [participants]);

    const [isHost, setIsHost] = useState(false);
    const [isLocked, setIsLocked] = useState(false);
    const [waitingUsers, setWaitingUsers] = useState([]);
    const [isHandRaised, setIsHandRaised] = useState(false);
    const [showParticipants, setShowParticipants] = useState(false);
    const [joinStatus, setJoinStatus] = useState("joining"); // joining, waiting, denied, joined

    // Chat State
    const [showChat, setShowChat] = useState(false);
    const [chatMessages, setChatMessages] = useState([]);
    const [unreadMessages, setUnreadMessages] = useState(0);
    const [reactions, setReactions] = useState([]); // { id, emoji, x, y }
    const [livePreviews, setLivePreviews] = useState([]);
    const [isUploading, setIsUploading] = useState(false); // NEW: Waiting screen state
    const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
    const [isEmojiPickerAnimating, setIsEmojiPickerAnimating] = useState(false);
    const emojiPickerRef = useRef(null);

    const showChatRef = useRef(false);
    useEffect(() => {
        showChatRef.current = showChat;
    }, [showChat]);

    const closeEmojiPicker = useCallback(() => {
        setIsEmojiPickerAnimating(false);
        setTimeout(() => setIsEmojiPickerOpen(false), 200);
    }, []);

    const toggleEmojiPicker = useCallback((e) => {
        e.stopPropagation();
        if (isEmojiPickerOpen) {
            closeEmojiPicker();
        } else {
            setIsEmojiPickerOpen(true);
            setTimeout(() => setIsEmojiPickerAnimating(true), 10);
        }
    }, [isEmojiPickerOpen, closeEmojiPicker]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target) && !event.target.closest('[data-emoji-toggle="true"]')) {
                closeEmojiPicker();
            }
        };

        if (isEmojiPickerOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        } else {
            document.removeEventListener("mousedown", handleClickOutside);
        }
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [isEmojiPickerOpen, closeEmojiPicker]);

    // Refs
    const localVideoRef = useRef(null);
    const peersRef = useRef({}); // Keep track of peers without re-rendering
    const localStreamRef = useRef(null);
    const screenStreamRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const captionRecorderRef = useRef(null); // Dedicated for STT
    const recordedChunksRef = useRef([]);
    const durationRef = useRef("00:00:00");
    const audioContextRef = useRef(null); // Shared AudioContext for Visuals
    const [audioContext, setAudioContext] = useState(null);
    const chatPanelRef = useRef(null);
    const participantsPanelRef = useRef(null);
    const participantsRef = useRef([]); // Stable ref for segmental uploads

    // Recording Persistence Refs (Prevent GC)
    const recordingStreamRef = useRef(null);
    const recordingAudioContextRef = useRef(null);
    const recordingDestinationRef = useRef(null);
    const recordingSourcesRef = useRef({}); // TrackId -> AudioNode
    const recordingRotationTimerRef = useRef(null); // Timer for segmental rotation
    const isRecordingRef = useRef(false);
    const speakerTimelineRef = useRef([]); // { name, start, end }
    const recordingStartPerfRef = useRef(0); // Absolute performance.now() at start
    const speakerSessionsRef = useRef({}); // socketId -> startSeconds

    // NEW STATES for Live Captions
    const [isCaptionsOn, setIsCaptionsOn] = useState(true);
    const [liveCaptions, setLiveCaptions] = useState([]); // Array of { id, speakerId, name, avatar, finalText, interimText, timestamp }
    const [showJumpToBottom, setShowJumpToBottom] = useState(false);
    const recognitionRef = useRef(null);
    const captionsContainerRef = useRef(null);


    // Locks & Constants
    const isInitializingRef = useRef(false);
    const retryCountRef = useRef(0);
    const failedDeviceIdsRef = useRef(new Set()); // Track devices that failed


    // 1. Initialize Media (Camera/Mic)
    // Helper: Stop all tracks in a stream
    const stopMediaTracks = (stream) => {
        if (stream) {
            stream.getTracks().forEach(track => {
                track.stop();
            });
        }
    };

    // Helper: Safe Media Acquisition (Recursive with Retries & Device Switching)
    const getSafeMediaStream = async (constraints, attempt = 0) => {
        try {
            console.log(`Requesting media (Attempt ${attempt + 1})...`, constraints);
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            // On success, reset retry counters/trackers
            retryCountRef.current = 0;
            return stream;
        } catch (err) {
            console.error("Media access failed:", err);

            // Access Control Errors - Throw immediately
            if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError' ||
                err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
                throw err;
            }

            // Retry Logic for Busy/Readable Errors
            const isVideoError = constraints.video && (err.name === 'NotReadableError' || err.name === 'TrackStartError' || err.name === 'OverconstrainedError');

            if (isVideoError && attempt < 4) {
                // Mark current device as failed if specific
                if (constraints.video.deviceId && constraints.video.deviceId.exact) {
                    failedDeviceIdsRef.current.add(constraints.video.deviceId.exact);
                }

                // Try to switch devices
                try {
                    const devices = await navigator.mediaDevices.enumerateDevices();
                    const videoDevices = devices.filter(d => d.kind === 'videoinput');
                    const nextDevice = videoDevices.find(d => !failedDeviceIdsRef.current.has(d.deviceId));

                    if (nextDevice) {
                        console.warn(`Device failed. Switching to: ${nextDevice.label || nextDevice.deviceId}`);
                        await new Promise(r => setTimeout(r, 500)); // Delay
                        return getSafeMediaStream({
                            ...constraints,
                            video: { deviceId: { exact: nextDevice.deviceId } }
                        }, attempt + 1);
                    }
                } catch (e) {
                    console.error("Enumeration error:", e);
                }

                // Standard Retry (Same Device)
                console.warn(`Device busy. Retrying... (Attempt ${attempt + 1}/4)`);
                await new Promise(r => setTimeout(r, 1000));
                return getSafeMediaStream(constraints, attempt + 1);
            }

            // If retries exhausted or other error
            throw err;
        }
    };

    // 1. Initialize Media (Camera/Mic)
    const initMedia = async (constraints = { video: true, audio: true }) => {
        if (isInitializingRef.current) return;
        isInitializingRef.current = true;

        try {
            stopMediaTracks(localStreamRef.current);
            localStreamRef.current = null;
            setLocalStream(null);

            const stream = await getSafeMediaStream(constraints);

            setLocalStream(stream);
            localStreamRef.current = stream;
            setPermissionError(null);

            // Sync UI
            setIsVideoOff(!constraints.video);

        } catch (err) {
            // Check if we can fallback to Audio Only
            if (constraints.video && (err.name === 'NotReadableError' || err.name === 'TrackStartError' || err.name === 'OverconstrainedError')) {
                console.warn("Falling back to Audio Only.");
                alert("Could not access camera after multiple attempts. Joining with Audio only.");
                isInitializingRef.current = false; // Reset lock before recursive call
                return initMedia({ ...constraints, video: false });
            }

            let type = 'unknown';
            if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') type = 'denied';
            else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') type = 'not_found';
            else if (err.name === 'NotReadableError') type = 'readable';

            setPermissionError({ type, message: err.message, name: err.name });
        } finally {
            isInitializingRef.current = false;
        }
    };


    useEffect(() => {
        // Initialize Shared AudioContext for VAD (Visuals)
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        audioContextRef.current = ctx;
        setAudioContext(ctx);

        initMedia();

        // Listen for permission changes to auto-recover
        const checkPermissions = async () => {
            try {
                const camPerm = await navigator.permissions.query({ name: 'camera' });
                const micPerm = await navigator.permissions.query({ name: 'microphone' });

                const handleChange = () => {
                    initMedia();
                };

                camPerm.onchange = handleChange;
                micPerm.onchange = handleChange;
            } catch (e) {
                console.warn("Permissions API not supported:", e);
            }
        };
        checkPermissions();

        // Fetch Meeting Details (Title & Time)
        const fetchMeetingDetails = async () => {
            try {
                if (!user?.token) return;
                const res = await axios.get(`/api/meetings/${meetingId}`, {
                    headers: { Authorization: `Bearer ${user.token}` }
                });
                if (res.data.meeting) {
                    if (res.data.meeting.title) setMeetingTitle(res.data.meeting.title);

                    // HOST CHECK: Compare Name (matches backend logic)
                    const creatorName = res.data.meeting.created_by;
                    const myName = user.name || user.employee_name;
                    if (creatorName && myName && creatorName === myName) {
                        setIsCreator(true);
                    }
                }
            } catch (err) {
                console.error("Failed to fetch meeting details:", err);
            }
        };
        if (meetingId) fetchMeetingDetails();

        return () => {
            // Cleanup handled globally
        };
    }, [meetingId, user?.token]);

    // Timer Logic
    useEffect(() => {
        if (!startTime) return;

        const updateTimer = () => {
            const start = new Date(startTime).getTime();
            const now = Date.now();
            const diff = now - start;

            if (diff > 0) {
                const hours = Math.floor(diff / (1000 * 60 * 60));
                const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const seconds = Math.floor((diff % (1000 * 60)) / 1000);

                const fmt = (n) => n.toString().padStart(2, '0');
                const durationStr = `${fmt(hours)}:${fmt(minutes)}:${fmt(seconds)}`;
                setDuration(durationStr);
                durationRef.current = durationStr; // Update ref for stale closures
            } else {
                setDuration("00:00:00");
                durationRef.current = "00:00:00";
            }
        };

        const interval = setInterval(updateTimer, 1000);
        updateTimer(); // Initial call to avoid 1s delay

        return () => clearInterval(interval);
    }, [startTime]);

    // 3. Controls
    const toggleMute = () => {
        if (localStreamRef.current) {
            const enabled = !localStreamRef.current.getAudioTracks()[0].enabled;
            localStreamRef.current.getAudioTracks().forEach(track => track.enabled = !track.enabled);
            setIsMuted(!enabled);
            if (hasJoined) {
                socket.emit("update-state", { roomId: meetingId, type: "isMuted", value: !enabled });
            }
        }
    };

    const toggleVideo = async () => {
        // Prevent toggling while initializing or if locked
        if (isInitializingRef.current) {
            console.warn("Cannot toggle video while media is initializing.");
            return;
        }

        try {
            if (isVideoOff) {
                // Turn Video ON
                isInitializingRef.current = true; // Lock

                // Use safe logic to get video stream
                const videoStream = await getSafeMediaStream({ video: true });
                const newVideoTrack = videoStream.getVideoTracks()[0];

                if (localStreamRef.current) {
                    // Stop old video track if it exists
                    const oldVideoTrack = localStreamRef.current.getVideoTracks()[0];
                    if (oldVideoTrack) {
                        oldVideoTrack.stop();
                        localStreamRef.current.removeTrack(oldVideoTrack);
                    }
                    localStreamRef.current.addTrack(newVideoTrack);
                    setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
                }

                // Update peers
                const negotiatePromises = Object.entries(peersRef.current).map(async ([userId, { peerConnection }]) => {
                    const senders = peerConnection.getSenders();
                    const screenTrackId = screenStreamRef.current?.getVideoTracks()[0]?.id;

                    // Find camera sender (One that is video and NOT screen share)
                    const cameraSender = senders.find(s => s.track && s.track.kind === 'video' && s.track.id !== screenTrackId);

                    if (cameraSender) {
                        await cameraSender.replaceTrack(newVideoTrack);
                    } else {
                        // No camera sender found (or it was removed/stopped?), add new track
                        peerConnection.addTrack(newVideoTrack, localStreamRef.current);

                        // Negotiate
                        const offer = await peerConnection.createOffer();
                        await peerConnection.setLocalDescription(offer);
                        socket.emit("offer", { offer, to: userId });
                    }
                });

                await Promise.all(negotiatePromises);

                setIsVideoOff(false);
                if (hasJoined) {
                    socket.emit("update-state", { roomId: meetingId, type: "isVideoOff", value: false });
                }

            } else {
                // Turn Video OFF
                if (localStreamRef.current) {
                    const videoTrack = localStreamRef.current.getVideoTracks()[0];
                    if (videoTrack) {
                        videoTrack.stop();
                    }
                }
                setIsVideoOff(true);
                if (hasJoined) {
                    socket.emit("update-state", { roomId: meetingId, type: "isVideoOff", value: true });
                }
            }
        } catch (err) {
            console.error("Failed to toggle video:", err);
            setIsVideoOff(true);
        } finally {
            isInitializingRef.current = false; // Unlock
        }
    };

    // Pre-Join Handlers
    const handleJoinMeeting = () => {
        if (!localStreamRef.current) {
            alert("Media not ready. Please wait for camera/mic to initialize.");
            initMedia(); // Try again
            return;
        }

        // HOST LOGIC: Auto Start Recording (No Modal)
        if (isCreator) {
            // Automatically confirm 'auto' mode
            // Small delay to ensure state updates cleanly
            setTimeout(() => {
                handleRecordingModeConfirm('auto');
            }, 100);
            return;
        }

        // PARTICIPANT LOGIC: Join Directly (Consent shown if recording active via socket)
        setHasJoined(true);
    };

    const handleRecordingModeConfirm = (mode) => {
        // Close modal first
        setShowRecordingModal(false);

        if (mode === 'auto') {
            setRecordingMode('auto');
            setAutoRecordingPending(true);
            setHasJoined(true);
            // Emission handled in startRecording
        } else if (mode === 'manual') {
            setRecordingMode('manual');
            setHasJoined(true);
        } else {
            // Consent mode or just join
            setHasJoined(true);
        }
    };

    // Attach stream to video element when joining or when stream changes
    // Attach stream to video element when joining or when stream changes
    useEffect(() => {
        if (hasJoined && localVideoRef.current && localStreamRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
        }

        // Trigger Auto Recording if pending
        if (hasJoined && autoRecordingPending && !isRecording) {
            // Small delay to ensure UI is ready
            const timer = setTimeout(() => {
                console.log("Triggering Auto Recording...");
                startRecording().catch(err => {
                    console.error("Auto recording failed silently:", err);
                    // Do not block user, just log
                });
                setAutoRecordingPending(false); // Reset flag
            }, 1000);
            return () => clearTimeout(timer);
        }
    }, [hasJoined, localStream, autoRecordingPending, isRecording]);

    // AUTO-STOP RECORDING REMOVED:
    // Host should manually control improved recording flow.
    // If Host is alone, we still want to record (e.g. waiting room phase).
    // Cleanup happens on 'leaveCall'.

    // Live Captions Logic
    const toggleCaptions = () => {
        setIsCaptionsOn(!isCaptionsOn);
    };

    useEffect(() => {
        if (!isCaptionsOn || !hasJoined) {
            if (captionRecorderRef.current) {
                captionRecorderRef.current.stop();
                captionRecorderRef.current = null;
            }
            if (recognitionRef.current) {
                recognitionRef.current.stop();
                recognitionRef.current = null;
            }
            // Clear captions if turned off manually
            if (!isCaptionsOn) setLiveCaptions([]);
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            console.error("Speech Recognition not supported in this browser.");
            alert("Speech recognition is not supported in this browser.");
            setIsCaptionsOn(false);
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        // Dedicated Python Audio Streamer for UNLIMITED CAPTIONS
        let sttRecorder = null;
        if (pythonSocket && localStream) {
            try {
                // Ensure we only use the local audio track (not system mix) for better clarity and less overhead
                const tracks = localStream.getAudioTracks();
                if (tracks.length > 0) {
                    sttRecorder = new MediaRecorder(new MediaStream([tracks[0]]), { mimeType: 'audio/webm' });
                    sttRecorder.ondataavailable = (event) => {
                        if (event.data && event.data.size > 0 && isCaptionsOn && !isMutedRef.current) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                                pythonSocket.emit("audio_chunk", { 
                                    chunk: reader.result,
                                    participantName: user?.name || user?.employee_name || 'You',
                                    timestamp: Date.now()
                                });
                            };
                            reader.readAsDataURL(event.data);
                        }
                    };
                    sttRecorder.onerror = (e) => {
                        console.error("[STT Recorder] Error, restarting...", e);
                        // Trigger re-run of effect for auto-restart
                    };
                    sttRecorder.start(1000); // 1-second chunks
                    captionRecorderRef.current = sttRecorder;
                    console.log("[STT] Python audio streamer started.");
                }
            } catch (err) {
                console.error("[STT] Failed to start Python audio streamer:", err);
            }
        }

        recognition.onresult = (event) => {
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                const transcript = event.results[i][0].transcript;
                const isFinal = event.results[i].isFinal;

                if (transcript.trim() && !isMutedRef.current) {
                    const name = user.name || user.employee_name || "You";
                    // Emit to others (include isFinal for conditional DB storage)
                    socket.emit("live-caption", { 
                        roomId: meetingId, 
                        text: transcript, 
                        participantName: name,
                        isFinal
                    });

                    // Feed Google Meet Caption Manager on Python side (real-time dedup + cleaning)
                    if (pythonSocket) {
                        pythonSocket.emit(isFinal ? "gm_final" : "gm_partial", {
                            speaker: name,
                            text: transcript
                        });
                    }

                    // Show locally immediately for responsiveness
                    showCaption(name, transcript, socket.id, isFinal);
                }
            }
        };

        recognition.onend = () => {
            // Seamless restart — immediately start a fresh instance so there is zero gap.
            // Using a NEW instance each time avoids Chrome's internal session-length limits.
            if (isCaptionsOn && recognitionRef.current) {
                try {
                    const nextRecognition = new SpeechRecognition();
                    nextRecognition.continuous     = true;
                    nextRecognition.interimResults = true;
                    nextRecognition.lang           = 'en-US';
                    nextRecognition.onresult = recognition.onresult;
                    nextRecognition.onend    = recognition.onend;   // chain same handlers
                    nextRecognition.onerror  = recognition.onerror;
                    nextRecognition.start();
                    recognitionRef.current = nextRecognition;
                } catch (e) {
                    // Brief back-off if browser throttles rapid restarts
                    setTimeout(() => {
                        if (isCaptionsOn && recognitionRef.current) {
                            try { recognitionRef.current.start(); } catch {}
                        }
                    }, 300);
                }
            }
        };

        recognition.onerror = (event) => {
            if (event.error === 'no-speech') return;       // Normal — keep running
            if (event.error === 'aborted')   return;       // Happens on manual stop — ignore
            if (event.error === 'network') {
                // Silent retry after short delay
                setTimeout(() => { try { recognition.start(); } catch {} }, 500);
                return;
            }
            if (event.error === 'not-allowed') {
                setIsCaptionsOn(false);
                alert('Microphone permission denied for speech recognition.');
            }
            console.warn('SpeechRecognition error (non-fatal):', event.error);
        };

        recognition.start();
        recognitionRef.current = recognition;

        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.stop();
                recognitionRef.current = null;
            }
        };
    }, [isCaptionsOn, hasJoined, meetingId, socket, user]);

    const showCaption = useCallback((name, text, participantId, isFinal) => {
        const p = participantsRef.current.find(pt => pt.socketId === participantId || pt.name === name);
        const avatar = p?.photo || p?.avatar || p?.profileImage || null;
        const speakerId = participantId || name;

        setLiveCaptions(prev => {
            const lastBlock = prev[prev.length - 1];

            // GOOGLE MEET STYLE:
            // Same speaker + block still open (not yet finalized) → always append in-place
            // Block "closes" when isFinal=true arrives (utterance complete / Whisper finalized)
            // Next speech from same speaker after close → fresh block (natural sentence break)
            const isSameSpeaker = lastBlock && lastBlock.speakerId === speakerId;
            const isBlockOpen   = lastBlock && !lastBlock.blockClosed;

            if (isSameSpeaker && isBlockOpen) {
                const updated = [...prev];
                const updatedBlock = { ...lastBlock };

                if (isFinal) {
                    // Finalize: commit text, seal block so next utterance starts fresh
                    updatedBlock.finalText   = (updatedBlock.finalText || '') + text + ' ';
                    updatedBlock.interimText = '';
                    updatedBlock.blockClosed = true; // ← Google Meet: next speech = new block
                } else {
                    // Partial: update interim display only, keep block open
                    updatedBlock.interimText = text;
                }

                updatedBlock.timestamp = Date.now();
                updated[updated.length - 1] = updatedBlock;
                return updated;
            } else {
                // Speaker changed OR previous utterance was finalized → new block
                const newBlock = {
                    id:          Math.random().toString(36).substr(2, 9),
                    speakerId,
                    name,
                    avatar,
                    finalText:   isFinal ? text + ' ' : '',
                    interimText: isFinal ? '' : text,
                    blockClosed: isFinal,
                    timestamp:   Date.now(),
                };
                // Cap to last 15 bubbles — keeps React re-render cost constant (Google Meet style)
                return [...prev, newBlock].slice(-25);
            }
        });
    }, []);

    // Auto-scroll captions to bottom
    useEffect(() => {
        if (captionsContainerRef.current) {
            const container = captionsContainerRef.current;
            // Only auto-scroll if user is already near the bottom (within 100px)
            // or if it's the very first caption
            const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
            
            if (isNearBottom || liveCaptions.length <= 1) {
                container.scrollTop = container.scrollHeight;
                setShowJumpToBottom(false);
            }
        }
    }, [liveCaptions]);

    const handleCaptionsScroll = (e) => {
        const container = e.target;
        const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
        setShowJumpToBottom(!isNearBottom && container.scrollHeight > container.clientHeight);
    };

    const jumpToBottom = () => {
        if (captionsContainerRef.current) {
            captionsContainerRef.current.scrollTop = captionsContainerRef.current.scrollHeight;
            setShowJumpToBottom(false);
        }
    };

    // Socket listener for captions (existing)
    useEffect(() => {
        if (!socket) return;
        socket.on("receive-caption", ({ text, participantName, participantId, isFinal }) => {
            showCaption(participantName, text, participantId, isFinal);
        });
        return () => socket.off("receive-caption");
    }, [socket, showCaption]);

    // Google Meet-style caption listener — blockId-based in-place update (NEW)
    useEffect(() => {
        if (!pythonSocket) return;
        pythonSocket.on("gm_caption", ({ blockId, speaker, text, isFinal }) => {
            const p = participantsRef.current.find(pt => pt.name === speaker);
            const avatar = p?.photo || p?.avatar || p?.profileImage || null;

            setLiveCaptions(prev => {
                // Find existing open block by blockId — update it in-place (no new bubble)
                const idx = prev.findIndex(b => b.id === blockId && !b.blockClosed);
                if (idx !== -1) {
                    const updated = [...prev];
                    updated[idx] = {
                        ...updated[idx],
                        finalText:   isFinal ? text + ' ' : updated[idx].finalText,
                        interimText: isFinal ? '' : text,
                        blockClosed: isFinal,
                        timestamp:   Date.now(),
                    };
                    return updated;
                }
                // No matching block → create new one (speaker change or first caption)
                return [...prev, {
                    id:          blockId,
                    speakerId:   speaker,
                    name:        speaker,
                    avatar,
                    finalText:   isFinal ? text + ' ' : '',
                    interimText: isFinal ? '' : text,
                    blockClosed: isFinal,
                    timestamp:   Date.now(),
                }];
            });
        });
        return () => pythonSocket.off("gm_caption");
    }, [pythonSocket]);

    // 2. Join Room & Socket Listeners - Runs when hasJoined is true
    useEffect(() => {
        if (!socket || !hasJoined || !localStreamRef.current) return;

        console.log("Joining room:", meetingId);
        const userName = user?.name || user?.email?.split("@")[0] || "Guest";

        // Pass Initial State (so avatars render correctly if joining with Video Off)
        const initialState = {
            isMuted,
            isVideoOff
        };
        socket.emit("join-room", meetingId, socket.id, userName, initialState);

        // Listen for room join status
        socket.on("room-joined", ({ isHost, isLocked, participants, chatHistory, startTime, isRecording }) => {
            setIsHost(isHost);
            setIsLocked(isLocked);
            setParticipants(participants);
            setChatMessages(chatHistory || []);
            // Fix: Set Timer Start Time from Socket
            if (startTime) setStartTime(startTime);
            setJoinStatus("joined");

            // Sync Profile Photo immediately after join
            if (userProfilePhoto) {
                socket.emit("update-state", { roomId: meetingId, type: "profilePhoto", value: userProfilePhoto });
                socket.emit("update-state", { roomId: meetingId, type: "profileImage", value: userProfilePhoto });
            }


            // Check Recording Status
            if (isRecording) {
                setRemoteRecording(true);
                // If I am NOT the creator, I must consent
                if (!isCreator && !isHost) {
                    setShowRecordingModal(true);
                }
            }
        });

        // Listen for Python results (transcript_line and receive-caption)
        if (pythonSocket) {
            pythonSocket.on("receive-caption", ({ text, participantName, participantId, isFinal }) => {
                showCaption(participantName, text, participantId, isFinal);
            });
            
            pythonSocket.on("transcript_line", ({ message, speaker, translated, isFinal }) => {
                // Secondary listener for compatibility
                showCaption(speaker, translated, `python-${speaker}`, isFinal !== undefined ? isFinal : true);
            });
        }

        socket.on("recording-started", () => {
            setRemoteRecording(true);
            // Verify if I need to consent (Not Host)
            if (!isCreator && !isHost) {
                setShowRecordingModal(true);
            }
        });

        socket.on("recording-stopped", () => {
            setRemoteRecording(false);
            // Optional: Show notification "Recording Stopped"
        });

        socket.on("room-locked", ({ message }) => {
            setJoinStatus("waiting");
            alert(message);
        });

        socket.on("join-approved", () => {
            setJoinStatus("joining");
            // Re-emit join with state
            socket.emit("join-room", meetingId, socket.id, userName, { isMuted, isVideoOff });
        });

        socket.on("join-denied", () => {
            setJoinStatus("denied");
            alert("Host denied your request to join.");
            navigate("/employee/dashboard");
        });

        // Listen for new users (WebRTC)
        socket.on("user-connected", (userId, userName) => {
            console.log("User connected:", userId);
            connectToNewUser(userId, localStreamRef.current);

            // Re-announce screen share state for the new user (authoritative reset)
            if (screenStreamRef.current) {
                socket.emit("update-state", { roomId: meetingId, type: "isScreenSharing", value: true });
                socket.emit("update-state", { roomId: meetingId, type: "screenShareStreamId", value: screenStreamRef.current.id });
            }
        });

        // Listen for disconnections
        socket.on("user-disconnected", (userId) => {
            console.log("User disconnected:", userId);
            if (peersRef.current[userId]) {
                peersRef.current[userId].peerConnection.close();
                delete peersRef.current[userId];
                setPeers(prev => {
                    const newPeers = { ...prev };
                    delete newPeers[userId];
                    return newPeers;
                });
                // Fix: Remove from participants list immediately
                setParticipants(prev => prev.filter(p => p.socketId !== userId));

                // Remove from mixer if recording
                removeTrackFromMixer(userId);
                removeTrackFromMixer(`${userId}-screen`);
            }
        });

        // Host Controls & State Updates
        socket.on("participants-update", (updatedParticipants) => {
            setParticipants(updatedParticipants);
        });

        socket.on("waiting-room-update", (users) => {
            setWaitingUsers(users);
            if (users.length > 0 && !showParticipants) setShowParticipants(true); // Auto-open for host
        });

        socket.on("room-lock-status", (status) => {
            setIsLocked(status);
        });

        socket.on("kicked", () => {
            alert("You have been removed from the meeting.");
            window.close();
            navigate("/employee/dashboard");
        });

        socket.on("host-control", ({ action, value }) => {
            if (action === "mute") {
                if (localStreamRef.current) {
                    localStreamRef.current.getAudioTracks().forEach(t => t.enabled = false);
                    setIsMuted(true);
                    // Also notify server back that we complied (though server optimistically updated)
                    socket.emit("update-state", { roomId: meetingId, type: "isMuted", value: true });
                }
            } else if (action === "unmute") {
                // Force Unmute (as requested: "Host must have full control")
                if (localStreamRef.current) {
                    localStreamRef.current.getAudioTracks().forEach(t => t.enabled = true);
                    setIsMuted(false);
                    socket.emit("update-state", { roomId: meetingId, type: "isMuted", value: false });
                }
            }
        });

        socket.on("you-are-host", () => {
            setIsHost(true);
            // Check if we need to pick up recording
            if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
                if (window.confirm("You are now the Host. The previous host left. Do you want to Resume Recording?")) {
                    startRecording();
                } else {
                    // Show sticky UI if they cancel but might want to later
                    setShowRecordingRetry(true);
                }
            } else {
                alert("You are now the host.");
            }
        });

        socket.on("error", (err) => {
            console.error("Socket Error:", err);
            alert(err.message || "A signaling error occurred.");
            if (err.message?.includes("Access denied")) {
                navigate(user?.role === 'admin' ? '/admin/video' : '/employee/video');
            }
        });

        // Chat & Reactions
        socket.on("meeting-chat-message", (message) => {
            setChatMessages(prev => [...prev, message]);
            if (!showChatRef.current) {
                setUnreadMessages(prev => prev + 1);

                // Show Live Preview Smoothly
                const previewId = Date.now() + Math.random();

                // 3. Exit Animation after 4 seconds (Slide Out & Fade Out)
                const hideTimer = setTimeout(() => {
                    setLivePreviews(prev => prev.map(m => m._previewId === previewId ? { ...m, isVisible: false } : m));

                    // 4. Remove from DOM after exact transition duration ends
                    setTimeout(() => {
                        setLivePreviews(prev => prev.filter(m => m._previewId !== previewId));
                    }, 300);
                }, 4000);

                // 1. Initial State (Hidden)
                setLivePreviews(prev => [...prev, { ...message, _previewId: previewId, isVisible: false, hideTimer }]);

                // 2. Visible State (Slide In & Fade In)
                setTimeout(() => {
                    setLivePreviews(prev => prev.map(m => m._previewId === previewId ? { ...m, isVisible: true } : m));
                }, 50);
            }
        });

        socket.on("meeting-reaction", ({ reaction, senderId, senderName }) => {
            const id = Date.now() + Math.random();
            // Random position for floating effect
            const x = Math.random() * 80 + 10; // 10% to 90% width
            setReactions(prev => [...prev, { id, emoji: reaction, x, senderId, senderName }]);

            // Remove after animation
            setTimeout(() => {
                setReactions(prev => prev.filter(r => r.id !== id));
            }, 2000);
        });


        // Listen for signals
        socket.on("offer", async ({ offer, from }) => {
            console.log("Received offer from:", from);
            let peerConnection = peersRef.current[from]?.peerConnection;
            if (!peerConnection) {
                peerConnection = createPeerConnection(from, localStreamRef.current);
            }
            await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
            const answer = await peerConnection.createAnswer();
            await peerConnection.setLocalDescription(answer);
            socket.emit("answer", { answer, to: from });

            // Flush any queued ICE candidates that arrived before remote description was set
            const queued = iceCandidateQueues.current[from] || [];
            console.log(`[ICE] Flushing ${queued.length} queued candidates for ${from}`);
            for (const candidate of queued) {
                try { await peerConnection.addIceCandidate(new RTCIceCandidate(candidate)); } catch (e) { console.warn('[ICE] queued candidate error:', e); }
            }
            iceCandidateQueues.current[from] = [];
        });

        socket.on("answer", async ({ answer, from }) => {
            console.log("Received answer from:", from);
            const peerConnection = peersRef.current[from]?.peerConnection;
            if (peerConnection) {
                await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));

                // Flush any ICE candidates queued while waiting for answer
                const queued = iceCandidateQueues.current[from] || [];
                console.log(`[ICE] Flushing ${queued.length} queued candidates for ${from} (after answer)`);
                for (const candidate of queued) {
                    try { await peerConnection.addIceCandidate(new RTCIceCandidate(candidate)); } catch (e) { console.warn('[ICE] queued candidate error:', e); }
                }
                iceCandidateQueues.current[from] = [];
            }
        });

        socket.on("ice-candidate", async ({ candidate, from }) => {
            const peerConnection = peersRef.current[from]?.peerConnection;
            if (!peerConnection || !candidate) return;

            // If remote description not yet set, queue the candidate
            if (!peerConnection.remoteDescription || !peerConnection.remoteDescription.type) {
                console.log(`[ICE] Queuing candidate from ${from} (no remote desc yet)`);
                if (!iceCandidateQueues.current[from]) iceCandidateQueues.current[from] = [];
                iceCandidateQueues.current[from].push(candidate);
            } else {
                try { await peerConnection.addIceCandidate(new RTCIceCandidate(candidate)); } catch (e) { console.warn('[ICE] addIceCandidate error:', e); }
            }
        });

        return () => {
            // Cleanup Socket Listeners
            socket.off("user-connected");
            socket.off("user-disconnected");
            socket.off("offer");
            socket.off("answer");
            socket.off("ice-candidate");
            socket.off("room-joined");
            socket.off("participants-update");
            socket.off("waiting-room-update");
            socket.off("host-control");
            socket.off("kicked");
            socket.off("meeting-chat-message");
            socket.off("meeting-reaction");
            socket.off("room-locked");
            socket.off("join-approved");
            socket.off("join-denied");
            socket.off("room-lock-status");
            socket.off("you-are-host");
        };
    }, [socket, meetingId, hasJoined, user, userProfilePhoto]); // Run when hasJoined becomes true

    // Sync Profile Photo if changed while in meeting
    useEffect(() => {
        if (hasJoined && userProfilePhoto) {
            socket.emit("update-state", { roomId: meetingId, type: "profilePhoto", value: userProfilePhoto });
        }
    }, [userProfilePhoto, hasJoined, meetingId]);

    // Click Outside Listener for Chat
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (chatPanelRef.current && chatPanelRef.current.contains(event.target)) {
                return;
            }
            if (event.target.closest && event.target.closest('[data-chat-toggle]')) {
                return;
            }
            setShowChat(false);
        };

        if (showChat) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showChat]);

    // Click Outside Listener for Participants
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (participantsPanelRef.current && participantsPanelRef.current.contains(event.target)) {
                return;
            }
            if (event.target.closest && event.target.closest('[data-participants-toggle]')) {
                return;
            }
            setShowParticipants(false);
        };

        if (showParticipants) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showParticipants]);


    // Cleanup on Unmount (Global)
    useEffect(() => {
        return () => {
            if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach(track => track.stop());
            }
            if (screenStreamRef.current) {
                screenStreamRef.current.getTracks().forEach(track => track.stop());
            }
            Object.values(peersRef.current).forEach(p => p.peerConnection.close());

            // Cleanup recording mixer if active
            if (recordingAudioContextRef.current) {
                try { recordingAudioContextRef.current.close(); } catch (e) { console.error("Error closing recording AudioContext:", e); }
            }
            recordingSourcesRef.current = {}; // Clear all sources
        };
    }, []);

    // ─────────────────────────────────────────────────────────────────────────
    // 2. WebRTC Helpers  ← MUST be defined BEFORE any early returns so they
    //    are always available to the socket-event closures captured in useEffect.
    // ─────────────────────────────────────────────────────────────────────────

    // --- DYNAMIC AUDIO MIXING SYSTEM ---
    const addTrackToMixer = useCallback((stream, sourceId) => {
        if (!isRecordingRef.current || !recordingAudioContextRef.current || !recordingDestinationRef.current) return;
        if (!stream || stream.getAudioTracks().length === 0) return;

        try {
            // Clean up existing if any
            if (recordingSourcesRef.current[sourceId]) {
                try { recordingSourcesRef.current[sourceId].disconnect(); } catch (e) { }
            }

            const source = recordingAudioContextRef.current.createMediaStreamSource(stream);
            source.connect(recordingDestinationRef.current);
            recordingSourcesRef.current[sourceId] = source;
            console.log(`[Mixer] Successfully added audio source: ${sourceId}`);
        } catch (e) {
            console.error(`[Mixer] Failed to add source ${sourceId}:`, e);
        }
    }, []);

    const removeTrackFromMixer = useCallback((sourceId) => {
        if (recordingSourcesRef.current[sourceId]) {
            try {
                recordingSourcesRef.current[sourceId].disconnect();
                delete recordingSourcesRef.current[sourceId];
                console.log(`[Mixer] Removed audio source: ${sourceId}`);
            } catch (e) { }
        }
    }, []);

    // Sync Local Stream with Mixer if recording state changes or device changes
    useEffect(() => {
        if (localStream && isRecordingRef.current) {
            addTrackToMixer(localStream, 'local');
        }
    }, [localStream, addTrackToMixer]);

    // Per-peer ICE candidate queue: holds candidates that arrive before the
    // remote description is set (race condition → blank screen for 2nd joiner)
    const iceCandidateQueues = useRef({});

    const createPeerConnection = (userId, stream) => {
        const peerConnection = new RTCPeerConnection(STUN_SERVERS);

        // Initialise per-peer ICE queue so late-arriving candidates don't get dropped
        iceCandidateQueues.current[userId] = [];

        // Add local tracks (guard against null stream)
        if (stream) {
            stream.getTracks().forEach(track => peerConnection.addTrack(track, stream));
        }

        // Handle ICE candidates outgoing
        peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit("ice-candidate", { candidate: event.candidate, to: userId });
            }
        };

        // Handle incoming remote track — build a stable MediaStream so video always plays
        peerConnection.ontrack = (event) => {
            console.log(`[WebRTC] ontrack from ${userId} – kind: ${event.track.kind}`);

            // Use the stream WebRTC hands us (always contains the track)
            const incomingStream = (event.streams && event.streams[0])
                ? event.streams[0]
                : new MediaStream([event.track]);

            // Force a re-render when the track unmutes (becomes live)
            event.track.onunmute = () => {
                setPeers(prev => {
                    if (!prev[userId]) return prev;
                    return { ...prev, [userId]: { ...prev[userId] } };
                });
            };

            setPeers(prev => {
                const existingPeer = prev[userId] || {};

                // Different stream id → secondary / screen-share stream
                if (existingPeer.stream && existingPeer.stream.id !== incomingStream.id) {
                    console.log(`[WebRTC] Secondary/screen stream for ${userId}`);
                    if (peersRef.current[userId]) peersRef.current[userId].screenStream = incomingStream;

                    // DYNAMIC MIXING: Add new screen stream to active recording
                    addTrackToMixer(incomingStream, `${userId}-screen`);

                    return { ...prev, [userId]: { ...existingPeer, screenStream: incomingStream, peerConnection } };
                }

                // Primary (camera) stream
                if (peersRef.current[userId]) peersRef.current[userId].stream = incomingStream;

                // DYNAMIC MIXING: Add new camera/mic stream to active recording
                addTrackToMixer(incomingStream, userId);

                return {
                    ...prev,
                    [userId]: { ...existingPeer, stream: incomingStream, peerConnection }
                };
            });
        };

        peerConnection.onconnectionstatechange = () => {
            console.log(`[WebRTC] connectionState for ${userId}:`, peerConnection.connectionState);
        };

        peersRef.current[userId] = { peerConnection };
        return peerConnection;
    };

    const connectToNewUser = async (userId, stream) => {
        console.log("Calling user:", userId);
        const peerConnection = createPeerConnection(userId, stream);

        // Also share screen if currently active
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach(track => {
                peerConnection.addTrack(track, screenStreamRef.current);
            });
        }

        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);
        socket.emit("offer", { offer, to: userId });
    };

    // ─────────────────────────────────────────────────────────────────────────
    // Early returns — placed AFTER all hooks & helpers so React sees the same
    // hook count on every render (fixes "Rendered more hooks than previous render")
    // ─────────────────────────────────────────────────────────────────────────

    if (!hasJoined) {
        return (
            <>
                {showRecordingModal && (
                    <MeetingConsentModal
                        variant={isCreator ? 'select' : 'consent'}
                        onConfirm={handleRecordingModeConfirm}
                        onCancel={() => {
                            setShowRecordingModal(false);
                            if (!isCreator) navigate('/employee/dashboard');
                        }}
                    />
                )}
                <PreJoinScreen
                    localStream={localStream}
                    isMuted={isMuted}
                    isVideoOff={isVideoOff}
                    onToggleMute={toggleMute}
                    onToggleVideo={toggleVideo}
                    onJoin={handleJoinMeeting}
                    onRetry={initMedia}
                    userName={user?.name || user?.email?.split("@")[0]}
                    userProfilePhoto={userProfilePhoto}
                    permissionError={permissionError}
                    meetingTitle={meetingTitle}
                />
            </>
        );
    }

    // Fallback Retry UI (If Auto-Start blocked)
    if (showRecordingRetry && !isRecording) {
        return (
            <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center">
                <div className="bg-gray-800 p-8 rounded-2xl max-w-md text-center border border-red-500/50 shadow-2xl">
                    <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                        <Disc className="w-8 h-8 text-red-500" />
                    </div>
                    <h2 className="text-xl font-bold text-white mb-2">Recording Required</h2>
                    <p className="text-gray-400 mb-6">
                        The browser requires manual confirmation to start recording this meeting. You must enable it to proceed.
                    </p>
                    <button
                        onClick={() => {
                            setShowRecordingRetry(false);
                            startRecording();
                        }}
                        className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg transition-all"
                    >
                        Start Recording & Continue
                    </button>
                </div>
            </div>
        );
    }



    const toggleHandRaise = () => {
        const newState = !isHandRaised;
        setIsHandRaised(newState);
        if (hasJoined) {
            socket.emit("update-state", { roomId: meetingId, type: "isHandRaised", value: newState });
        }
    };

    const toggleScreenShare = async () => {
        if (isScreenSharing) {
            stopScreenSharing();
        } else {
            try {
                const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
                screenStreamRef.current = screenStream;
                const screenTrack = screenStream.getVideoTracks()[0];

                screenTrack.onended = () => stopScreenSharing();

                // RENEGOTIATION: Add Screen Track as SECONDARY stream to all peers
                const negotiatePromises = Object.entries(peersRef.current).map(async ([userId, { peerConnection }]) => {
                    // Add track with separate stream (screenStream)
                    peerConnection.addTrack(screenTrack, screenStream);

                    // Create and send new offer
                    const offer = await peerConnection.createOffer();
                    await peerConnection.setLocalDescription(offer);
                    socket.emit("offer", { offer, to: userId });
                });

                await Promise.all(negotiatePromises);

                setIsScreenSharing(true);
                // Camera status remains independent
                if (hasJoined) {
                    socket.emit("update-state", { roomId: meetingId, type: "isScreenSharing", value: true });
                    socket.emit("update-state", { roomId: meetingId, type: "screenShareStreamId", value: screenStream.id });
                }

                // Add screen share audio to mixer if recording
                addTrackToMixer(screenStream, 'screen');

            } catch (err) {
                console.error("Failed to share screen:", err);
            }
        }
    };

    const stopScreenSharing = async () => {
        let screenTrackId = null;
        if (screenStreamRef.current) {
            screenTrackId = screenStreamRef.current.getVideoTracks()[0]?.id;
            screenStreamRef.current.getTracks().forEach(track => track.stop());
            screenStreamRef.current = null;
        }

        // Remove Screen Tracks from Peers
        const negotiatePromises = Object.entries(peersRef.current).map(async ([userId, { peerConnection }]) => {
            const senders = peerConnection.getSenders();
            // Find sender with matching ID or ended track (if ID lost)
            const senderToRemove = senders.find(s =>
                (s.track && screenTrackId && s.track.id === screenTrackId) ||
                (s.track && s.track.readyState === 'ended')
            );

            if (senderToRemove) {
                peerConnection.removeTrack(senderToRemove);
            }

            // Re-negotiate
            const offer = await peerConnection.createOffer();
            await peerConnection.setLocalDescription(offer);
            socket.emit("offer", { offer, to: userId });
        });

        await Promise.all(negotiatePromises);

        setIsScreenSharing(false);
        if (hasJoined) {
            socket.emit("update-state", { roomId: meetingId, type: "isScreenSharing", value: false });
            socket.emit("update-state", { roomId: meetingId, type: "screenShareStreamId", value: null });
        }

        // Remove screen share audio from mixer
        removeTrackFromMixer('screen');
    };



    const startRecording = async () => {
        try {
            const displayStream = await navigator.mediaDevices.getDisplayMedia({
                video: { mediaSource: "screen" },
                audio: true
            });

            // If user did not share audio, warn them but continue
            // --- MIXING LOGIC: Use dynamic mixer system ---
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            recordingAudioContextRef.current = audioCtx;

            if (audioCtx.state === 'suspended') {
                await audioCtx.resume();
            }
            const dest = audioCtx.createMediaStreamDestination();
            recordingDestinationRef.current = dest;

            isRecordingRef.current = true; // Set before adding tracks

            // --- MIXING INITIAL TRACKS ---
            // 1. Local Mic
            if (localStream) addTrackToMixer(localStream, 'local');

            // 2. Screen Share Audio
            if (displayStream) addTrackToMixer(displayStream, 'screen');

            // 3. Existing Remote Peers
            Object.keys(peersRef.current).forEach(id => {
                const peer = peersRef.current[id];
                if (peer.stream) addTrackToMixer(peer.stream, id);
                if (peer.screenStream) addTrackToMixer(peer.screenStream, `${id}-screen`);
            });
            const mixedAudioTrack = dest.stream.getAudioTracks()[0];
            // --------------------------

            const tracks = [
                ...displayStream.getVideoTracks(),
                mixedAudioTrack
            ];

            const combinedStream = new MediaStream(tracks);
            recordingStreamRef.current = combinedStream; // Store in ref

            // Prefer MP4 if supported
            let mimeType = 'video/webm; codecs=vp9';
            if (MediaRecorder.isTypeSupported('video/mp4')) {
                mimeType = 'video/mp4';
            }

            const mediaRecorder = new MediaRecorder(combinedStream, { mimeType });

            mediaRecorderRef.current = mediaRecorder;
            recordedChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data && event.data.size > 0) {
                    recordedChunksRef.current.push(event.data);
                }
            };

            // SEPARATE AUDIO RECORDER FOR PYTHON CAPTIONS REMOVED
            // Everyone individually streams their own audio for captions via the `sttRecorder` above.
            // This prevents duplicate captions and ensures proper speaker mapping.

            mediaRecorderRef.current = mediaRecorder;
            recordedChunksRef.current = [];

            mediaRecorder.onstop = async () => {
                console.log("[Recorder] Segment Stopped. Finalizing...");
                const blob = new Blob(recordedChunksRef.current, { type: mimeType });
                const currentChunks = [...recordedChunksRef.current];
                recordedChunksRef.current = []; // Clear for next segment

                // Auto-Upload to Server
                if (blob.size > 0) {
                    try {
                        await uploadRecording(blob, mimeType);
                    } catch (err) {
                        console.error("Final upload failed:", err);
                        // If it's a rotation upload, we don't want to alert/block
                    }
                } else {
                    console.error("Recording Blob is empty!");
                }

                // ROTATION LOGIC: If still recording, start next segment
                if (isRecordingRef.current) {
                    console.log("[Recorder] Rotating to next segment...");
                    // Reset timeline for the new segment as Whisper timestamps start from 0
                    speakerTimelineRef.current = [];
                    recordingStartPerfRef.current = performance.now();
                    mediaRecorderRef.current.start(1000);
                } else {
                    // Final Cleanup
                    if (recordingStreamRef.current) {
                        recordingStreamRef.current.getTracks().forEach(track => track.stop());
                        recordingStreamRef.current = null;
                    }
                    displayStream.getTracks().forEach(track => track.stop());

                    if (recordingAudioContextRef.current) {
                        recordingAudioContextRef.current.close().catch(e => console.error("AudioContext close error:", e));
                        recordingAudioContextRef.current = null;
                    }
                }
            };

            // Handle "Stop Sharing" from Browser UI
            displayStream.getVideoTracks()[0].onended = () => {
                console.log("Screen Share Video Track Ended (User likely clicked Stop Sharing).");
                stopRecording();
            };

            // START
            mediaRecorder.start(1000); 
            setIsRecording(true);
            isRecordingRef.current = true;
            recordingStartPerfRef.current = performance.now();
            speakerTimelineRef.current = []; // Reset timeline
            speakerSessionsRef.current = {}; 
            socket.emit("recording-started", { roomId: meetingId });

            // SETUP AUTO-ROTATION (Every 10 minutes)
            if (recordingRotationTimerRef.current) clearInterval(recordingRotationTimerRef.current);
            recordingRotationTimerRef.current = setInterval(() => {
                if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
                    console.log("[Recorder] 10 minute mark reached. Triggering rotation...");
                    mediaRecorderRef.current.stop(); // This triggers onstop, which restarts it
                }
            }, 10 * 60 * 1000);

        } catch (err) {
            console.error("Failed to start recording:", err);
            if (autoRecordingPending) setShowRecordingRetry(true);
        }
    };




    const stopRecording = () => {
        return new Promise((resolve) => {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
                // Clear rotation timer
                if (recordingRotationTimerRef.current) {
                    clearInterval(recordingRotationTimerRef.current);
                    recordingRotationTimerRef.current = null;
                }

                setIsRecording(false);
                isRecordingRef.current = false; // Mark as done for the onstop handler
                
                // Override onstop for the final segment to ensure promise resolves correctly
                const originalOnStop = mediaRecorderRef.current.onstop;
                mediaRecorderRef.current.onstop = async () => {
                    try {
                        await originalOnStop(); // Run the standard upload/cleanup logic
                    } catch (err) {
                        console.error("Final segment upload failed:", err);
                    } finally {
                        socket.emit("recording-stopped", { roomId: meetingId });
                        resolve();
                    }
                };

                mediaRecorderRef.current.stop();
            } else {
                resolve();
            }
        });
    };


    const uploadRecording = async (blob, mimeType, retryCount = 0) => {
        try {
            console.log(`Starting auto-upload (Attempt ${retryCount + 1})...`);

            // 1. Create File Object
            const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
            const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
            const filename = `recording-${timestamp}.${ext}`;
            const file = new File([blob], filename, { type: mimeType });

            // 2. Prepare FormData
            const formData = new FormData();
            formData.append("file", file);
            formData.append("meetingId", meetingId);
            formData.append("duration", durationRef.current);
            formData.append("uploadedBy", user?.email);
            formData.append("speaker_timeline", JSON.stringify(speakerTimelineRef.current));
            
            // Resolve actual participant names for the segment (Include Host + Remotes)
            const hostName = user?.name || user?.employee_name || "Host";
            const remoteNames = participantsRef.current.map(p => p.userName).filter(n => n);
            const finalNames = Array.from(new Set([hostName, ...remoteNames]));
            formData.append("participants", JSON.stringify(finalNames));


            // 3. Upload with increased timeout and progress tracking
            const token = user?.token;
            await axios.post("/api/meetings/recording/upload", formData, {
                headers: {
                    Authorization: `Bearer ${token}`
                },
                timeout: 0, // infinity
                onUploadProgress: (progressEvent) => {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    if (percentCompleted % 10 === 0) { // Log every 10%
                        console.log(`[Upload] Progress: ${percentCompleted}%`);
                    }
                }
            });

            console.log("Auto-upload successful!");

        } catch (err) {
            console.error("Auto-upload failed:", err);
            
            // Retry logic (up to 3 times)
            if (retryCount < 3) {
                console.log(`Retrying upload in 5 seconds... (${retryCount + 1}/3)`);
                await new Promise(r => setTimeout(r, 5000));
                return uploadRecording(blob, mimeType, retryCount + 1);
            } else {
                alert("Auto-upload failed after multiple attempts. Please check your connection.");
                throw err;
            }
        }
    };


    const toggleChat = () => {
        // Mutually exclusive: If opening Chat, close Participants
        if (!showChat) setShowParticipants(false);
        setShowChat(!showChat);
        setUnreadMessages(0);
    };

    const toggleParticipants = () => {
        // Mutually exclusive: If opening Participants, close Chat
        if (!showParticipants) setShowChat(false);
        setShowParticipants(!showParticipants);
    };

    const handleSendMessage = (message) => {
        const msgPayload = {
            senderName: user?.name || user?.email?.split("@")[0] || "Guest",
            senderId: socket.id,
            text: message,
            timestamp: new Date(),
            senderProfilePhoto: userProfilePhoto
        };
        // Server expects { roomId, message: Object }
        socket.emit("meeting-chat-message", { roomId: meetingId, message: msgPayload });
    };

    const handleSendReaction = (emoji) => {
        const senderName = user?.name || user?.email?.split("@")[0];
        socket.emit("meeting-reaction", { roomId: meetingId, reaction: emoji, senderId: socket.id, senderName });
        // Local echo handled by listener
    };

    const leaveCall = async () => {
        if (window.confirm("Are you sure you want to leave the meeting?")) {

            // Stop recording and WAIT for upload to fully complete before
            // disconnecting the socket or closing the window.
            if (isRecording) {
                setIsUploading(true);
                console.log("[LeaveCall] Waiting for upload to finish...");
                await stopRecording(); // Properly awaited — resolves only after upload done
                console.log("[LeaveCall] Upload complete. Disconnecting.");
                // We keep isUploading true until navigation happens to maintain the screen
            }
            socket.disconnect();

            // Notify Parent Window (Dashboard) to refresh recordings
            if (window.opener && !window.opener.closed) {
                window.opener.postMessage({ type: "MEETING_ENDED", meetingId }, "*");
                console.log("Sent MEETING_ENDED signal to parent.");

                // Close Self (Popup)
                window.close();
            }

            // Fallback: Redirect if not opened as popup or blocked
            if (user?.role === 'admin') {
                navigate('/admin/video');
            } else {
                navigate('/employee/video');
            }
        }
    };

    const toggleRecording = async () => {
        if (isRecording) {
            if (window.confirm("Are you sure you want to stop recording? This will finalize the meeting recording.")) {
                await stopRecording();
            }
        } else {
            startRecording();
        }
    };

    // Host Actions
    const handleApproveJoin = (socketId) => {
        socket.emit("approve-join", { roomId: meetingId, socketId });
        setWaitingUsers(prev => prev.filter(u => u.socketId !== socketId));
    };

    const handleDenyJoin = (socketId) => {
        socket.emit("deny-join", { roomId: meetingId, socketId });
        setWaitingUsers(prev => prev.filter(u => u.socketId !== socketId));
    };

    const handleKick = (socketId) => {
        socket.emit("kick-user", { roomId: meetingId, socketId });
    };

    const handleMuteRemote = (socketId, shouldMute = true) => {
        const action = shouldMute ? "mute" : "unmute";
        socket.emit("host-control", { roomId: meetingId, targetId: socketId, action });
    };

    const handleToggleLock = () => {
        const newStatus = !isLocked;
        setIsLocked(newStatus);
        socket.emit("toggle-lock", { roomId: meetingId, isLocked: newStatus });
    };


    if (isUploading) {
        return (
            <div className="fixed inset-0 z-[200] bg-gray-900 flex flex-col items-center justify-center text-white">
                <div className="relative">
                    {/* Pulsing Outer Ring */}
                    <div className="absolute inset-0 rounded-full bg-indigo-500/20 animate-ping"></div>
                    {/* Spinning Core */}
                    <div className="w-24 h-24 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <Disc className="w-10 h-10 text-indigo-400 animate-pulse" />
                    </div>
                </div>
                <h2 className="mt-8 text-2xl font-bold tracking-tight">Uploading recording for transcript...</h2>
                <p className="mt-2 text-gray-400 animate-pulse">Please wait, finalizing your meeting data.</p>
                <div className="mt-8 px-6 py-2 bg-gray-800 rounded-full border border-gray-700 text-xs text-gray-400">
                    Do not close your browser
                </div>
            </div>
        );
    }


    return (
        <div className="flex flex-col h-screen bg-gray-900 text-white overflow-hidden font-sans">
            {showRecordingModal && (
                <MeetingConsentModal
                    variant="consent"
                    onConfirm={() => setShowRecordingModal(false)}
                    onCancel={() => { setShowRecordingModal(false); leaveCall(); }}
                />
            )}
            {/* Header */}
            <div className="flex-none h-14 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-4 z-20 shadow-md">
                <div className="flex items-center gap-3">
                    <div className="p-1.5 bg-indigo-600 rounded-lg">
                        <Video className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="text-base font-bold tracking-tight">{meetingTitle || `Meeting: ${meetingId}`}</h1>
                        <div className="flex items-center gap-3 text-xs text-gray-400 font-medium">
                            <span className="flex items-center gap-1 text-green-400"><div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" /> Live</span>
                            <span className="bg-gray-700 px-2 py-0.5 rounded text-gray-300 font-mono text-[10px]">{duration}</span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {/* Reactions Floating Area */}
                    <div className="absolute inset-0 pointer-events-none overflow-hidden z-[60]">
                        {reactions.map(r => (
                            <div
                                key={r.id}
                                className="absolute bottom-32 flex flex-col items-center justify-center animate-float-up pointer-events-none"
                                style={{ left: `${r.x}%` }}
                            >
                                <span className="text-4xl leading-none block">{r.emoji}</span>
                                <span className="mt-1 text-[11px] font-medium text-white/90 bg-black/40 px-2 py-0.5 rounded-full whitespace-nowrap backdrop-blur-sm">
                                    {r.senderId === socket.id ? "You" : (r.senderName || participants.find(p => p.socketId === r.senderId)?.name)}
                                </span>
                            </div>
                        ))}
                    </div>

                    <button
                        onClick={toggleParticipants}
                        data-participants-toggle="true"
                        className={`py-1.5 px-3 rounded-lg transition-all flex items-center gap-2 relative ${showParticipants ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'hover:bg-gray-700 text-gray-300'}`}
                    >
                        <Users className="w-4 h-4" />
                        <span className="hidden md:inline font-medium text-sm">People</span>
                        {/* Fix: Participant Count */}
                        <span className="bg-gray-700 text-[10px] px-1.5 py-0.5 rounded-full border border-gray-600">{participants.length}</span>
                        {waitingUsers.length > 0 && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full animate-ping" />}
                    </button>
                </div>
            </div>

            {/* Video Grid / Main Content */}
            <div className={`flex-1 overflow-hidden relative bg-[#121212] transition-all duration-300 ease-in-out ${showParticipants || showChat ? 'mr-0 md:mr-80' : ''}`}>

                {/* GLOBAL AUDIO RENDERER - Ensures audio plays regardless of video grid state */}
                <div className="hidden" aria-hidden="true">
                    {Object.entries(peers).map(([id, peer]) => (
                        <React.Fragment key={`audio-container-${id}`}>
                            {peer.stream && (
                                <PeerAudio
                                    key={`audio-main-${id}-${peer.stream.id}`}
                                    stream={peer.stream}
                                    peerId={id}
                                />
                            )}
                            {peer.screenStream && (
                                <PeerAudio
                                    key={`audio-screen-${id}-${peer.screenStream.id}`}
                                    stream={peer.screenStream}
                                    peerId={`${id}-screen`}
                                />
                            )}
                        </React.Fragment>
                    ))}
                </div>

                <div className="absolute inset-0 pb-16 p-4 flex items-center justify-center">
                    <MeetingContent
                        peers={peers}
                        participants={participants}
                        localStream={localStream}
                        isScreenSharing={isScreenSharing}
                        screenStream={screenStreamRef.current}
                        isHandRaised={isHandRaised}
                        isMuted={isMuted}
                        isVideoOff={isVideoOff}
                        socket={socket}
                        audioContext={audioContext}
                        userProfilePhoto={userProfilePhoto}
                        user={user}
                        meetingId={meetingId}
                        isRecordingRef={isRecordingRef}
                        recordingStartPerfRef={recordingStartPerfRef}
                        speakerSessionsRef={speakerSessionsRef}
                        speakerTimelineRef={speakerTimelineRef}
                        participantsRef={participantsRef}
                    />

                    {/* LIVE CAPTIONS OVERLAY - Chat-style history stack at BOTTOM */}
                    {isCaptionsOn && (
                        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-50 w-full max-w-2xl px-6 pointer-events-none">
                            <div className="relative group">
                                <div 
                                    ref={captionsContainerRef}
                                    onScroll={handleCaptionsScroll}
                                    className="max-h-[160px] overflow-y-auto pointer-events-auto flex flex-col gap-3 pb-0 pt-8 scroll-smooth px-2"
                                    style={{ 
                                        maskImage: 'linear-gradient(to top, black 80%, transparent)',
                                        scrollbarWidth: 'thin',
                                        scrollbarColor: 'rgba(255,255,255,0.2) transparent'
                                    }}
                                >
                                    {liveCaptions.length === 0 ? (
                                        <div className="bg-black/60 backdrop-blur-md self-center px-4 py-1.5 rounded-full text-[10px] text-white/50 border border-white/10 font-medium">
                                            Captions ON • Waiting for speech...
                                        </div>
                                    ) : (
                                        liveCaptions.map((cap) => (
                                            <CaptionBubble key={cap.id} cap={cap} />
                                        ))
                                    )}
                                </div>

                                {/* Jump to Bottom Button */}
                                {showJumpToBottom && (
                                    <button
                                        onClick={jumpToBottom}
                                        className="absolute -bottom-2 left-1/2 -translate-x-1/2 pointer-events-auto bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold px-4 py-1.5 rounded-full shadow-lg flex items-center gap-2 transition-all animate-bounce"
                                    >
                                        <ArrowDown className="w-3 h-3" />
                                        Jump to bottom
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Fix: Bottom Control Bar - Fixed Position */}
            <div className="fixed bottom-0 left-0 w-full p-2 bg-gray-800 flex justify-center items-center gap-4 shadow-2xl z-40">
                <div className="flex flex-nowrap items-center gap-2 md:gap-3 justify-center w-full max-w-screen-xl mx-auto px-1 py-1 overflow-visible no-scrollbar">
                    <button
                        onClick={toggleMute}
                        className={`p-3 rounded-full transition-all duration-200 shadow-lg flex-shrink-0 ${isMuted ? 'bg-red-500 hover:bg-red-600 ring-4 ring-red-500/30' : 'bg-gray-700 hover:bg-gray-600'}`}
                        title={isMuted ? "Unmute" : "Mute"}
                    >
                        {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    </button>

                    <button
                        onClick={toggleVideo}
                        className={`p-3 rounded-full transition-all duration-200 shadow-lg flex-shrink-0 ${isVideoOff ? 'bg-red-500 hover:bg-red-600 ring-4 ring-red-500/30' : 'bg-gray-700 hover:bg-gray-600'}`}
                        title={isVideoOff ? "Turn Video On" : "Turn Video Off"}
                    >
                        {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                    </button>

                    <button
                        onClick={toggleScreenShare}
                        className={`p-3 rounded-full transition-all duration-200 shadow-lg flex-shrink-0 ${isScreenSharing ? 'bg-green-600 hover:bg-green-700 ring-4 ring-green-500/30' : 'bg-gray-700 hover:bg-gray-600'}`}
                        title={isScreenSharing ? "Stop Sharing" : "Share Screen"}
                    >
                        <Monitor className="w-5 h-5" />
                    </button>

                    <button
                        onClick={toggleHandRaise}
                        className={`p-3 rounded-full transition-all duration-200 shadow-lg flex-shrink-0 ${isHandRaised ? 'bg-yellow-500 hover:bg-yellow-600 text-black ring-4 ring-yellow-500/30' : 'bg-gray-700 hover:bg-gray-600'}`}
                        title={isHandRaised ? "Lower Hand" : "Raise Hand"}
                    >
                        <Hand className="w-5 h-5" />
                    </button>

                    {/* Recording Control - HOST/ADMIN Only */}
                    {(isCreator || user?.role === 'admin') && (
                        <button
                            onClick={toggleRecording}
                            className={`p-3 rounded-full transition-all duration-200 shadow-lg flex-shrink-0 ${isRecording ? 'bg-red-500 hover:bg-red-600 ring-4 ring-red-500/30 animate-pulse' : 'bg-gray-700 hover:bg-gray-600'}`}
                            title={isRecording ? "Stop Recording" : "Start Recording"}
                        >
                            {isRecording ? <Square className="w-5 h-5 fill-current" /> : <Disc className="w-5 h-5" />}
                        </button>
                    )}

                    {/* Captions Toggle */}
                    <button
                        onClick={toggleCaptions}
                        className={`p-3 rounded-full transition-all duration-200 shadow-lg flex-shrink-0 ${isCaptionsOn ? 'bg-sky-500 hover:bg-sky-600 ring-4 ring-sky-500/30' : 'bg-gray-700 hover:bg-gray-600'}`}
                        title={isCaptionsOn ? "Turn Captions Off" : "Turn Captions On"}
                    >
                        {isCaptionsOn ? <Captions className="w-5 h-5" /> : <CaptionsOff className="w-5 h-5 text-gray-400" />}
                    </button>

                    {/* Emoji Quick Access */}
                    <div className="relative flex-shrink-0">
                        <button
                            onClick={toggleEmojiPicker}
                            data-emoji-toggle="true"
                            className={`p-3 rounded-full transition-all duration-200 shadow-lg ${isEmojiPickerOpen ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-gray-700 hover:bg-gray-600'}`}
                            title="React"
                        >
                            <Smile className="w-5 h-5" />
                        </button>

                        {/* Emoji Popover */}
                        {isEmojiPickerOpen && (
                            <div
                                ref={emojiPickerRef}
                                className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-[#202124] border border-gray-600 rounded-2xl shadow-2xl p-2 z-[9999] flex gap-1 pointer-events-auto"
                                style={{
                                    opacity: isEmojiPickerAnimating ? 1 : 0,
                                    transform: `translateX(-50%) translateY(${isEmojiPickerAnimating ? 0 : 20}px)`,
                                    transition: 'opacity 200ms ease, transform 200ms ease'
                                }}
                            >
                                {COMMON_EMOJIS.map(emoji => (
                                    <button
                                        key={emoji}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleSendReaction(emoji);
                                            closeEmojiPicker();
                                        }}
                                        className="text-2xl hover:scale-125 transition-transform p-2 hover:bg-white/10 rounded-full cursor-pointer select-none"
                                        title="React"
                                    >
                                        {emoji}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <button
                        onClick={toggleChat}
                        data-chat-toggle="true"
                        className={`p-3 rounded-full transition-all duration-200 shadow-lg relative flex-shrink-0 ${showChat ? 'bg-[#8ab4f8] hover:bg-[#aecbfa] text-gray-900' : 'bg-gray-700 hover:bg-gray-600'}`}
                        title="Chat"
                    >
                        <MessageSquare className="w-5 h-5" />
                        {unreadMessages > 0 && (
                            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full animate-bounce z-[60] shadow-md border border-white/20">
                                {unreadMessages}
                            </span>
                        )}
                    </button>

                    <button
                        onClick={leaveCall}
                        className="p-3 rounded-full bg-red-600 hover:bg-red-700 transition-all duration-200 shadow-lg px-6 flex items-center gap-2 flex-shrink-0"
                        title="Leave Call"
                    >
                        <PhoneOff className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Sidebar (Participants) */}
            {showParticipants && (
                <>
                    <div
                        className="fixed inset-0 bg-transparent z-[35]"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowParticipants(false);
                        }}
                    />
                    <div ref={participantsPanelRef} className="fixed right-0 top-16 bottom-24 w-80 bg-gray-900 border-l border-gray-800 shadow-2xl z-40 overflow-hidden flex flex-col animate-slide-in-right">
                        <ParticipantList
                            participants={participants}
                            isHost={isHost}
                            waitingUsers={waitingUsers}
                            onApproveJoin={handleApproveJoin}
                            onDenyJoin={handleDenyJoin}
                            onKick={handleKick}
                            onMute={handleMuteRemote}
                            onToggleLock={handleToggleLock}
                            isLocked={isLocked}
                        />
                    </div>
                </>
            )}

            {/* Live Message Previews */}
            <div className={`fixed ${showParticipants ? 'right-[340px]' : 'right-6'} bottom-24 z-[45] flex flex-col gap-3 pointer-events-none items-end transition-all duration-300`}>
                {livePreviews.map(msg => (
                    <div
                        key={msg._previewId}
                        onClick={(e) => {
                            e.stopPropagation();
                            if (msg.hideTimer) clearTimeout(msg.hideTimer);

                            // Hide clicked preview smoothly
                            setLivePreviews(prev => prev.map(m => m._previewId === msg._previewId ? { ...m, isVisible: false } : m));
                            setTimeout(() => {
                                setLivePreviews(prev => prev.filter(m => m._previewId !== msg._previewId));
                            }, 300);

                            setShowChat(true);
                            setShowParticipants(false);
                            setUnreadMessages(0);
                        }}
                        className="bg-[#202124]/95 backdrop-blur-sm rounded-xl flex items-start gap-3 p-3 shadow-2xl max-w-[320px] w-auto pointer-events-auto border border-gray-700/50 cursor-pointer hover:bg-[#202124] transition-colors"
                        style={{
                            transform: msg.isVisible ? 'translateX(0)' : 'translateX(100%)',
                            opacity: msg.isVisible ? 1 : 0,
                            transition: 'transform 0.3s ease, opacity 0.3s ease'
                        }}
                    >
                        {msg.senderProfilePhoto ? (
                            <img
                                src={msg.senderProfilePhoto}
                                alt={msg.senderName}
                                className="w-9 h-9 rounded-full object-cover shrink-0 border border-gray-600 mt-0.5"
                            />
                        ) : (
                            <div className="w-9 h-9 rounded-full bg-indigo-600 flex items-center justify-center text-sm font-bold text-white shrink-0 mt-0.5">
                                {msg.senderName?.charAt(0).toUpperCase() || "U"}
                            </div>
                        )}
                        <div className="flex flex-col min-w-0 pr-1">
                            <span className="text-gray-200 text-[13px] font-semibold mb-0.5 leading-none truncate">{msg.senderName}</span>
                            <span className="text-gray-300 text-[14px] leading-snug break-words">
                                {msg.text.length > 80 ? msg.text.substring(0, 80) + '...' : msg.text}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Overlay Background when chat is open */}
            {showChat && (
                <div
                    className="fixed inset-0 bg-black/10 z-[35]"
                    onClick={(e) => {
                        e.stopPropagation();
                        setShowChat(false);
                    }}
                />
            )}

            {/* Sidebar (Chat) */}
            <div
                ref={chatPanelRef}
                className={`fixed right-0 top-0 bottom-0 w-80 bg-[#202124] border-l border-gray-700/50 shadow-2xl z-50 flex flex-col transform transition-transform duration-300 ease-in-out ${showChat ? 'translate-x-0' : 'translate-x-full'}`}
            >
                <MeetingChat
                    messages={chatMessages}
                    onSendMessage={handleSendMessage}
                    onSendReaction={handleSendReaction}
                    currentUserId={socket?.id}
                    onClose={() => setShowChat(false)}
                />
            </div>
        </div>
    );
}

// Main Content Layout Logic
const MeetingContent = React.memo(({ 
    peers, participants, localStream, isScreenSharing, screenStream, 
    isHandRaised, isMuted, isVideoOff, socket, audioContext, 
    userProfilePhoto, user, meetingId,
    isRecordingRef, recordingStartPerfRef, speakerSessionsRef, speakerTimelineRef, participantsRef
}) => {

    const totalItems = Object.keys(peers).length + 1;

    // --- NEW: Active Speaker Priority Tracker ---
    const [activeSpeakerId, setActiveSpeakerId] = useState('local');
    const speakerTimeoutRef = useRef(null);

    const handleSpeakerChange = useCallback((id, isSpeaking) => {
        // Find name for identifier
        const participant = participantsRef.current.find(p => p.socketId === id);
        const name = id === 'local' ? (user?.name || user?.employee_name || 'You') : (participant?.userName || 'User');

        if (isSpeaking) {
            // UI Update
            if (speakerTimeoutRef.current) clearTimeout(speakerTimeoutRef.current);
            speakerTimeoutRef.current = setTimeout(() => {
                setActiveSpeakerId(id);
            }, 400);

            // DIARIZATION TRACKING: Start Session
            if (isRecordingRef.current) {
                const now = (performance.now() - recordingStartPerfRef.current) / 1000;
                speakerSessionsRef.current[id] = now;
            }
        } else {
            // DIARIZATION TRACKING: End Session
            if (isRecordingRef.current && speakerSessionsRef.current[id] !== undefined) {
                const start = speakerSessionsRef.current[id];
                const end = (performance.now() - recordingStartPerfRef.current) / 1000;
                
                if (end - start > 0.5) { // Only log meaningful segments > 0.5s
                    speakerTimelineRef.current.push({ name, start, end });
                    console.log(`[Diarization] Logged segment for ${name}: ${start.toFixed(1)}s - ${end.toFixed(1)}s`);
                }
                delete speakerSessionsRef.current[id];
            }
        }
    }, [user]);

    // Track when users turn on Mic/Camera to immediately make them priority
    const prevParticipants = useRef(participants);
    const prevLocalState = useRef({ isMuted, isVideoOff });

    useEffect(() => {
        if ((!isMuted && prevLocalState.current.isMuted) ||
            (!isVideoOff && prevLocalState.current.isVideoOff)) {
            setActiveSpeakerId('local');
        }
        prevLocalState.current = { isMuted, isVideoOff };
    }, [isMuted, isVideoOff]);

    useEffect(() => {
        participants.forEach(p => {
            const oldP = prevParticipants.current.find(old => old.socketId === p.socketId);
            if (oldP) {
                if ((!p.isMuted && oldP.isMuted) || (!p.isVideoOff && oldP.isVideoOff)) {
                    setActiveSpeakerId(p.socketId);
                }
            }
        });
        prevParticipants.current = participants;
    }, [participants]);

    // State for Grid Dynamics
    const [isGridViewAll, setIsGridViewAll] = useState(false);
    const [windowWidth, setWindowWidth] = useState(window.innerWidth);

    // Auto-calculate grid max sizes based on window to determine how many can fit
    useEffect(() => {
        const updateGrid = () => {
            const width = window.innerWidth;
            setWindowWidth(width);
        };
        updateGrid();
        window.addEventListener('resize', updateGrid);
        return () => window.removeEventListener('resize', updateGrid);
    }, []);

    // State for Pin Handling
    const [pinnedId, setPinnedId] = useState(null);
    const presentationRef = useRef(null);

    const handlePin = (id) => {
        setPinnedId(prev => (prev === id ? null : id));
    };

    // --- ALWAYS compute multi-user grid data so hooks are called unconditionally ---
    // (These must be computed before any early return to keep hook order stable)
    const allPeers = ['local', ...Object.keys(peers)];
    const sortedPeers = [...allPeers].sort((a, b) => {
        if (a === activeSpeakerId) return -1;
        if (b === activeSpeakerId) return 1;
        return a === 'local' ? -1 : b === 'local' ? 1 : 0;
    });

    // Calculate optimal grid layout based on participant count and screen size
    const getGridLayout = (count, width) => {
        const isMobile = width < 768;
        const isTablet = width >= 768 && width < 1024;

        if (count === 2) {
            return { cols: isMobile ? 1 : 2, rows: isMobile ? 2 : 1, maxVisible: count };
        } else if (count === 3) {
            return { cols: isMobile ? 1 : (isTablet ? 2 : 3), rows: isMobile ? 3 : (isTablet ? 2 : 1), maxVisible: count };
        } else if (count === 4) {
            return { cols: 2, rows: 2, maxVisible: 4 };
        } else if (count <= 6) {
            return { cols: isMobile ? 2 : 3, rows: isMobile ? 3 : 2, maxVisible: 6 };
        } else if (count <= 9) {
            return { cols: isMobile ? 2 : 3, rows: 3, maxVisible: 9 };
        } else if (count <= 12) {
            return { cols: isMobile ? 2 : (isTablet ? 3 : 4), rows: 3, maxVisible: 12 };
        } else if (count <= 16) {
            return { cols: isMobile ? 2 : 4, rows: 4, maxVisible: 16 };
        } else {
            return { cols: isMobile ? 2 : 5, rows: 4, maxVisible: 20 };
        }
    };

    const gridLayout = getGridLayout(totalItems, windowWidth);
    const maxVisible = gridLayout.maxVisible;
    const isOverflowing = totalItems > maxVisible;
    const visibleCount = (isOverflowing && !isGridViewAll) ? maxVisible - 1 : totalItems;
    const visiblePeers = isGridViewAll ? sortedPeers : sortedPeers.slice(0, visibleCount);
    const overflowPeers = isGridViewAll ? [] : sortedPeers.slice(visibleCount);

    // MUST be called unconditionally — was previously placed after early return = hook order bug!
    useEffect(() => {
        if (totalItems <= maxVisible) setIsGridViewAll(false);
    }, [totalItems, maxVisible]);

    // --- STREAM RESOLUTION LOGIC ---
    // Identify the Presentation Stream
    let presentationStream = null;
    let presenterId = null;

    if (isScreenSharing && screenStream) {
        presentationStream = screenStream;
        presenterId = "local";
    } else {
        const remotePresenter = participants.find(p => p.isScreenSharing);
        if (remotePresenter) {
            presenterId = remotePresenter.socketId;
            const presenterPeer = peers[remotePresenter.socketId];

            // Try to find the stream matching the announced ID
            if (presenterPeer) {
                const screenId = remotePresenter.screenShareStreamId;
                if (presenterPeer.screenStream && presenterPeer.screenStream.id === screenId) {
                    presentationStream = presenterPeer.screenStream;
                } else if (presenterPeer.stream && presenterPeer.stream.id === screenId) {
                    presentationStream = presenterPeer.stream;
                } else {
                    // Fallback: If structure exists but ID mismatch (rare), prefer screenStream
                    presentationStream = presenterPeer.screenStream || null;
                }
            }
        }
    }

    // Determine Main View (Spotlight)
    let mainViewId = null;
    let isPresentationMain = false;

    if (pinnedId) {
        mainViewId = pinnedId;
        if (pinnedId === 'screen') isPresentationMain = true;
    } else if (presentationStream) {
        mainViewId = 'screen';
        isPresentationMain = true;
    }

    // Helper: Get Camera Stream (exclude screen share)
    const getCameraStream = (peerId) => {
        const peerData = peers[peerId];
        if (!peerData) return null;
        const participant = participants.find(p => p.socketId === peerId);

        // If user is NOT sharing, just return their main stream
        if (!participant?.isScreenSharing) return peerData.stream;

        // If user IS sharing, we need the one that matches CAMERA, not Screen
        const screenId = participant.screenShareStreamId;

        // If main stream IS the screen share, try to return secondary
        if (peerData.stream && peerData.stream.id === screenId) {
            return peerData.screenStream || null; // Return secondary or nothing
        }

        // If main stream is NOT the screen share, it's the camera
        return peerData.stream;
    };


    // --- RENDERING ---

    // 1. Sidebar Mode (Spotlight / Presentation / Pinned)
    if (mainViewId) {
        // List of all OTHER participants for the sidebar
        // Filter out the 'main' view content, but ensure we show the person if they are presenting
        const sidebarPeers = Object.keys(peers).filter(id => {
            // If viewing specific user pinned, don't show them in sidebar
            if (mainViewId === id) return false;
            return true;
        });

        return (
            <div className="flex flex-col md:flex-row h-full w-full gap-4">
                {/* Main Stage */}
                <div className="flex-1 relative rounded-lg overflow-hidden flex items-center justify-center bg-[#202124]">
                    {isPresentationMain ? (
                        <div ref={presentationRef} className="w-full h-full relative group flex items-center justify-center bg-black">
                            <LocalVideoReference videoStream={presentationStream} isFit={true} />

                            {/* Presentation Label */}
                            <div className="absolute top-4 left-4 bg-black/60 px-4 py-2 rounded-lg text-white text-sm backdrop-blur-md border border-white/10 flex items-center gap-2 z-10 pointer-events-none">
                                <ScreenShare size={16} className="text-blue-400" />
                                <span>{presenterId === 'local' ? "You are presenting" : `${participants.find(p => p.socketId === presenterId)?.userName || 'User'}'s Screen`}</span>
                            </div>

                            {/* Pin Button - BOTTOM RIGHT (Separate) */}
                            <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-50">
                                <button
                                    onClick={(e) => { e.stopPropagation(); handlePin('screen'); }}
                                    className={`p-3 rounded-full ${pinnedId === 'screen' ? 'bg-white text-black' : 'bg-black/50 text-white'} backdrop-blur-md shadow-lg transition-all transform hover:scale-110`}
                                    title={pinnedId === 'screen' ? "Unpin Presentation" : "Pin Presentation"}
                                >
                                    {pinnedId === 'screen' ? <PinOff size={24} /> : <Pin size={24} />}
                                </button>
                            </div>
                        </div>
                    ) : mainViewId === 'local' ? (
                        <LocalVideo
                            stream={localStream}
                            isMuted={isMuted}
                            isVideoOff={isVideoOff}
                            isHandRaised={isHandRaised}
                            isPinned={true}
                            onPin={handlePin}
                            isMain={true}
                            audioContext={audioContext}
                            userProfilePhoto={userProfilePhoto}
                            onSpeakerChange={handleSpeakerChange}
                            userName={user?.name || participants.find(p => p.socketId === 'local')?.userName || 'You'}
                        />

                    ) : (
                        <RemoteVideo
                            stream={getCameraStream(mainViewId)}
                            peerId={mainViewId}
                            participants={participants}
                            isPinned={true}
                            onPin={handlePin}
                            isMain={true}
                            audioContext={audioContext}
                            onSpeakerChange={handleSpeakerChange}
                        />
                    )}
                </div>

                {/* Sidebar Strip */}
                <div className="flex-none w-full md:w-80 flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto custom-scrollbar md:h-full h-32 pr-1">

                    {/* Show Presentation in Sidebar (if something else is pinned) */}
                    {presentationStream && !isPresentationMain && (
                        <div className="flex-none aspect-video md:h-48 h-full relative rounded-lg overflow-hidden bg-[#202124] border border-white/10 shrink-0 group">
                            <LocalVideoReference videoStream={presentationStream} isFit={true} />

                            {/* Overlay Controls */}
                            <div className="absolute inset-0 bg-black/20 hover:bg-black/40 transition-all duration-200 flex items-center justify-center opacity-0 group-hover:opacity-100">
                                <button
                                    onClick={() => handlePin('screen')}
                                    className="p-2 rounded-full bg-white text-black hover:scale-110 transition-transform shadow-lg"
                                    title="Pin Presentation"
                                >
                                    <Pin size={20} />
                                </button>
                            </div>

                            {/* Label */}
                            <div className="absolute top-2 left-2 bg-black/60 px-2 py-1 rounded text-xs text-white backdrop-blur-md flex items-center gap-1">
                                <ScreenShare size={12} className="text-blue-400" />
                                <span>Presentation</span>
                            </div>
                        </div>
                    )}

                    {/* Show Local in Sidebar (if not pinned main) */}
                    {mainViewId !== 'local' && (
                        <div className="flex-none aspect-video md:h-48 h-full relative rounded-lg overflow-hidden">
                            <LocalVideo
                                stream={localStream}
                                isMuted={isMuted}
                                isVideoOff={isVideoOff}
                                isHandRaised={isHandRaised}
                                isSmall={true}
                                isPinned={false}
                                onPin={handlePin}
                                audioContext={audioContext}
                                userProfilePhoto={userProfilePhoto}
                                onSpeakerChange={handleSpeakerChange}
                                userName={user?.name || participants.find(p => p.socketId === 'local')?.userName || 'You'}
                            />

                        </div>
                    )}

                    {/* Show Remotes */}
                    {sidebarPeers.map(peerId => (
                        <div key={peerId} className="flex-none aspect-video md:h-48 h-full relative rounded-lg overflow-hidden bg-[#202124]">
                            <RemoteVideo
                                stream={getCameraStream(peerId)}
                                peerId={peerId}
                                participants={participants}
                                isSmall={true}
                                isPinned={false}
                                onPin={handlePin}
                                audioContext={audioContext}
                                onSpeakerChange={handleSpeakerChange}
                            />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // --- CASE 1: SINGLE USER ---
    if (totalItems === 1) {
        return (
            <div className="flex items-center justify-center w-full h-full p-4">
                <div className="relative w-full max-w-3xl aspect-video rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10">
                    <LocalVideo
                        stream={localStream}
                        isMuted={isMuted}
                        isVideoOff={isVideoOff}
                        isHandRaised={isHandRaised}
                        isPinned={false}
                        onPin={handlePin}
                        audioContext={audioContext}
                        userProfilePhoto={userProfilePhoto}
                        onSpeakerChange={handleSpeakerChange}
                        userName={user?.name || participants.find(p => p.socketId === 'local')?.userName || 'You'}
                    />
                </div>
            </div>
        );
    }

    // --- CASE 2: MULTI-USER (Google Meet Style Grid) ---
    return (
        <div
            className={`w-full h-full flex flex-col ${isGridViewAll ? 'overflow-y-auto custom-scrollbar p-2 md:p-4' : 'overflow-hidden'}`}
        >
            {/* Back Button for View All Mode */}
            {isGridViewAll && (
                <div className="flex justify-between items-center mb-3 bg-gray-800/50 p-3 rounded-xl backdrop-blur-md border border-white/10 sticky top-0 z-50">
                    <span className="text-white font-semibold flex items-center gap-2">
                        <Users size={18} className="text-indigo-400" />
                        All Participants ({totalItems})
                    </span>
                    <button
                        onClick={() => setIsGridViewAll(false)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 rounded-lg text-sm font-medium transition-all shadow-lg"
                    >
                        Back to Grid
                    </button>
                </div>
            )}

            {/* Grid Container */}
            <div
                className={`grid gap-2 md:gap-3 w-full ${isGridViewAll ? 'auto-rows-fr' : 'h-full'} ${isGridViewAll ? '' : 'p-2 md:p-4'}`}
                style={{
                    gridTemplateColumns: `repeat(${isGridViewAll ? (windowWidth < 768 ? 2 : windowWidth < 1024 ? 3 : 4) : gridLayout.cols}, minmax(0, 1fr))`,
                    gridTemplateRows: isGridViewAll ? 'auto' : `repeat(${gridLayout.rows}, minmax(0, 1fr))`,
                    maxHeight: isGridViewAll ? 'none' : '100%'
                }}
            >
                {/* Unified Visible Users Rendering */}
                {visiblePeers.map((peerId) => {
                    if (peerId === 'local') {
                        return (
                            <div
                                key="local"
                                className="relative w-full rounded-xl md:rounded-2xl overflow-hidden border border-white/5 shadow-lg"
                                style={{
                                    aspectRatio: isGridViewAll ? '16/9' : 'auto',
                                    minHeight: isGridViewAll ? 'auto' : (windowWidth < 768 ? '120px' : '160px')
                                }}
                            >
                                <LocalVideo
                                    stream={localStream}
                                    isMuted={isMuted}
                                    isVideoOff={isVideoOff}
                                    isHandRaised={isHandRaised}
                                    isPinned={false}
                                    onPin={handlePin}
                                    audioContext={audioContext}
                                    userProfilePhoto={userProfilePhoto}
                                    onSpeakerChange={handleSpeakerChange}
                                    userName={user?.name || participants.find(p => p.socketId === 'local')?.userName || 'You'}
                                />
                            </div>
                        );
                    } else {
                        return (
                            <div
                                key={peerId}
                                className="relative w-full rounded-xl md:rounded-2xl overflow-hidden border border-white/5 shadow-lg"
                                style={{
                                    aspectRatio: isGridViewAll ? '16/9' : 'auto',
                                    minHeight: isGridViewAll ? 'auto' : (windowWidth < 768 ? '120px' : '160px')
                                }}
                            >
                                <RemoteVideo
                                    stream={getCameraStream(peerId)}
                                    peerId={peerId}
                                    participants={participants}
                                    isPinned={false}
                                    onPin={handlePin}
                                    audioContext={audioContext}
                                    onSpeakerChange={handleSpeakerChange}
                                />
                            </div>
                        );
                    }
                })}

                {/* Overflow Tile (Google Meet style "+X others") */}
                {isOverflowing && !isGridViewAll && (
                    <div
                        onClick={() => setIsGridViewAll(true)}
                        className="relative w-full rounded-xl md:rounded-2xl overflow-hidden bg-gradient-to-br from-[#3c4043] to-[#202124] border border-white/10 shadow-lg flex flex-col items-center justify-center cursor-pointer hover:from-[#4a4d51] hover:to-[#3c4043] transition-all duration-300 group"
                        style={{
                            minHeight: windowWidth < 768 ? '120px' : '160px'
                        }}
                    >
                        <div className="flex items-center justify-center -space-x-3 mb-3 transform group-hover:scale-110 transition-transform duration-300">
                            {overflowPeers.slice(0, 3).map((peerId, idx) => {
                                const p = participants.find(part => part.socketId === peerId);
                                return (
                                    <div
                                        key={peerId}
                                        className="w-10 h-10 md:w-14 md:h-14 rounded-full border-3 border-[#3c4043] bg-indigo-600 flex items-center justify-center text-white shadow-xl overflow-hidden"
                                        style={{ zIndex: 10 - idx }}
                                    >
                                        {p?.profilePhoto ? (
                                            <img src={p.profilePhoto} alt="" className="w-full h-full object-cover" />
                                        ) : (
                                            <span className="font-bold text-base md:text-lg">{(p?.userName?.charAt(0) || "U").toUpperCase()}</span>
                                        )}
                                    </div>
                                )
                            })}
                            {overflowPeers.length > 3 && (
                                <div className="w-10 h-10 md:w-14 md:h-14 rounded-full border-3 border-[#3c4043] bg-gray-700 flex items-center justify-center text-white text-xs md:text-sm font-bold z-0">
                                    +{overflowPeers.length - 3}
                                </div>
                            )}
                        </div>
                        <div className="text-center px-2">
                            <span className="text-white font-semibold text-sm md:text-lg tracking-wide block">
                                +{overflowPeers.length} {overflowPeers.length === 1 ? 'other' : 'others'}
                            </span>
                            <span className="text-gray-400 text-[10px] md:text-xs font-medium uppercase tracking-wider mt-1 opacity-70 group-hover:opacity-100 transition-opacity">
                                Click to view all
                            </span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
});

// --- COMPONENTS ---

// Helper: Toggle Fullscreen on any ref
const toggleRefFullscreen = (ref) => {
    if (!ref.current) return;
    try {
        const isFullscreen = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;

        if (!isFullscreen) {
            if (ref.current.requestFullscreen) {
                ref.current.requestFullscreen();
            } else if (ref.current.webkitRequestFullscreen) { // Safari/Chrome
                ref.current.webkitRequestFullscreen();
            } else if (ref.current.mozRequestFullScreen) { // Firefox
                ref.current.mozRequestFullScreen();
            } else if (ref.current.msRequestFullscreen) { // IE/Edge
                ref.current.msRequestFullscreen();
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            } else if (document.mozCancelFullScreen) {
                document.mozCancelFullScreen();
            } else if (document.msExitFullscreen) {
                document.msExitFullscreen();
            }
        }
    } catch (e) {
        console.error("Fullscreen Toggle Failed:", e);
    }
};

/**
 * getUserGradient — extracts real color from profile image when available,
 * falls back to deterministic hash only when no image exists.
 */
const getUserGradient = (seed = 'U', profilePhoto = null) => {
    if (!seed) seed = 'U';

    // Default fallback gradient state
    let hue = 0;
    let sat = 50;
    let light = 42;
    let useImageColor = false;

    // If profile photo exists, try to use its color
    if (profilePhoto) {
        // Try to get cached color
        const cachedColor = colorCache.get(profilePhoto);

        if (cachedColor) {
            // Convert RGB to HSL
            const [r, g, b] = cachedColor;
            const [h, s, l] = rgbToHsl(r, g, b);

            // Clamp to professional range
            [hue, sat, light] = clampHsl(h, s, l);
            useImageColor = true;
        } else {
            // Trigger async extraction (non-blocking)
            extractDominantColor(profilePhoto)
                .then(rgb => {
                    // This will trigger a re-render via state update in components
                    console.log('Color extracted for', profilePhoto, rgb);
                })
                .catch(() => {
                    // Fallback to hash on error
                    console.log('Failed to extract color, using hash fallback');
                });

            // While extracting, use a neutral gray to prevent flashing
            hue = 0;
            sat = 45;
            light = 40;
        }
    } else {
        // No profile photo: use deterministic hash
        let hash = 5381;
        for (let i = 0; i < seed.length; i++) {
            hash = Math.imul((hash << 5) + hash, 1) ^ seed.charCodeAt(i);
        }
        const absHash = Math.abs(hash);

        hue = absHash % 360;
        sat = 45 + (absHash % 16);
        light = 35 + ((absHash >> 4) % 16);
    }

    // 2-stop gradient: slightly lighter top-left → 8% darker bottom-right
    const lightTop = `hsl(${hue}, ${sat}%, ${light}%)`;
    const lightBottom = `hsl(${hue}, ${sat}%, ${Math.max(light - 8, 18)}%)`;

    // Avatar circle color: slightly brighter than tile base
    const avatarLight = Math.min(light + 10, 60);
    const avatarBg = `hsl(${hue}, ${sat}%, ${avatarLight}%)`;

    return {
        background: `linear-gradient(135deg, ${lightTop} 0%, ${lightBottom} 100%)`,
        avatarBg,
        // Add data attribute to identify if using real image color
        dataRealColor: useImageColor ? 'true' : 'false'
    };
};

const RemoteVideo = React.memo(({ stream, peerId, participants, isSmall, isPinned, onPin, isMain, audioContext, onSpeakerChange }) => {
    const videoRef = useRef(null);
    const containerRef = useRef(null);
    const avatarRef = useRef(null);
    const [participant, setParticipant] = useState(null);
    const [, forceUpdate] = useReducer(x => x + 1, 0);

    // Check Audio Activity
    const isSpeaking = useAudioLevel(stream, audioContext, participant?.isMuted, avatarRef, onSpeakerChange, peerId);

    useEffect(() => {
        setParticipant(participants.find(p => p.socketId === peerId));
    }, [participants, peerId]);

    // Trigger re-render when color is extracted for this participant's profile photo
    useEffect(() => {
        if (participant?.profilePhoto && !colorCache.has(participant.profilePhoto)) {
            extractDominantColor(participant.profilePhoto).then(() => {
                forceUpdate(); // Re-render when color is extracted
            });
        }
    }, [participant?.profilePhoto]);

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.srcObject = stream;
        }
    }, [stream]);

    // Audio is handled by a separate global list to ensure it always plays
    // So we MUTE this video element to avoid echo
    const hasVideo = stream && stream.getVideoTracks()[0]?.enabled && !participant?.isVideoOff;

    // Deterministic gradient — seed = userName for hash fallback, but we pass profilePhoto separately
    const gradientSeed = participant?.userName || peerId;
    const { background: tileGradient, avatarBg } = getUserGradient(
        gradientSeed,
        participant?.profilePhoto // Pass profile photo separately for real color extraction
    );

    return (
        <div
            ref={containerRef}
            className="absolute inset-0 w-full h-full group transition-all duration-200"
            style={{ background: tileGradient }}
        >
            {/* Video (Visual Only - Audio handled separately) */}
            <video
                ref={videoRef}
                autoPlay
                playsInline
                muted={true} // CRITICAL: Muted here, audio played by dedicated element
                className={`w-full h-full ${!hasVideo ? 'hidden' : ''}`}
                style={{ objectFit: isMain ? "contain" : "cover" }}
            />

            {/* Speaking Indicator Overlay (Camera ON) */}
            {isSpeaking && hasVideo && (
                <div className="absolute inset-0 z-10 pointer-events-none speaking-video-ring rounded-xl"></div>
            )}

            {/* Fallback Avatar */}
            {!hasVideo && (
                <div className="absolute inset-0 flex items-center justify-center">
                    {participant?.profilePhoto ? (
                        <img
                            ref={avatarRef}
                            src={participant.profilePhoto}
                            alt={participant.userName}
                            className={`w-20 h-20 rounded-full object-cover border-2 border-white/20 shadow-2xl ${isSpeaking ? 'speaking-avatar-ring' : ''}`}
                        />
                    ) : (
                        <div
                            ref={avatarRef}
                            className={`w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold text-white shadow-2xl border border-white/10 ${isSpeaking ? 'speaking-avatar-ring' : ''}`}
                            style={{ background: avatarBg }}
                        >
                            {participant?.userName?.charAt(0).toUpperCase() || "U"}
                        </div>
                    )}
                </div>
            )}


            {/* Name Badge */}
            <div className="absolute bottom-3 left-3 bg-black/50 px-3 py-1 rounded text-white text-sm font-medium backdrop-blur-md flex items-center gap-2 z-20">
                <span>{participant?.userName || "User"}</span>
                {participant?.isMuted && <MicOff size={14} className="text-red-400" />}
            </div>

            {/* Hand Raise Indicator */}
            {participant?.isHandRaised && (
                <div className="absolute top-3 left-3 bg-yellow-500 p-1.5 rounded-full text-black shadow animate-pulse z-20">
                    <Hand size={16} />
                </div>
            )}

            {/* Hover Controls */}
            <div className="absolute inset-0 flex items-center justify-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity bg-black/20 z-30">
                <button
                    onClick={(e) => { e.stopPropagation(); onPin && onPin(peerId); }}
                    className="p-3 rounded-full bg-black/60 text-white hover:bg-black/80 hover:scale-110 transition-all backdrop-blur-sm"
                    title={isPinned ? "Unpin" : "Pin"}
                >
                    {isPinned ? <PinOff size={20} /> : <Pin size={20} />}
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); toggleRefFullscreen(containerRef); }}
                    className="p-3 rounded-full bg-black/60 text-white hover:bg-black/80 hover:scale-110 transition-all backdrop-blur-sm"
                    title="Fullscreen"
                >
                    <Maximize2 size={20} />
                </button>
            </div>
        </div>
    );
});



const LocalVideo = React.memo(({ stream, isMuted, isVideoOff, isHandRaised, isSmall, isPinned, onPin, isMain, audioContext, userProfilePhoto, onSpeakerChange, userName }) => {

    const videoRef = useRef(null);
    const containerRef = useRef(null);
    const avatarRef = useRef(null);
    const [, forceUpdate] = useReducer(x => x + 1, 0);

    // Check Audio Activity (Local)
    const isSpeaking = useAudioLevel(stream, audioContext, isMuted, avatarRef, onSpeakerChange, 'local');

    // Trigger re-render when color is extracted for local user's profile photo
    useEffect(() => {
        if (userProfilePhoto && !colorCache.has(userProfilePhoto)) {
            extractDominantColor(userProfilePhoto).then(() => {
                forceUpdate(); // Re-render when color is extracted
            });
        }
    }, [userProfilePhoto]);

    useEffect(() => {
        if (videoRef.current && stream) videoRef.current.srcObject = stream;
    }, [stream]);

    // Gradient — pass userName for hash fallback, and profilePhoto separately for real color
    const { background: tileGradient, avatarBg } = getUserGradient(
        userName || 'You',
        userProfilePhoto // Pass profile photo separately
    );

    const hasVideo = stream && stream.getVideoTracks()[0]?.enabled && !isVideoOff;

    return (
        <div
            ref={containerRef}
            className="absolute inset-0 w-full h-full group transition-all duration-200"
            style={{ background: tileGradient }}
        >
            <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full transform scale-x-[-1] ${!hasVideo ? 'hidden' : ''}`}
                style={{ objectFit: isMain ? "contain" : "cover" }}
            />

            {/* Speaking Indicator Overlay (Local Camera ON) */}
            {isSpeaking && hasVideo && (
                <div className="absolute inset-0 z-10 pointer-events-none speaking-video-ring rounded-xl"></div>
            )}

            {!hasVideo && (
                <div className="absolute inset-0 flex items-center justify-center">
                    {userProfilePhoto ? (
                        <img
                            ref={avatarRef}
                            src={userProfilePhoto}
                            alt="You"
                            className={`w-20 h-20 rounded-full object-cover border-2 border-white/20 shadow-2xl ${isSpeaking ? 'speaking-avatar-ring' : ''}`}
                        />
                    ) : (
                        <div
                            ref={avatarRef}
                            className={`w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold text-white shadow-2xl border border-white/10 ${isSpeaking ? 'speaking-avatar-ring' : ''}`}
                            style={{ background: avatarBg }}
                        >
                            You
                        </div>
                    )}
                </div>
            )}


            <div className="absolute bottom-3 left-3 bg-black/50 px-3 py-1 rounded text-white text-sm font-medium backdrop-blur-md flex items-center gap-2 z-20">
                <span>You</span>
                {isMuted && <MicOff size={14} className="text-red-400" />}
            </div>

            {isHandRaised && (
                <div className="absolute top-3 left-3 bg-yellow-500 p-1.5 rounded-full text-black shadow animate-pulse z-20">
                    <Hand size={16} />
                </div>
            )}

            <div className="absolute inset-0 flex items-center justify-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity bg-black/20 z-30">
                <button
                    onClick={(e) => { e.stopPropagation(); onPin && onPin('local'); }}
                    className="p-3 rounded-full bg-black/60 text-white hover:bg-black/80 hover:scale-110 transition-all backdrop-blur-sm"
                    title={isPinned ? "Unpin" : "Pin"}
                >
                    {isPinned ? <PinOff size={20} /> : <Pin size={20} />}
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); toggleRefFullscreen(containerRef); }}
                    className="p-3 rounded-full bg-black/60 text-white hover:bg-black/80 hover:scale-110 transition-all backdrop-blur-sm"
                    title="Fullscreen"
                >
                    <Maximize2 size={20} />
                </button>
            </div>
        </div>
    );
});

/**
 * LocalVideoReference — screen share viewer.
 *
 * Fullscreen is handled HERE, not in the parent, by making only the <video>
 * element itself fullscreen. This prevents:
 *   - CSS hover transitions on overlay buttons from being captured by the
 *     screen share feed, which caused the infinite mirror / shake loop.
 *   - React state re-renders triggered by fullscreenchange → resize → grid
 *     recalculation loops.
 *
 * We track fullscreen state with a plain ref + DOM event, NOT React state,
 * so no re-render occurs on enter/exit fullscreen.
 */
const LocalVideoReference = React.memo(({ videoStream, isFit }) => {
    const videoRef = useRef(null);
    const btnRef = useRef(null);
    // Use a ref (not state) so fullscreenchange never triggers a re-render
    const isFullscreenRef = useRef(false);

    // Attach stream once — only changes when the stream object itself changes
    useEffect(() => {
        if (videoRef.current && videoStream) {
            videoRef.current.srcObject = videoStream;
        }
    }, [videoStream]);

    // Track fullscreen state via DOM event, update button icon via direct DOM
    // manipulation — zero React re-renders on fullscreen change
    useEffect(() => {
        const handleFsChange = () => {
            const inFs = !!(
                document.fullscreenElement ||
                document.webkitFullscreenElement ||
                document.mozFullScreenElement ||
                document.msFullscreenElement
            );
            isFullscreenRef.current = inFs;

            // Update the button icon directly in the DOM — no setState, no re-render
            if (btnRef.current) {
                btnRef.current.title = inFs ? 'Exit Fullscreen' : 'Fullscreen';
                btnRef.current.innerHTML = inFs
                    ? '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="10" y1="14" x2="3" y2="21"/><line x1="21" y1="3" x2="14" y2="10"/></svg>'
                    : '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
            }
        };

        document.addEventListener('fullscreenchange', handleFsChange);
        document.addEventListener('webkitfullscreenchange', handleFsChange);
        document.addEventListener('mozfullscreenchange', handleFsChange);
        document.addEventListener('MSFullscreenChange', handleFsChange);

        return () => {
            document.removeEventListener('fullscreenchange', handleFsChange);
            document.removeEventListener('webkitfullscreenchange', handleFsChange);
            document.removeEventListener('mozfullscreenchange', handleFsChange);
            document.removeEventListener('MSFullscreenChange', handleFsChange);
        };
    }, []);

    const handleFullscreenClick = useCallback((e) => {
        e.stopPropagation();
        try {
            if (!isFullscreenRef.current) {
                // ✅ Make ONLY the <video> element fullscreen — no overlay UI, no hover CSS
                const el = videoRef.current;
                if (!el) return;
                if (el.requestFullscreen) el.requestFullscreen();
                else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
                else if (el.mozRequestFullScreen) el.mozRequestFullScreen();
                else if (el.msRequestFullscreen) el.msRequestFullscreen();
            } else {
                if (document.exitFullscreen) document.exitFullscreen();
                else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
                else if (document.mozCancelFullScreen) document.mozCancelFullScreen();
                else if (document.msExitFullscreen) document.msExitFullscreen();
            }
        } catch (err) {
            console.error('Fullscreen error:', err);
        }
    }, []);

    return (
        <div
            className="lvr-container w-full h-full flex items-center justify-center bg-black relative"
            style={{ overflow: 'hidden' }}
        >
            <video
                ref={videoRef}
                autoPlay
                playsInline
                className={`w-full h-full ${isFit ? 'object-contain' : 'object-cover'}`}
                style={{
                    /* Prevent the video element itself from being captured
                       in a recursive mirror when sharing the browser window */
                    isolation: 'isolate',
                }}
            />

            {/* Fullscreen button — no CSS transition so it can't oscillate in the screen share capture */}
            <button
                ref={btnRef}
                onClick={handleFullscreenClick}
                title="Fullscreen"
                className="lvr-fs-btn"
                style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    padding: '8px',
                    borderRadius: '50%',
                    background: 'rgba(0,0,0,0.55)',
                    color: 'white',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 50,
                    opacity: 0,
                    pointerEvents: 'none',
                }}
            >
                {/* Icon injected by handleFsChange via DOM manipulation */}
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" />
                    <line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" />
                </svg>
            </button>

            {/* Hover overlay — uses CSS :hover on the PARENT, not JS event, to show the button.   */}
            {/* We use a style tag trick: when the container is hovered, show the button.          */}
            {/* This avoids repeated React state changes that would cause re-renders.              */}
            <style>{`
                .lvr-container:hover .lvr-fs-btn {
                    opacity: 1 !important;
                    pointer-events: auto !important;
                }
            `}</style>
        </div>
    );
});

