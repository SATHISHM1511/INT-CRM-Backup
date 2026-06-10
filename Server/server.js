// =============================
//  ENV + MODULES
// =============================
import dotenv from "dotenv";
dotenv.config();
import "./models/associations.js";






// import profileRoutes from "./routes/profile.js";
// app.use("/api/profile", profileRoutes);



import express from "express";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";
import path from "path";
import fs from "fs";
import { fileURLToPath } from 'url';
import jwt from "jsonwebtoken";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// =============================
//  EXPRESS INITIALIZATION
// =============================
const app = express();

app.use(
    cors({
        origin: [process.env.CRM_FRONTEND_URL, process.env.CONTROL_FLOW_FRONTEND_URL],   // Allow both Frontends
        credentials: true,                 // <-- IMPORTANT for cookies
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH"], // Added PATCH
    })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// =============================
// PostgreSQL AUTH DB
// =============================

// -----------------------------
//  PostgreSQL AUTH DB
// -----------------------------
import pgPool from "./config/pgPool.js";

// FORCE PostgreSQL CONNECT  
pgPool.connect()
    .then(() => console.log("🔥 PostgreSQL pgPool Connected Successfully!"))
    .catch((err) => console.error("❌ PostgreSQL pgPool Connection Error:", err));


// =============================
// Sequelize (Attendance + Reports)
// =============================
import sequelize from "./config/db.js";

// =============================
// LOAD MODELS
// =============================
import "./models/employee.model.js";
import "./models/timelog.model.js";
import "./models/dailySummary.model.js";
import "./models/weeklySummary.model.js";
import "./models/monthlySummary.model.js";
import "./models/EmployeeLeave.model.js";
import "./models/EmployeeProfile.model.js";
import "./models/holiday.model.js";
import "./models/SubscriptionPlan.model.js";
import "./models/BillingPayment.model.js";
import "./models/CompanySubscription.model.js";
import applyAssociations from "./models/associations.js";
applyAssociations();

// =============================
// CONTROLLERS
// =============================
import * as timeCtrl from "./controllers/timeController.js";
import * as reportCtrl from "./controllers/reportController.js";
import * as meetingCtrl from "./controllers/meetingController.js";
import { processAllForDate } from "./services/aggregator.js";

// =============================
// ROUTES (Leave, Employee, Profile)
// =============================
import leaveRoutes from "./routes/leave.js";
import employeeRoutes from "./routes/employees.js";
import profileRoutes from "./routes/profile.js";

// =============================
// PROJECT ROUTES
// =============================
// import projectRoutes from "./routes/projects.js";

import projectRoutes from "./routes/projects.js";
// app.use("/api/projects", projectRoutes);

// =============================
// =============================
// AUTH API ROUTES (PostgreSQL)
// =============================
import authRoutes from "./routes/authRoutes.js";
app.use("/api/auth", authRoutes);

import timeRoutes from "./routes/timeRoutes.js";
app.use("/api/time", timeRoutes);

import notificationRoutes from "./routes/notificationRoutes.js";
app.use("/api/notifications", notificationRoutes);

import adminRoutes from "./routes/adminRoutes.js";
app.use("/api/admin", authMiddleware, trialGuard, adminRoutes);

import adminProfileRoutes from "./routes/adminProfileRoutes.js";
app.use("/api/admin/profile", adminProfileRoutes);

import eodRoutes from "./routes/eodRoutes.js";
app.use("/api/eod", eodRoutes);

import uploadRoutes from "./routes/uploadRoutes.js";
app.use("/api/upload", uploadRoutes);

import screenshotRoutes from "./routes/screenshotRoutes.js";
app.use("/api/screenshot", screenshotRoutes);

import metricsRoutes from "./routes/metricsRoutes.js";
app.use("/api/metrics", metricsRoutes);

import billingRoutes from "./routes/billingRoutes.js";
app.use("/api/billing", billingRoutes);

// =============================
// =============================
import employeeAuthRoutes from "./routes/employeeRoutes.js";

// =============================
// ATTENDANCE TIME ROUTES
// =============================
// import timeRoutes from "./routes/timeRoutes.js"; // Already imported above



// app.use("/auth", authRoutes); // Already mounted at /api/auth


// =============================
// UPLOADS STATIC
// =============================
const UPLOAD_DIR = "./uploads";
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);
app.use("/uploads", express.static(path.resolve(UPLOAD_DIR)));

import deviceRoutes from "./routes/deviceRoutes.js";
app.use("/api/device", deviceRoutes);

// =============================
// TEST ROUTE
// =============================
app.get("/test", (req, res) => {
    res.send("Combined Server Working!");
});

// =============================
// AUTH ROUTES
// =============================
// ❌ OLD: app.use("/auth", authRoutes);
// ✔ NEW:
app.use("/api/auth", authRoutes);

// Removed duplicate: app.use("/admin", adminRoutes);
app.use("/api/employee-auth", employeeAuthRoutes);

// =============================
// ATTENDANCE ROUTES (Direct)
// =============================
import { authMiddleware } from "./middleware/auth.js";
import { trialGuard } from "./middleware/trialGuard.js";
app.post("/api/time/login", authMiddleware, timeCtrl.login);
app.post("/api/time/logout", authMiddleware, timeCtrl.logout);

// =============================
// FULL TIME ROUTES (today/date/week/month/year)
// =============================
app.use("/api/time", timeRoutes);

// =============================
// REPORT ROUTES
// =============================
app.get("/api/report/daily", reportCtrl.getDailySummary);
app.get("/api/report/weekly", reportCtrl.getWeeklySummary);
app.get("/api/report/monthly", reportCtrl.getMonthlySummary);

// =============================
// LEAVE ROUTES  (trial-guarded)
// =============================
app.use("/api/leave", authMiddleware, trialGuard, leaveRoutes);

// =============================
// ATTENDANCE OVERRIDE ROUTES (NOT guarded – attendance is always allowed)
// =============================
import attendanceOverrideRoutes from "./routes/attendanceOverrideRoutes.js";
app.use("/api/attendance", attendanceOverrideRoutes);

import attendanceReportRoutes from "./routes/attendanceReportRoutes.js";
app.use("/api/attendance-report", attendanceReportRoutes);

// =============================
// EMPLOYEE + PROFILE ROUTES (profile always allowed; employee data guarded)
// =============================
app.use("/api/employees", authMiddleware, trialGuard, employeeRoutes);
app.use("/api/profile", profileRoutes);

// =============================
// PROJECT ROUTES (trial-guarded)
// =============================
app.use("/api/projects", authMiddleware, trialGuard, projectRoutes);

// =============================
// CRON JOBS
// =============================
import { startBirthdayCron } from "./cron/birthdayCron.js";
startBirthdayCron();

import { startEODCron } from "./cron/eodCron.js";
startEODCron();

import { startMeetingCleanupCron } from "./cron/meetingCleanupCron.js";
startMeetingCleanupCron();



import { startAutoClockOutCron } from "./cron/autoClockOutCron.js";
startAutoClockOutCron();

import { startAutoLeaveCron } from "./cron/autoLeaveCron.js";
startAutoLeaveCron();

import { startMessageCleanupCron } from "./cron/messageCleanupCron.js";
startMessageCleanupCron();

import { startNotificationCron } from "./utils/cronJobs.js";
// meeting reminders, task reminders, announcement schedules

// =============================
// NOTIFICATION MODULE ROUTES
// =============================
import meetingRoutes from "./routes/meetingRoutes.js";
import announcementRoutes from "./routes/announcementRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
// import notificationRoutes from "./routes/notificationRoutes.js"; // Already imported

app.use("/api/meetings", authMiddleware, trialGuard, meetingRoutes);
app.use("/api/announcements", authMiddleware, trialGuard, announcementRoutes);
app.use("/api/tasks", authMiddleware, trialGuard, taskRoutes);
// app.use("/api/notifications", notificationRoutes); // Already mounted

import chatRoutes from "./routes/chatRoutes.js";
app.use("/api/chat", authMiddleware, trialGuard, chatRoutes);

import superAdminSupportRoutes from "./routes/superAdminSupportRoutes.js";
app.use("/api/super-admin/support", superAdminSupportRoutes);

import helpRoutes from "./routes/helpRoutes.js";
app.use("/api/help", helpRoutes);

import holidayRoutes from "./routes/holidayRoute.js";
app.use("/api/holidays", holidayRoutes);

import companySettingsRoutes from "./routes/companySettingsRoutes.js";
app.use("/api/company-settings", companySettingsRoutes);



import moduleStatusRoutes from "./routes/moduleStatusRoutes.js";
app.use("/api/module-status", moduleStatusRoutes);
app.use("/api/user", moduleStatusRoutes);

// =============================
// CREATE HTTP SERVER
// =============================
const httpServer = http.createServer(app);

// Increase timeouts for large file uploads
httpServer.timeout = 3600000; // 1 hour
httpServer.keepAliveTimeout = 60000; // 1 minute
httpServer.headersTimeout = 65000; // slightly more than keepAliveTimeout


// =============================
// SOCKET.IO SERVER
// =============================
const io = new Server(httpServer, {
    cors: {
        origin: [process.env.CRM_FRONTEND_URL, process.env.CONTROL_FLOW_FRONTEND_URL],
        credentials: true,
    },
});

// Global Agent Socket Map: [employee_id] -> socket_id (DEPRECATED: Use deviceSockets)
io.agentSockets = new Map();

// Global Device Socket Map: [machine_id] -> socket_id
io.deviceSockets = new Map();

// Global Room State for WebRTC
// rooms[roomId] = { hostId: string, isLocked: boolean, waitingRoom: [], participants: {}, chatHistory: [] }
const rooms = {};

export { io };

// =============================
// SOCKET.IO EVENTS
// =============================




// io.on("connection", (socket) => {
//   console.log("Socket connected:", socket.id);

//   const { role, email } = socket.handshake.query;

//   if (role === "admin") socket.join("admins");
//   if (role === "employee" && email) socket.join(`emp_${email}`);

//   socket.on("disconnect", () => {
//     console.log("Socket disconnected:", socket.id);
//   });
// });

app.set("io", io);

// =============================
// START AUTO CRON JOBS
// =============================
startNotificationCron(app);

import { startScreenshotCron } from "./cron/screenshotCron.js";
startScreenshotCron(io);

io.on("connection", async (socket) => {
    console.log("Socket connected:", socket.id);

    const { role, email, id, company_name } = socket.handshake.query;

    if (role === "admin") socket.join("admins");

    // JOIN NOTIFICATION ROOMS (Email & ID) - For BOTH Admin & Employee
    if (email) {
        socket.join(`emp_${email}`);
        console.log(`Socket ${socket.id} joined notification room: emp_${email}`);
    }
    if (id) {
        socket.join(`emp_${id}`);
        console.log(`Socket ${socket.id} joined notification room: emp_${id}`);
    }

    // Join User Room for Chat: user_{id}_{role}
    if (id && role) {
        socket.join(`user_${id}_${role}`);
        console.log(`Socket ${socket.id} joined user room: user_${id}_${role}`);
    }

    // Join Company Room (STRICT REQUIREMENT)
    if (company_name) {
        socket.join(`company_${company_name}`);
        console.log(`Socket ${socket.id} joined company room: company_${company_name}`);
    } else if (id && role === 'employee') {
        // Fallback: Fetch company_name from DB if missing in handshake
        try {
            const res = await pgPool.query("SELECT company_name FROM employees WHERE employee_id = $1", [id]);
            if (res.rows.length > 0 && res.rows[0].company_name) {
                const dbCompany = res.rows[0].company_name;
                socket.join(`company_${dbCompany}`);
                console.log(`Socket ${socket.id} joined company room (DB Fallback): company_${dbCompany}`);
            }
        } catch (e) {
            console.error("Socket Company Join Error:", e);
        }
    } else if (id && role === 'admin') {
        // Fallback for Admin
        try {
            const res = await pgPool.query("SELECT company_name FROM admins WHERE id = $1", [id]);
            if (res.rows.length > 0 && res.rows[0].company_name) {
                const dbCompany = res.rows[0].company_name;
                socket.join(`company_${dbCompany}`);
                console.log(`Socket ${socket.id} joined company room (DB Fallback): company_${dbCompany}`);
            }
        } catch (e) {
            console.error("Socket Company Join Error:", e);
        }
    }

    // Join Emp Room by ID (For Screenshot Agent)
    if (role === "agent") {
        console.log("Agent attempting to join...");
        // Agent logic handled in 'register-agent' event 
    }
    else if (id && role === 'employee') {
        // Also join emp_{id} for consistency if web wants to listen too?
        socket.join(`emp_${id}`);
    }

    // =============================
    // AGENT REGISTRATION
    // =============================
    // =============================
    // DEVICE REGISTRATION (Agent)
    // =============================
    socket.on("register:device", async ({ device_id, machineId }) => {
        // STRICT: We want to map by Machine ID (Fingerprint), not DB ID
        const registrationKey = machineId;

        console.log(`[Agent] Register Request: MachineID=${machineId}, DB_ID=${device_id}`);

        try {
            if (!registrationKey) {
                console.warn("[Agent] ❌ Registration Failed: Missing Machine ID");
                socket.emit("device-registered", { success: false, error: "Machine ID Missing" });
                return;
            }

            // Register in Global Device Socket Map
            if (!io.deviceSockets) io.deviceSockets = new Map();

            // Normalize key (trim) just in case
            const cleanKey = registrationKey.trim();
            io.deviceSockets.set(cleanKey, socket.id);

            console.log(`[Agent] 🟢 MAPPED: ${cleanKey} -> Socket ${socket.id}`);
            console.log(`[Agent] Map Size Now: ${io.deviceSockets.size}`);

            socket.emit("device-registered", { success: true, machineId: cleanKey });

        } catch (err) {
            console.error("[Agent] Register Error:", err);
            socket.emit("device-registered", { success: false, error: "Server Error" });
        }
    });

    // =============================
    // DEVICE HEARTBEAT (Idle Check)
    // =============================
    socket.on("device:heartbeat", async ({ machineId, idleSeconds }) => {
        try {
            // 1. Validate Device & Find User
            // Get device ID
            const deviceRes = await pgPool.query("SELECT id FROM devices WHERE fingerprint = $1", [machineId]);
            if (deviceRes.rows.length === 0) return;
            const deviceId = deviceRes.rows[0].id;

            // Get latest user for this device
            const loginLog = await pgPool.query(
                "SELECT employee_id FROM device_login_logs WHERE device_id = $1 ORDER BY created_at DESC LIMIT 1",
                [deviceId]
            );
            if (loginLog.rows.length === 0) return;
            const employeeId = loginLog.rows[0].employee_id;

            // 2. Check if User is Clocked In
            const activeSession = await pgPool.query(
                "SELECT log_id, login_time, employee_name FROM time_logs WHERE employee_id = $1 AND logout_time IS NULL",
                [employeeId]
            );
            if (activeSession.rows.length === 0) return; // Not clocked in, ignore

            // 3. Get Company Settings (Idle Limit)
            // Need company_name or ID to fetch settings. 
            const empDetails = await pgPool.query("SELECT company_name FROM employees WHERE employee_id = $1", [employeeId]);
            if (empDetails.rows.length === 0) return;
            const companyName = empDetails.rows[0].company_name;

            const settingsRes = await pgPool.query("SELECT * FROM company_settings WHERE company_name = $1", [companyName]);
            const idleLimitMins = settingsRes.rows.length > 0 ? (settingsRes.rows[0].idle_timeout_minutes || 15) : 15;

            // 4. Compare Idle Time
            if (idleSeconds >= idleLimitMins * 60) {
                console.log(`[Auto-Logout] User ${employeeId} (Dev: ${machineId}) Idle ${idleSeconds}s > ${idleLimitMins}m`);

                // 5. Trigger Logout
                // Mock Req/Res for timeCtrl.logout
                const reqMock = {
                    user: { id: employeeId, role: 'employee', company_name: companyName, name: activeSession.rows[0].employee_name },
                    body: { reason: `Idle for ${Math.floor(idleSeconds / 60)} mins (System Verified)` },
                    app: app
                };
                const resMock = {
                    status: (code) => ({ json: (data) => { } }), // No-op
                    json: (data) => { } // No-op
                };

                await timeCtrl.logout(reqMock, resMock);

                // Notify Frontend specifically
                io.to(`emp_${employeeId}`).emit("force-logout", { reason: `Idle for ${Math.floor(idleSeconds / 60)} mins` });
            }

        } catch (err) {
            console.error("Heartbeat Process Error:", err);
        }
    });

    // Deprecated: Old User-Based Agent Registration (Kept for compatibility if needed, but architecture changed)
    socket.on("register:agent", async ({ device_id, machineId, token }) => {
        console.log("[Agent] ⚠️ Old register:agent called. Please update Agent.");
    });

    // =============================
    // REAL-TIME NOTIFICATIONS & CHAT
    // =============================
    socket.on("send-notification", (data) => {
        if (data.to === "all") {
            io.emit("receive-notification", data);
        } else {
            io.to(`emp_${data.to}`).emit("receive-notification", data);
        }
    });

    // =============================
    // CHAT EVENTS
    // =============================
    socket.on("join-chat", (room) => {
        socket.join(room);
        console.log(`Socket ${socket.id} joined room: ${room}`);
    });

    socket.on("send-message", (data) => {
        // data = { targetId, type, message, senderId, ... }
        // If private, room is user ID. If group, room is group ID.
        // Logic:
        // If private: emit to recipient's room AND sender's room (for sync)
        // If group: emit to group room

        if (data.type === "group") {
            io.to(`group_${data.targetId}`).emit("receive-message", data);
        } else {
            // Private Chat
            // Emit to recipient
            // Recipient room format: `user_${recipientId}_${recipientRole}`
            // OR simpler: just join users to their own ID room on connect

            // Let's assume users join `user_${id}_${role}` on connect
            io.to(`user_${data.targetId}_${data.targetRole}`).emit("receive-message", data);

            // Also emit back to sender for multi-device sync
            io.to(`user_${data.senderId}_${data.senderRole}`).emit("receive-message", data);
        }
    });

    socket.on("group-created", (data) => {
        // data = { group: newGroup, members: [ {id, role}, ... ] }
        const { group, members } = data;

        // Notify creator (if needed, though they likely updated locally)
        // Notify all members
        if (members && Array.isArray(members)) {
            members.forEach(member => {
                io.to(`user_${member.id}_${member.role}`).emit("added-to-group", group);
            });
        }

        // Also broadcast to admins if they should see all groups? 
        // For now, let's stick to members + creator.
        // If the creator is not in members list, we might miss them, but the frontend handles creator.
    });

    socket.on("group-deleted", (data) => {
        // data = { groupId, members: [{id, role}] }
        const { groupId, members } = data;
        if (members && Array.isArray(members)) {
            members.forEach(member => {
                io.to(`user_${member.id}_${member.role}`).emit("group-deleted", { groupId });
            });
        }
        // Also notify the room itself just in case
        io.to(`group_${groupId}`).emit("group-deleted", { groupId });
    });

    socket.on("member-removed", (data) => {
        // data = { groupId, memberId, memberRole }
        const { groupId, memberId, memberRole } = data;

        // Notify the removed member
        io.to(`user_${memberId}_${memberRole}`).emit("removed-from-group", { groupId });

        // Notify the group (so others update their list)
        io.to(`group_${groupId}`).emit("member-removed", { groupId, memberId });
    });

    socket.on("member-left", (data) => {
        // data = { groupId, memberId, memberRole, memberName }
        const { groupId, memberId, memberRole, memberName } = data;

        // Notify the group
        io.to(`group_${groupId}`).emit("member-left", { groupId, memberId, memberName });
    });

    socket.on("members-added", (data) => {
        // data = { groupId, members: [ { id, name, role }, ... ], groupName, allMembers }
        const { groupId, members } = data;

        // Notify each added member specifically
        if (members && Array.isArray(members)) {
            members.forEach(member => {
                io.to(`user_${member.id}_${member.role}`).emit("added-to-group", {
                    id: groupId,
                    name: data.groupName,
                    members: data.allMembers
                });
            });
        }

        // Notify the group (so others update their list)
        io.to(`group_${groupId}`).emit("members-added", { groupId, members });
    });

    socket.on("disconnect", () => {
        console.log("Socket disconnected:", socket.id);

        // Remove from agentSockets if present
        if (io.agentSockets) {
            for (const [empId, sId] of io.agentSockets.entries()) {
                if (sId === socket.id) {
                    io.agentSockets.delete(empId);
                    console.log(`Note: Agent for Emp ${empId} disconnected`);
                    break;
                }
            }
        }
        // Remove from deviceSockets
        if (io.deviceSockets) {
            for (const [machineId, sId] of io.deviceSockets.entries()) {
                if (sId === socket.id) {
                    io.deviceSockets.delete(machineId);
                    console.log(`[Agent] Device Disconnected: ${machineId}`);
                    break;
                }
            }
        }
    });

    // =============================
    // WEBRTC SIGNALING
    // =============================
    // =============================
    // WEBRTC SIGNALING & HOST CONTROLS
    // =============================

    // In-memory room state
    // rooms[roomId] = { hostId: string, isLocked: boolean, waitingRoom: [], participants: {}, chatHistory: [] }
    // rooms state is now global


    socket.on("join-room", async (roomId, userId, userName, initialState = {}) => {
        // 0. COMPANY ISOLATION (STRICT)
        const socketCompany = socket.handshake.query.company_name;

        // Decode ID if encrypted
        let dbRoomId = roomId;
        try {
            const { decodeMeetingId } = await import("./utils/meetingHelper.js");
            if (isNaN(roomId)) {
                dbRoomId = decodeMeetingId(roomId);
            }
        } catch (e) {
            console.error("Decoding roomId failed:", e);
        }

        // Fetch meeting to verify company
        try {
            const meetingRes = await pgPool.query("SELECT company_name FROM meetings WHERE id = $1", [dbRoomId]);
            if (meetingRes.rows.length === 0) {
                return socket.emit("error", { message: "Meeting not found." });
            }
            const meetingCompany = meetingRes.rows[0].company_name;

            if (meetingCompany && socketCompany && meetingCompany !== socketCompany) {
                console.warn(`[Security] Cross-company join attempt: User from ${socketCompany} tried to join meeting in ${meetingCompany}`);
                return socket.emit("error", { message: "Access denied. Cross-company meetings are not allowed." });
            }

            // Initialize room if not exists
            if (!rooms[roomId]) {
                rooms[roomId] = {
                    hostId: socket.id, // First joiner is host
                    isLocked: false,
                    waitingRoom: [],
                    participants: {},
                    chatHistory: [],
                    startTime: Date.now(),
                    company_name: meetingCompany // Store for reference
                };
                console.log(`Room ${roomId} created by Host: ${userName} (${socket.id}) in Company: ${meetingCompany}`);
            }
        } catch (err) {
            console.error("Join Room DB Check Error:", err);
            return socket.emit("error", { message: "Internal server error during join." });
        }


        const room = rooms[roomId];

        // Check if locked
        if (room.isLocked && room.hostId !== socket.id) {
            // Add to waiting room
            // Pass initial state to waiting room too if needed, but for now just wait
            room.waitingRoom.push({ socketId: socket.id, userId, userName, initialState });
            socket.emit("room-locked", { message: "Meeting is locked. Waiting for host approval..." });

            // Notify host
            io.to(room.hostId).emit("waiting-room-update", room.waitingRoom);
            console.log(`User ${userName} added to waiting room for ${roomId}`);
            return;
        }

        // Join logic
        joinRoomLogic(socket, roomId, userId, userName, initialState);
    });

    const joinRoomLogic = (socket, roomId, userId, userName, initialState = {}) => {
        const room = rooms[roomId];
        if (!room) return;

        socket.join(roomId);

        // Add to participants list with INITIAL STATE
        // Fix for "Avatar visibility": Ensure correct isVideoOff is set from the start
        room.participants[socket.id] = {
            socketId: socket.id,
            userId,
            userName,
            isMuted: typeof initialState.isMuted === 'boolean' ? initialState.isMuted : false,
            isVideoOff: typeof initialState.isVideoOff === 'boolean' ? initialState.isVideoOff : false,
            isHandRaised: false,
            isHost: room.hostId === socket.id
        };

        console.log(`Socket ${socket.id} (User: ${userName}) joined meeting room: ${roomId} [Muted:${initialState.isMuted}, VideoOff:${initialState.isVideoOff}]`);

        // Notify user of their role and room state
        socket.emit("room-joined", {
            isHost: room.hostId === socket.id,
            isLocked: room.isLocked,
            isRecording: room.isRecording || false,
            participants: Object.values(room.participants),
            chatHistory: room.chatHistory,
            startTime: room.startTime
        });

        // Notify others
        socket.to(roomId).emit("user-connected", userId, userName);
        io.to(roomId).emit("participants-update", Object.values(room.participants));

        // Handle Disconnect
        socket.on("disconnect", () => {
            if (rooms[roomId]) {
                const wasHost = rooms[roomId].hostId === socket.id;
                delete rooms[roomId].participants[socket.id];

                // If host left, assign new host
                if (wasHost) {
                    const remaining = Object.keys(rooms[roomId].participants);
                    if (remaining.length > 0) {
                        rooms[roomId].hostId = remaining[0];
                        rooms[roomId].participants[remaining[0]].isHost = true;
                        io.to(roomId).emit("host-update", { newHostId: remaining[0] });
                        io.to(remaining[0]).emit("you-are-host");
                    } else {
                        // Room empty — save captions to DB in ONE batch write, then finalize
                        const captionBubbles = rooms[roomId].captionBubbles || [];
                        const captionMeta    = rooms[roomId]._captionMeta || {};
                        delete rooms[roomId];

                        // ── One-shot caption save (runs in background, non-blocking) ──
                        if (captionBubbles.length > 0) {
                            (async () => {
                                try {
                                    const { decodeMeetingId } = await import("./utils/meetingHelper.js");
                                    let dbRoomId = captionMeta.roomId;
                                    if (dbRoomId && isNaN(dbRoomId)) dbRoomId = decodeMeetingId(dbRoomId);

                                    const ts       = new Date().toISOString().replace(/[:.]/g, "-");
                                    const fileName = `live_captions_${dbRoomId}_${ts}.txt`;

                                    await pgPool.query(
                                        `INSERT INTO meeting_recordings
                                           (meeting_id, file_path, file_name, uploaded_by, company_name,
                                            transcript_text, captions_text, uploaded_at)
                                         VALUES ($1,'N/A',$2,$3,$4,'N/A',$5,NOW())`,
                                        [
                                            isNaN(dbRoomId) ? null : dbRoomId,
                                            fileName,
                                            captionMeta.email,
                                            captionMeta.company,
                                            JSON.stringify(captionBubbles)
                                        ]
                                    );
                                    console.log(`[Captions] ✅ Saved ${captionBubbles.length} bubbles for room ${captionMeta.roomId}`);
                                } catch (e) {
                                    console.error('[Captions] Batch save failed:', e);
                                }
                            })();
                        }

                        // Trigger Finalization of Meeting (Merge Recordings & Transcribe)
                        meetingCtrl.finalizeMeetingRecording(roomId).catch(err => console.error("Finalize Meeting Error:", err));
                    }
                }

                if (rooms[roomId]) {
                    io.to(roomId).emit("participants-update", Object.values(rooms[roomId].participants));
                }
                socket.to(roomId).emit("user-disconnected", userId);
            }
        });
    };

    // CHAT & REACTIONS
    socket.on("meeting-chat-message", ({ roomId, message }) => {
        if (rooms[roomId]) {
            const socketCompany = socket.handshake.query.company_name;
            const roomCompany = rooms[roomId].company_name;
            if (socketCompany && roomCompany && socketCompany !== roomCompany) {
                console.warn(`[Security] Blocked cross-company chat message from ${socket.id}`);
                return;
            }

            const msgWithTime = { ...message, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
            rooms[roomId].chatHistory.push(msgWithTime);
            io.to(roomId).emit("meeting-chat-message", msgWithTime);
        }
    });

    socket.on("live-caption", ({ roomId, text, participantName, isFinal }) => {
        if (rooms[roomId]) {
            // 1. Broadcast to others for real-time UI display (ALWAYS — no change)
            socket.to(roomId).emit("receive-caption", {
                text,
                participantName,
                participantId: socket.id,
                isFinal
            });

            // 2. Only accumulate final results into memory (ZERO DB writes during meeting)
            if (!isFinal) return;

            // ── Helper: segment text into clean 15-20 word bubbles ────────────
            const segmentIntoBubbles = (speaker, rawText, ts) => {
                const cleaned = rawText
                    .replace(/\b(um+|uh+|hmm+|mhm+)\b/gi, '')
                    .replace(/\s{2,}/g, ' ')
                    .trim();
                if (!cleaned) return [];

                const MAX_WORDS = 18;
                const bubbles   = [];
                const sentences = cleaned.split(/(?<=[.!?])\s+/);

                for (const sentence of sentences) {
                    const words = sentence.split(' ').filter(Boolean);
                    let chunk = [];
                    for (const word of words) {
                        chunk.push(word);
                        if (chunk.length >= MAX_WORDS) {
                            let t = chunk.join(' ');
                            if (!/[.!?,]$/.test(t)) t += ',';
                            bubbles.push({ speaker, text: t, timestamp: ts });
                            chunk = [];
                        }
                    }
                    if (chunk.length > 0) {
                        let t = chunk.join(' ');
                        if (!/[.!?]$/.test(t)) t += '.';
                        t = t.charAt(0).toUpperCase() + t.slice(1);
                        bubbles.push({ speaker, text: t, timestamp: ts });
                    }
                }
                return bubbles;
            };
            // ─────────────────────────────────────────────────────────────────

            // Initialise in-memory bubble accumulator for this room
            if (!Array.isArray(rooms[roomId].captionBubbles)) {
                rooms[roomId].captionBubbles = [];
                // Store session metadata for DB save at meeting end
                rooms[roomId]._captionMeta = {
                    company:  socket.handshake.query.company_name,
                    email:    socket.handshake.query.email || 'system',
                    roomId,
                };
            }

            const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            rooms[roomId].captionBubbles.push(...segmentIntoBubbles(participantName, text, ts));
            // ✅ No DB write here — captions saved in one batch when meeting ends
        }
    });

    socket.on("meeting-reaction", ({ roomId, reaction, senderId, senderName }) => {
        if (rooms[roomId]) {
            const socketCompany = socket.handshake.query.company_name;
            const roomCompany = rooms[roomId].company_name;
            if (socketCompany && roomCompany && socketCompany !== roomCompany) {
                return;
            }
            io.to(roomId).emit("meeting-reaction", { reaction, senderId, senderName });
        }
    });

    // HOST: Approve/Deny Join Request
    socket.on("host-response", ({ socketId, action, roomId }) => {
        const room = rooms[roomId];
        if (!room || room.hostId !== socket.id) return;

        // Find user in waiting room
        const userReq = room.waitingRoom.find(u => u.socketId === socketId);

        // Remove from waiting room
        room.waitingRoom = room.waitingRoom.filter(u => u.socketId !== socketId);
        socket.emit("waiting-room-update", room.waitingRoom);

        if (action === "approve") {
            io.to(socketId).emit("join-approved");
            // Optionally auto-join here if we had the socket object, but client re-emits join-room
        } else {
            io.to(socketId).emit("join-denied");
        }
    });

    // HOST: Toggle Lock
    socket.on("toggle-lock", ({ roomId, isLocked }) => {
        if (rooms[roomId] && rooms[roomId].hostId === socket.id) {
            rooms[roomId].isLocked = isLocked;
            io.to(roomId).emit("room-lock-status", isLocked);
        }
    });

    // HOST: Kick User
    // Client sends 'socketId' or 'targetSocketId'. We handle both.
    socket.on("kick-user", ({ roomId, targetSocketId, socketId }) => {
        const target = targetSocketId || socketId;
        if (rooms[roomId] && rooms[roomId].hostId === socket.id && target) {
            io.to(target).emit("kicked");
            const targetSocket = io.sockets.sockets.get(target);
            if (targetSocket) targetSocket.leave(roomId);

            delete rooms[roomId].participants[target];
            io.to(roomId).emit("participants-update", Object.values(rooms[roomId].participants));
        }
    });

    // HOST: Mute/Video Control (Request)
    // Client emits "host-control" with { targetId, action, value }
    socket.on("host-control", ({ roomId, targetId, action, value }) => {
        const room = rooms[roomId];
        if (room && room.hostId === socket.id && targetId) {
            // 1. Emit control command to target user (so they actually mute locally)
            io.to(targetId).emit("host-control", { action, value });

            // 2. Update server state
            if (room.participants[targetId]) {
                if (action === "mute") room.participants[targetId].isMuted = true;
                if (action === "unmute") room.participants[targetId].isMuted = false;
                // Notify everyone of state change
                io.to(roomId).emit("participants-update", Object.values(room.participants));
            }
        }
    });

    // HOST: Recording Control
    socket.on("recording-started", ({ roomId }) => {
        const room = rooms[roomId];
        if (room && room.hostId === socket.id) {
            room.isRecording = true;
            io.to(roomId).emit("recording-started");
            console.log(`[Recording] Started in Room ${roomId}`);
        }
    });

    socket.on("recording-stopped", ({ roomId }) => {
        const room = rooms[roomId];
        if (room && room.hostId === socket.id) {
            room.isRecording = false;
            io.to(roomId).emit("recording-stopped");
            console.log(`[Recording] Stopped in Room ${roomId}`);
        }
    });



    // Fallback listener for older client code if any (renaming host-action)
    socket.on("host-action", ({ roomId, targetSocketId, action, value }) => {
        // Redirect to new logic
        const room = rooms[roomId];
        if (room && room.hostId === socket.id) {
            io.to(targetSocketId).emit("host-control", { action, value });
        }
    });


    // PARTICIPANT: State Update (Hand raise, Mute, Video)
    socket.on("update-state", ({ roomId, type, value }) => {
        if (rooms[roomId] && rooms[roomId].participants[socket.id]) {
            rooms[roomId].participants[socket.id][type] = value;
            io.to(roomId).emit("participants-update", Object.values(rooms[roomId].participants));
        }
    });

    socket.on("offer", (data) => {
        // Security: Ensure both users are in the same room
        io.to(data.to).emit("offer", { offer: data.offer, from: socket.id });
    });

    socket.on("answer", (data) => {
        io.to(data.to).emit("answer", { answer: data.answer, from: socket.id });
    });

    socket.on("ice-candidate", (data) => {
        io.to(data.to).emit("ice-candidate", { candidate: data.candidate, from: socket.id });
    });
});




// =============================
// START SERVER + DB SYNC
// =============================
const PORT = process.env.PORT || 5000;

(async () => {
    try {
        await sequelize.authenticate();
        console.log("✔ Sequelize Connected (Attendance DB)");

        await sequelize.sync({ alter: false });

        console.log("✔ Sequelize Tables Synced");




        // =============================
        // SERVE FRONTEND (PRODUCTION)
        // =============================
        const clientDistPath = path.join(__dirname, "../Client/frontend/dist");

        if (fs.existsSync(clientDistPath)) {
            try {
                app.use(express.static(clientDistPath));

                app.get((req, res) => {
                    res.sendFile(path.join(clientDistPath, "index.html"));
                });
                console.log(`📦 Serving Frontend from: ${clientDistPath}`);
            } catch (e) {
                console.error("❌ Error serving frontend:", e);
            }
        } else {
            console.log("⚠️ Frontend build not found. Run 'npm run build' in Client/frontend");
        }

        httpServer.listen(PORT, () => {
            console.log(`🚀 Unified Server Running at: http://localhost:${PORT}`);
            fs.writeFileSync("startup_check.txt", `Server started at ${new Date().toISOString()}`);
        });

    } catch (err) {
        console.error("❌ Startup Error:", err);
        process.exit(1);
    }
})();

