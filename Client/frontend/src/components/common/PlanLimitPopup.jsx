// src/components/common/PlanLimitPopup.jsx
// Shown when the backend returns 403 with limit_reached:true
// Call via: <PlanLimitPopup type="admin"|"employee" used={X} max={Y} onClose={fn} />

import { useNavigate } from "react-router-dom";
import { ShieldOff, X, CreditCard } from "lucide-react";

export default function PlanLimitPopup({ type = "employee", used = 0, max = 0, onClose }) {
    const navigate = useNavigate();

    const label = type === "admin" ? "Admin" : "Employee";
    const emoji = type === "admin" ? "🛡️" : "👥";

    const handleUpgrade = () => {
        onClose?.();
        navigate("/admin/billing");
    };

    return (
        <div
            style={{
                position: "fixed", inset: 0, zIndex: 99998,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)"
            }}
        >
            <div
                style={{
                    background: "#fff", borderRadius: 18,
                    boxShadow: "0 24px 60px rgba(0,0,0,0.22)",
                    maxWidth: 420, width: "92%",
                    borderTop: "4px solid #ef4444", overflow: "hidden", position: "relative"
                }}
            >
                <button
                    onClick={onClose}
                    style={{ position: "absolute", top: 14, right: 14, background: "none", border: "none", cursor: "pointer", color: "#9ca3af" }}
                >
                    <X size={20} />
                </button>

                <div style={{ padding: "28px 28px 8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
                        <div style={{ background: "#FEF2F2", borderRadius: "50%", padding: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <ShieldOff size={26} color="#DC2626" />
                        </div>
                        <div>
                            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: "#1f2937" }}>
                                {label} Limit Reached
                            </h2>
                            <p style={{ margin: "2px 0 0", fontSize: 13, color: "#6b7280" }}>
                                Your current plan does not allow more {label.toLowerCase()}s
                            </p>
                        </div>
                    </div>

                    {/* Usage indicator */}
                    <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 12, padding: "14px 18px", marginBottom: 20 }}>
                        <p style={{ margin: 0, fontSize: 14, color: "#7f1d1d", lineHeight: 1.6 }}>
                            {emoji} You have used{" "}
                            <strong style={{ fontSize: 18, color: "#DC2626" }}>{used}</strong>
                            {" "}out of{" "}
                            <strong style={{ fontSize: 18, color: "#DC2626" }}>{max}</strong>
                            {" "}{label.toLowerCase()} slot{max !== 1 ? "s" : ""}.
                        </p>
                    </div>

                    <p style={{ fontSize: 14, color: "#4b5563", marginBottom: 20, lineHeight: 1.6 }}>
                        To add more {label.toLowerCase()}s, please upgrade your plan or contact support.
                    </p>
                </div>

                <div style={{ padding: "0 28px 28px", display: "flex", gap: 10 }}>
                    <button
                        onClick={onClose}
                        style={{ flex: 1, padding: "11px 0", background: "#f3f4f6", color: "#374151", border: "1px solid #d1d5db", borderRadius: 10, fontWeight: 600, fontSize: 14, cursor: "pointer" }}
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleUpgrade}
                        style={{ flex: 2, padding: "11px 0", background: "#4F46E5", color: "#fff", border: "none", borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                    >
                        <CreditCard size={16} />
                        Upgrade Plan
                    </button>
                </div>
            </div>
        </div>
    );
}
