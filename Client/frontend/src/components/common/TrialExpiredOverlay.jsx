// src/components/common/TrialExpiredOverlay.jsx
// Full-screen blocker shown when a new company's 15-day trial has expired
// and plan_status is not "ACTIVE" (no successful payment yet).
//
// ONLY visible when:
//   - company has trial_ends_at (new company, post-deployment)
//   - current_date > trial_ends_at
//   - plan_status != "ACTIVE"
//
// Always shows "Go to Billing" (redirects to /admin/billing) + "Logout"
// For employees: no billing redirect — shows informational message only

import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTrialContext } from "../../context/TrialContext";
import { AlertTriangle, CreditCard, LogOut, Lock } from "lucide-react";

export default function TrialExpiredOverlay() {
    const { isExpired, trialData, loading } = useTrialContext();
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    // Don't render while loading or if not expired
    if (loading || !isExpired) return null;

    const isAdmin = user?.role === "admin";

    const handleGoBilling = () => {
        navigate("/admin/billing");
    };

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    return (
        <div
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 99999,
                background: "rgba(15, 23, 42, 0.92)",
                backdropFilter: "blur(8px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "24px",
            }}
        >
            <div
                style={{
                    background: "#fff",
                    borderRadius: 20,
                    boxShadow: "0 32px 80px rgba(0,0,0,0.35)",
                    maxWidth: 480,
                    width: "100%",
                    overflow: "hidden",
                }}
            >
                {/* Red top bar */}
                <div
                    style={{
                        background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                        padding: "28px 32px",
                        display: "flex",
                        alignItems: "center",
                        gap: 16,
                    }}
                >
                    <div
                        style={{
                            background: "rgba(255,255,255,0.2)",
                            borderRadius: "50%",
                            padding: 12,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                        }}
                    >
                        <Lock size={28} color="#fff" />
                    </div>
                    <div>
                        <h2
                            style={{
                                margin: 0,
                                color: "#fff",
                                fontSize: 22,
                                fontWeight: 800,
                                lineHeight: 1.2,
                            }}
                        >
                            Trial Expired
                        </h2>
                        <p
                            style={{
                                margin: "4px 0 0",
                                color: "rgba(255,255,255,0.85)",
                                fontSize: 13,
                            }}
                        >
                            Access to all features has been suspended
                        </p>
                    </div>
                </div>

                {/* Body */}
                <div style={{ padding: "28px 32px" }}>
                    <div
                        style={{
                            background: "#FEF2F2",
                            border: "1px solid #FECACA",
                            borderRadius: 12,
                            padding: "16px 20px",
                            marginBottom: 24,
                            display: "flex",
                            gap: 12,
                            alignItems: "flex-start",
                        }}
                    >
                        <AlertTriangle
                            size={20}
                            color="#DC2626"
                            style={{ flexShrink: 0, marginTop: 2 }}
                        />
                        <p
                            style={{
                                margin: 0,
                                color: "#7f1d1d",
                                fontSize: 14,
                                lineHeight: 1.6,
                            }}
                        >
                            Your <strong>15-day free trial</strong> has expired.
                            {isAdmin
                                ? " Please upgrade your plan to restore full access to all features including Meetings, Chat, Leave, and more."
                                : " Please ask your Administrator to upgrade the company plan to restore access."}
                        </p>
                    </div>

                    {/* Feature lock list */}
                    <div style={{ marginBottom: 24 }}>
                        <p
                            style={{
                                margin: "0 0 10px",
                                fontSize: 12,
                                fontWeight: 700,
                                color: "#6b7280",
                                textTransform: "uppercase",
                                letterSpacing: "0.05em",
                            }}
                        >
                            Currently Locked
                        </p>
                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "1fr 1fr",
                                gap: 8,
                            }}
                        >
                            {[
                                "📅 Meetings",
                                "💬 Chat",
                                "🌴 Leave",
                                "📋 Tasks",
                                "👥 Employees",
                                "📁 Projects",
                                "📢 Announcements",
                                "🛡️ Admin Panel",
                            ].map((feat) => (
                                <div
                                    key={feat}
                                    style={{
                                        background: "#f9fafb",
                                        border: "1px solid #e5e7eb",
                                        borderRadius: 8,
                                        padding: "8px 12px",
                                        fontSize: 13,
                                        color: "#374151",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 6,
                                    }}
                                >
                                    <span
                                        style={{
                                            display: "inline-block",
                                            width: 8,
                                            height: 8,
                                            borderRadius: "50%",
                                            background: "#ef4444",
                                            flexShrink: 0,
                                        }}
                                    />
                                    {feat}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Available actions */}
                    <div
                        style={{
                            background: "#F0FDF4",
                            border: "1px solid #BBF7D0",
                            borderRadius: 10,
                            padding: "12px 16px",
                            marginBottom: 24,
                            fontSize: 13,
                            color: "#14532d",
                        }}
                    >
                        ✅ <strong>Still available:</strong> Attendance (Clock In/Out), Profile, Help, Billing Hub
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: "flex", gap: 12, flexDirection: "column" }}>
                        {isAdmin && (
                            <button
                                onClick={handleGoBilling}
                                style={{
                                    width: "100%",
                                    padding: "14px 0",
                                    background: "linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 12,
                                    fontWeight: 700,
                                    fontSize: 15,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 8,
                                    boxShadow: "0 4px 15px rgba(79,70,229,0.4)",
                                    transition: "all 0.2s",
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = "translateY(-1px)";
                                    e.currentTarget.style.boxShadow = "0 6px 20px rgba(79,70,229,0.5)";
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = "translateY(0)";
                                    e.currentTarget.style.boxShadow = "0 4px 15px rgba(79,70,229,0.4)";
                                }}
                            >
                                <CreditCard size={18} />
                                Upgrade Plan — Go to Billing
                            </button>
                        )}

                        <button
                            onClick={handleLogout}
                            style={{
                                width: "100%",
                                padding: "12px 0",
                                background: "#f3f4f6",
                                color: "#374151",
                                border: "1px solid #d1d5db",
                                borderRadius: 12,
                                fontWeight: 600,
                                fontSize: 14,
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 8,
                                transition: "all 0.2s",
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.background = "#e5e7eb";
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.background = "#f3f4f6";
                            }}
                        >
                            <LogOut size={16} />
                            Logout
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
