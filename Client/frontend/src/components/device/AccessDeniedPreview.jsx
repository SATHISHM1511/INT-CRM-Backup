import React from "react";
import { AlertOctagon, Lock } from "lucide-react";

export default function AccessDeniedPreview() {
    return (
        <div className="bg-white rounded-xl border border-red-200 shadow-lg overflow-hidden animate-shake">
            <div className="bg-red-600 p-6 text-white text-center">
                <AlertOctagon size={48} className="mx-auto mb-4 opacity-90" />
                <h3 className="text-2xl font-bold tracking-tight">Access Denied</h3>
            </div>

            <div className="p-8 text-center space-y-6">
                <p className="text-gray-700 font-medium text-lg leading-relaxed">
                    This CRM can be accessed <span className="text-red-600 font-bold">only</span> from your assigned company laptop.
                </p>

                <div className="bg-red-50 text-red-800 p-4 rounded-lg text-sm border border-red-100">
                    Please contact IT support to resolve this issue.
                </div>

                <div className="flex justify-center">
                    <Lock className="text-gray-300" size={24} />
                </div>
            </div>
        </div>
    );
}
