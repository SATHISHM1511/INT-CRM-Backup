import React, { useState } from "react";
import { Laptop, Lock, Monitor, ShieldCheck, Info } from "lucide-react";
import axios from "axios";
import { getClientFingerprint, getBrowserInfo } from "../../utils/deviceFingerprint";

export default function DeviceRegisterCard({ user, onRegisterSuccess }) {
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleRegister = async () => {
        if (!password) return;
        setLoading(true);
        setError(null);

        try {
            const fingerprint = getClientFingerprint();
            // Fix: Token is stored in 'workflow_user' JSON object, not direct 'token' key
            // Also user prop should have it.
            let token = user?.token;
            if (!token) {
                const stored = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
                if (stored) token = JSON.parse(stored).token;
            }

            // 1. AUTO-DISCOVERY: Try to find running Agent
            // Client Perspective: We MUST enforce Agent pairing for Trusted Devices.

            let finalFingerprint = null;
            let agentFound = false;

            try {
                // Try to contact Agent on localhost
                const agentRes = await axios.get("http://localhost:21337/identify", { timeout: 2000 });
                if (agentRes.data && agentRes.data.success && agentRes.data.machineId) {
                    finalFingerprint = agentRes.data.machineId;
                    agentFound = true;
                    // SYNC: Update local storage to match Agent ID
                    localStorage.setItem('device_fingerprint_id', finalFingerprint);
                    console.log("✅ Agent Auto-Paired: ", finalFingerprint);
                }
            } catch (err) {
                console.warn("⚠️ Agent not found:", err);
            }

            // CRITICAL: If Agent is NOT found, fail the registration or warn user
            if (!agentFound) {
                setError("❌ Screenshot Agent not detected! Please open the Agent app first.");
                setLoading(false);
                return;
            }

            if (!token) {
                setError("Session expired. Please log in again.");
                setLoading(false);
                return;
            }

            // NOTE: For 'Register' API, we use relative path so it works on any domain
            // Our backend checks header 'x-device-fingerprint'.

            await axios.post("/api/device/register", {
                password,
                isAgentPaired: agentFound // Optional: Tell backend we paired with agent
            }, {
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "x-device-fingerprint": finalFingerprint
                }
            });

            onRegisterSuccess();
        } catch (err) {
            setError(err.response?.data?.message || "Registration failed");
        } finally {
            setLoading(false);
        }
    };

    const deviceInfo = getBrowserInfo();

    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden animate-fade-in-up">
            {/* Header */}
            <div className="bg-gradient-to-r from-gray-800 to-gray-900 p-6 text-white">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-white/10 rounded-lg backdrop-blur-sm">
                        <Laptop size={24} className="text-blue-400" />
                    </div>
                    <h3 className="text-lg font-bold tracking-wide">Device Registration</h3>
                </div>
                <p className="text-gray-300 text-sm">
                    Secure your account by registering and locking it to this device.
                </p>
            </div>

            {/* Body */}
            <div className="p-6 space-y-6">

                {/* Check for Desktop */}
                {(deviceInfo.os === "Android" || deviceInfo.os === "iOS") && (
                    <div className="p-3 bg-red-50 text-red-600 text-xs border border-red-100 rounded flex gap-2">
                        <Info size={14} />
                        <span>Mobile devices are not allowed. Please switch to a laptop.</span>
                    </div>
                )}

                {/* Email Field (Read-only) */}
                <div>
                    <label className="block text-gray-600 text-xs font-bold uppercase tracking-wider mb-2">
                        Employee Email
                    </label>
                    <div className="relative">
                        <input
                            type="email"
                            value={user?.email || "employee@company.com"}
                            readOnly
                            className="w-full bg-gray-50 border border-gray-200 text-gray-500 text-sm rounded-lg px-4 py-3 focus:outline-none cursor-not-allowed"
                        />
                        <Lock size={16} className="absolute right-4 top-3.5 text-gray-400" />
                    </div>
                </div>

                {/* Password Field */}
                <div>
                    <label className="block text-gray-700 text-xs font-bold uppercase tracking-wider mb-2">
                        Confirm Password
                    </label>
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full bg-white border border-gray-300 text-gray-800 text-sm rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                    />
                </div>

                {/* Detected Device Card */}
                <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex items-center gap-4">
                    <div className="bg-blue-100 p-2 rounded-full text-blue-600">
                        <Monitor size={20} />
                    </div>
                    <div>
                        <p className="text-xs text-blue-500 font-bold uppercase tracking-wider">Detected Device</p>
                        <p className="text-sm font-semibold text-gray-800">{deviceInfo.os}</p>
                        <p className="text-xs text-gray-500">Company Laptop</p>
                    </div>
                </div>

                {error && <p className="text-red-500 text-sm text-center">{error}</p>}

                {/* Submit Button */}
                <button
                    onClick={handleRegister}
                    disabled={loading || !password || (deviceInfo.os === "Android" || deviceInfo.os === "iOS")}
                    className={`
            w-full py-3.5 rounded-lg text-white font-bold text-sm tracking-wide shadow-md flex justify-center items-center gap-2
            transition-all duration-300 transform
            ${loading || !password || (deviceInfo.os === "Android" || deviceInfo.os === "iOS")
                            ? "bg-gray-400 cursor-not-allowed"
                            : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 hover:shadow-lg active:scale-[0.98]"}
          `}
                >
                    {loading ? (
                        <>Processing...</>
                    ) : (
                        <>
                            <ShieldCheck size={18} />
                            Register & Lock This Device
                        </>
                    )}
                </button>

                {/* Footer Note */}
                <div className="flex gap-2 items-start text-xs text-gray-500 bg-gray-50 p-3 rounded-md border border-gray-100">
                    <Info size={14} className="mt-0.5 flex-shrink-0 text-gray-400" />
                    <p>
                        Once registered, your account will be permanently locked to this device.
                        Contact IT for reset.
                    </p>
                </div>

            </div>
        </div>
    );
}
