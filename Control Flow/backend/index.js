require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const pool = require("./config/db");

// Import Routes
const authRoutes = require("./routes/authRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const companyRoutes = require("./routes/companyRoutes");
const announcementRoutes = require("./routes/announcementRoutes");
const billingRoutes = require("./routes/billingRoutes");
const activityRoutes = require("./routes/activityRoutes");
const userRoutes = require("./routes/userRoutes");
const supportRoutes = require("./routes/supportRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const superAdminRoutes = require("./routes/superAdminRoutes");

// Helper for Cron Jobs
const startMetricsSync = require("./cron/syncMetrics");

const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors());
app.use(express.json());

// Socket.io Setup
const io = new Server(server, {
    cors: {
        origin: "*", // Allow all for now, lock down in prod
        methods: ["GET", "POST"],
    },
});

// Make io accessible in routes
app.use((req, res, next) => {
    req.io = io;
    next();
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/system-activity", activityRoutes);
app.use("/api/users", userRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/super-admin", superAdminRoutes);

// Socket.io Connection
io.on("connection", (socket) => {
    console.log("New Client Connected:", socket.id);

    socket.on("disconnect", () => {
        console.log("Client Disconnected:", socket.id);
    });
});

// Start Cron Jobs
startMetricsSync(io, pool);

const PORT = process.env.PORT || 5001;

// DB Connection Check & Server Start
pool.query("SELECT NOW()", (err, res) => {
    if (err) {
        console.error("❌ Database Connection Failed:", err.message);
    } else {
        console.log("✅ Database Connected:", res.rows[0].now);
        server.listen(PORT, () => {
            console.log(`🚀 Control Flow Backend running on port ${PORT}`);
        });
    }
});
