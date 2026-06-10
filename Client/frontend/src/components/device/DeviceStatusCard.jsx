import React from "react";
import { ShieldCheck, CheckCircle, Smartphone, Monitor } from "lucide-react";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

export default function DeviceStatusCard({ device }) {
    return (
        <div className="bg-white rounded-xl border border-green-200 shadow-lg overflow-hidden animate-fade-in-up">
            {/* Header */}
            <div className="bg-gradient-to-r from-green-700 to-emerald-800 p-6 text-white">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-white/10 rounded-lg backdrop-blur-sm">
                        <ShieldCheck size={24} className="text-green-300" />
                    </div>
                    <h3 className="text-lg font-bold tracking-wide">Trusted Device</h3>
                </div>
                <p className="text-green-100 text-sm">
                    Your account is secure and locked to this device.
                </p>
            </div>
            {/* Body */}
            <div className="p-6 space-y-6">

                <div className="bg-green-50 border border-green-100 rounded-xl p-6 flex flex-col items-center text-center">
                    <div className="bg-green-100 p-4 rounded-full text-green-700 mb-4">
                        {device?.device_type === "Mobile" ? <Smartphone size={32} /> : <Monitor size={32} />}
                    </div>

                    <h4 className="text-lg font-bold text-gray-800 mb-1">
                        {device?.os || "Windows 11"}
                    </h4>
                    <p className="text-sm text-gray-500 mb-4">
                        Trusted Workstation
                    </p>

                    <div className="flex items-center gap-2 text-green-700 font-semibold bg-white px-4 py-2 rounded-full shadow-sm border border-green-100">
                        <CheckCircle size={16} />
                        <span>Verified & Active</span>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="flex justify-between text-sm text-gray-600 border-b border-gray-100 pb-2">
                        <span>Registration Date</span>
                        <span className="font-medium">{formatDateOnly(device?.created_at)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600 border-b border-gray-100 pb-2">
                        <span>Device ID</span>
                        <span className="font-medium font-mono text-xs">{device?.fingerprint?.substring(0, 10)}...</span>
                    </div>
                </div>

                <div className="text-xs text-center text-gray-400">
                    Need to switch devices? Contact IT Administrator.
                </div>

            </div>
        </div>
    );
}
