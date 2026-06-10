import { useEffect, useState, useRef } from "react";
import axios from "axios";
import { useAuth } from "../../context/AuthContext";
import { io } from "socket.io-client"; // Import Socket

export default function AttendanceMonitor() {
    const { user } = useAuth();
    const [settings, setSettings] = useState(null);
    const [modal, setModal] = useState({ open: false, reason: "" });

    // Refs
    const lastActivityRef = useRef(Date.now());
    const intervalRef = useRef(null);
    const audioRef = useRef(new Audio('/sound/popup.mp3'));
    const socketRef = useRef(null); // Socket Ref

    // Listen for Server Forced Logout (System Idle)
    useEffect(() => {
        if (!user) return;

        // Establish Socket Connection for this monitoring component
        // Using same connection params as main app to ensure correct room joining
        const socket = io("/", {
            query: {
                id: user.id || user.employee_id,
                role: user.role,
                // Email might be needed for room joining in some legacy logic, mainly ID is used for 'emp_{id}'
                email: user.email
            }
        });
        socketRef.current = socket;

        socket.on("connect", () => {
            console.log("AttendanceMonitor Socket Connected");
        });

        socket.on("force-logout", async (data) => {
            console.log("Force Logout Triggered:", data);

            // Trigger Modal
            setModal({ open: true, reason: data.reason || "System Idle Limit Exceeded" });

            // Play Sound
            try {
                audioRef.current.currentTime = 0;
                await audioRef.current.play();
            } catch (e) {
                console.error("Audio play blocked", e);
            }
        });

        return () => {
            socket.disconnect();
        };
    }, [user]);

    // Fix: Preload & Unlock Audio Context for Background Playback
    useEffect(() => {
        // ... existing audio unlock logic ...
        const audio = audioRef.current;
        audio.preload = "auto";

        const unlockAudio = () => {
            const playPromise = audio.play();
            if (playPromise !== undefined) {
                playPromise.then(() => {
                    audio.pause();
                    audio.currentTime = 0;
                }).catch(() => { });
            }
            window.removeEventListener('click', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };

        window.addEventListener('click', unlockAudio);
        window.addEventListener('keydown', unlockAudio);

        return () => {
            window.removeEventListener('click', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };
    }, []);

    // Load Settings
    useEffect(() => {
        if (!user) return;
        const fetchSettings = async () => {
            try {
                const token = user.token || JSON.parse(localStorage.getItem("workflow_user") || "{}").token;
                if (!token) return;

                const res = await axios.get("/api/company-settings", {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setSettings(res.data);
            } catch (err) {
                console.error("Failed to load attendance settings", err);
            }
        };
        fetchSettings();
    }, [user]);

    // Activity Listeners (Cross-Tab Sync)
    useEffect(() => {
        if (!user) return; // Wait for user

        const getStorageKey = () => `attendance_last_activity_${user.id || user.employee_id}`;

        const updateActivity = () => {
            const now = Date.now();
            lastActivityRef.current = now;
            localStorage.setItem(getStorageKey(), now.toString());
        };

        // Initialize immediately to prevent stale data causing logout
        updateActivity();

        // Listen for updates from other tabs
        const handleStorageChange = (e) => {
            if (e.key === getStorageKey()) {
                lastActivityRef.current = parseInt(e.newValue, 10);
            }
        };

        window.addEventListener("mousemove", updateActivity);
        window.addEventListener("keydown", updateActivity);
        window.addEventListener("click", updateActivity);
        window.addEventListener("scroll", updateActivity);
        window.addEventListener("storage", handleStorageChange);

        return () => {
            window.removeEventListener("mousemove", updateActivity);
            window.removeEventListener("keydown", updateActivity);
            window.removeEventListener("click", updateActivity);
            window.removeEventListener("scroll", updateActivity);
            window.removeEventListener("storage", handleStorageChange);
        };
    }, [user]);

    // Monitor Loop
    useEffect(() => {
        if (!settings || !user) return;
        
        const format12h = (timeStr) => {
            if (!timeStr) return "";
            const [hStr, mStr] = timeStr.split(":");
            let h = parseInt(hStr, 10);
            const ampm = h >= 12 ? "PM" : "AM";
            h = h % 12;
            h = h ? h : 12;
            return `${h}:${mStr} ${ampm}`;
        };

        const checkAttendance = async () => {
            // Check if modal is already open to prevent double trigger
            if (modal.open) return;

            const now = Date.now();
            const date = new Date();
            const currentTimeStr = date.toTimeString().slice(0, 5); // HH:MM

            // 1. CHECk IDLE - REMOVED (Handled by Desktop Agent at System Level)
            /* 
            const storageKey = `attendance_last_activity_${user.id || user.employee_id}`;
            const lastStored = localStorage.getItem(storageKey);
            const lastActivityTime = lastStored ? parseInt(lastStored, 10) : lastActivityRef.current;

            const idleTimeMs = now - lastActivityTime;
            const idleLimitMs = (settings.idle_timeout_minutes || 15) * 60 * 1000;

            if (idleTimeMs > idleLimitMs) {
                await attemptAutoLogout(`Idle for ${settings.idle_timeout_minutes} mins`);
                lastActivityRef.current = Date.now();
                localStorage.setItem(storageKey, Date.now().toString());
            } 
            */

            // 2. CHECK BREAKS
            const breaks = [
                { name: "Morning Break", start: settings.morning_break_start, end: settings.morning_break_end },
                { name: "Lunch Break", start: settings.lunch_break_start, end: settings.lunch_break_end },
                { name: "Evening Break", start: settings.evening_break_start, end: settings.evening_break_end },
            ];

            for (const b of breaks) {
                if (b.start && currentTimeStr === b.start.slice(0, 5)) {
                    const storageKey = `break_trigger_${date.toDateString()}_${b.name}`;
                    if (!sessionStorage.getItem(storageKey)) {
                        const success = await attemptAutoLogout(`${b.name} (${format12h(b.start)} - ${format12h(b.end)})`);
                        if (success) {
                            sessionStorage.setItem(storageKey, "true");
                        }
                    }
                }
            }
        };

        const attemptAutoLogout = async (reason) => {
            try {
                const token = user.token || JSON.parse(localStorage.getItem("workflow_user") || "{}").token;
                const statusRes = await axios.get("/api/time/status", {
                    headers: { Authorization: `Bearer ${token}` }
                });

                if (statusRes.data.clockedIn) {
                    await axios.post("/api/time/logout", { reason }, { // Pass reason
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    // Trigger Modal & Sound
                    setModal({ open: true, reason });
                    try {
                        // Force reset to ensure it plays from start
                        audioRef.current.currentTime = 0;
                        await audioRef.current.play();
                    } catch (e) {
                        console.error("Audio play blocked", e);
                    }
                    return true;
                }
            } catch (err) {
                console.error("Auto-logout check failed", err);
            }
            return false;
        };

        // Use Web Worker for background-resilient timing (prevents throttling)
        const blob = new Blob([`
            let interval;
            self.onmessage = (e) => {
                if (e.data === 'start') {
                    interval = setInterval(() => self.postMessage('tick'), 10000);
                } else if (e.data === 'stop') {
                    clearInterval(interval);
                }
            };
        `], { type: 'application/javascript' });

        const worker = new Worker(URL.createObjectURL(blob));
        intervalRef.current = worker; // Store worker in ref for cleanup reference if needed

        worker.onmessage = () => {
            checkAttendance();
        };

        worker.postMessage('start');

        return () => {
            worker.postMessage('stop');
            worker.terminate();
        };
    }, [settings, user, modal.open]); // Added modal.open to dependencies to respect the guard

    const handleClose = () => {
        setModal({ open: false, reason: "" });
        window.location.reload();
    };

    if (!modal.open) return null;

    // --- RENDER MODAL ---
    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 transform scale-100 animate-in zoom-in-95 duration-200 border border-gray-100">

                {/* Header */}
                <div className="flex flex-col items-center mb-4 text-center">
                    <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-3">
                        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="12" y1="8" x2="12" y2="12"></line>
                            <line x1="12" y1="16" x2="12.01" y2="16"></line>
                        </svg>
                    </div>
                    <h2 className="text-xl font-bold text-gray-800">Auto Clock-Out</h2>
                </div>

                {/* Body */}
                <div className="text-center space-y-3 mb-8">
                    <p className="text-gray-600 text-sm">
                        <span className="font-semibold text-gray-800">{user?.name || user?.employee_name || "User"}</span>,
                        you have been automatically clocked out.
                    </p>

                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                        <p className="text-xs text-gray-500 uppercase font-semibold">Reason</p>
                        <p className="text-gray-800 font-medium">{modal.reason}</p>
                    </div>

                    <p className="text-sm text-gray-500">
                        Please clock in again to resume your session.
                    </p>
                </div>

                {/* Footer */}
                <button
                    onClick={handleClose}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition shadow-lg shadow-indigo-200"
                >
                    OK, Got it
                </button>
            </div>
        </div>
    );
}
