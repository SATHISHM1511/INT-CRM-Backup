// src/components/common/TrialPopup.jsx
// Shows trial info / warning popups DURING the active trial period.
// Uses TrialContext (shared fetch — no duplicate API call).
//
// Popup matrix:
//  Admin  + days 1-9    → info popup (once per session)
//  Admin  + days 10-15  → warning popup (every page load)
//  Admin  + expired     → nothing (TrialExpiredOverlay handles this)
//  Employee + any trial → info/warning (once per session, informational only)
//  Paid plan            → no popup ever

import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTrialContext } from "../../context/TrialContext";
import { AlertTriangle, X, CreditCard, Info } from "lucide-react";

export default function TrialPopup() {
    const { user } = useAuth();
    const { trialData, isExpired, loading } = useTrialContext();
    const navigate = useNavigate();

    const [visible, setVisible] = useState(false);
    const [popupType, setPopupType] = useState(null);
    const decidedRef = useRef(false);

    useEffect(() => {
        if (loading || !trialData || decidedRef.current) return;

        // Expired → TrialExpiredOverlay handles it; no popup here
        if (isExpired) return;

        // Existing companies, no trial_ends_at → nothing
        if (!trialData.has_trial || trialData.is_existing_company) return;

        // Already paid → nothing
        if (trialData.is_paid) return;

        decidedRef.current = true;
        decidePopup(trialData);
    }, [loading, trialData, isExpired]);

    const decidePopup = (data) => {
        const role = user?.role;
        const daysLeft = data.days_remaining ?? 15;
        const inWarning = data.in_warning_zone; // ≤5 days left

        if (inWarning) {
            if (role === "admin") {
                // Warning: show every login (decidedRef resets on re-mount i.e. page nav)
                setPopupType("warning");
                setVisible(true);
            } else {
                // Employee: show once per session
                const key = `trial_emp_warn_${user?.company_name}`;
                if (!sessionStorage.getItem(key)) {
                    sessionStorage.setItem(key, "1");
                    setPopupType("employee_info");
                    setVisible(true);
                }
            }
            return;
        }

        // Days 1-9 → info once per session
        const key = `trial_info_shown_${user?.company_name}`;
        if (!sessionStorage.getItem(key)) {
            sessionStorage.setItem(key, "1");
            setPopupType(role === "admin" ? "info" : "employee_info");
            setVisible(true);
        }
    };

    const handleClose = () => setVisible(false);
    const handleUpgrade = () => { setVisible(false); navigate("/admin/billing"); };

    if (!visible || !trialData) return null;

    const daysLeft = trialData.days_remaining ?? 0;

    // ── ADMIN INFO (days 1-9) ───────────────────────────────────────────────────
    if (popupType === "info") {
        return (
            <div style={overlayStyle}>
                <div style={{ ...cardStyle, borderTop: "4px solid #4F46E5" }}>
                    <CloseBtn onClick={handleClose} />
                    <Row>
                        <IconCircle bg="#EEF2FF"><Info size={24} color="#4F46E5" /></IconCircle>
                        <h2 style={titleStyle}>Free Trial Active 🎉</h2>
                    </Row>
                    <p style={bodyStyle}>
                        You are currently in your <strong style={{ color: "#4F46E5" }}>15-day free trial</strong>.
                        {" "}Your trial ends in <strong style={{ color: "#4F46E5" }}>{daysLeft} day{daysLeft !== 1 ? "s" : ""}</strong>.
                    </p>
                    <Btn bg="#4F46E5" onClick={handleClose}>Got it, continue</Btn>
                </div>
            </div>
        );
    }

    // ── ADMIN WARNING (days 10-15) ─────────────────────────────────────────────
    if (popupType === "warning") {
        return (
            <div style={overlayStyle}>
                <div style={{ ...cardStyle, maxWidth: 460, borderTop: "4px solid #f59e0b" }}>
                    <CloseBtn onClick={handleClose} />
                    <Row>
                        <IconCircle bg="#FFFBEB"><AlertTriangle size={28} color="#f59e0b" /></IconCircle>
                        <h2 style={titleStyle}>Trial Expiring Soon!</h2>
                    </Row>
                    <p style={bodyStyle}>
                        Your trial expires in{" "}
                        <strong style={{ color: "#ef4444", fontSize: 18 }}>{daysLeft} day{daysLeft !== 1 ? "s" : ""}</strong>.
                        {" "}Please upgrade your plan to avoid service interruption.
                    </p>
                    <div style={{ background: "#FFFBEB", border: "1px solid #fde68a", borderRadius: 8, padding: "10px 14px", marginBottom: 20 }}>
                        <p style={{ margin: 0, fontSize: 13, color: "#92400e" }}>
                            ⚠️ After the trial, access will require an active paid plan.
                        </p>
                    </div>
                    <div style={{ display: "flex", gap: 10 }}>
                        <Btn bg="#f3f4f6" color="#374151" border="1px solid #d1d5db" flex={1} onClick={handleClose}>Later</Btn>
                        <Btn bg="#4F46E5" flex={2} onClick={handleUpgrade}>
                            <CreditCard size={16} style={{ marginRight: 6 }} />Upgrade Now
                        </Btn>
                    </div>
                </div>
            </div>
        );
    }

    // ── EMPLOYEE INFO (informational only, no redirect) ────────────────────────
    if (popupType === "employee_info") {
        const inWarning = trialData.in_warning_zone;
        return (
            <div style={overlayStyle}>
                <div style={{ ...cardStyle, maxWidth: 400, borderTop: inWarning ? "4px solid #f59e0b" : "4px solid #4F46E5" }}>
                    <CloseBtn onClick={handleClose} />
                    <Row>
                        <IconCircle bg={inWarning ? "#FFFBEB" : "#EEF2FF"}>
                            {inWarning ? <AlertTriangle size={22} color="#f59e0b" /> : <Info size={22} color="#4F46E5" />}
                        </IconCircle>
                        <h2 style={titleStyle}>{inWarning ? "Trial Expiring Soon" : "Free Trial Active"}</h2>
                    </Row>
                    <p style={bodyStyle}>
                        {inWarning
                            ? <>Your company's trial expires in <strong style={{ color: "#f59e0b" }}>{daysLeft} day{daysLeft !== 1 ? "s" : ""}</strong>. Please contact your Admin to upgrade.</>
                            : <>Your company is in a <strong style={{ color: "#4F46E5" }}>15-day free trial</strong>. {daysLeft} days remaining.</>
                        }
                    </p>
                    <Btn bg="#4F46E5" onClick={handleClose}>OK, Got it</Btn>
                </div>
            </div>
        );
    }

    return null;
}

// ── tiny style helpers ──────────────────────────────────────────────────────

const overlayStyle = {
    position: "fixed", inset: 0, zIndex: 9999,
    display: "flex", alignItems: "center", justifyContent: "center",
    background: "rgba(0,0,0,0.45)", backdropFilter: "blur(3px)"
};

const cardStyle = {
    background: "#fff", borderRadius: 16,
    boxShadow: "0 24px 64px rgba(0,0,0,0.2)",
    maxWidth: 420, width: "90%", padding: "32px 28px", position: "relative"
};

const titleStyle = { margin: 0, fontSize: 20, fontWeight: 700, color: "#1f2937" };

const bodyStyle = { color: "#4b5563", fontSize: 15, marginBottom: 20, lineHeight: 1.6 };

function CloseBtn({ onClick }) {
    return (
        <button onClick={onClick} style={{ position: "absolute", top: 14, right: 14, background: "none", border: "none", cursor: "pointer", color: "#9ca3af" }}>
            <X size={20} />
        </button>
    );
}

function IconCircle({ bg, children }) {
    return (
        <div style={{ background: bg, borderRadius: "50%", padding: 10, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {children}
        </div>
    );
}

function Row({ children }) {
    return <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>{children}</div>;
}

function Btn({ bg = "#4F46E5", color = "#fff", border = "none", flex = "auto", onClick, children }) {
    return (
        <button onClick={onClick} style={{ flex, padding: "12px 0", background: bg, color, border, borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", width: flex === "auto" ? "100%" : undefined }}>
            {children}
        </button>
    );
}
