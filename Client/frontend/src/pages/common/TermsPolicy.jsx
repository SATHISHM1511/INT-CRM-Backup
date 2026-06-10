import React from "react";
import { ShieldCheck, FileText } from "lucide-react";

export default function TermsPolicy() {
  return (
    <div className="p-6">
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold text-purple-700">
          Terms & Conditions
        </h1>
        <p className="text-gray-600 mt-2">
          Last updated on <span className="font-semibold">26-05-2025</span>
        </p>
      </div>

      <div className="bg-white p-10 shadow-lg rounded-2xl space-y-14">
        <div>
          <h2 className="text-2xl font-semibold flex items-center gap-2 text-gray-800">
            <ShieldCheck className="text-blue-600" size={22} />
            Legal Agreement
          </h2>

          <p className="mt-4 text-gray-700 leading-relaxed">
            This is placeholder legal agreement text...
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-semibold flex items-center gap-2 text-gray-800">
            <FileText className="text-blue-600" size={22} />
            Terms of Use
          </h2>

          <p className="mt-4 text-gray-700 leading-relaxed">
            This is placeholder Terms of Use text...
          </p>
        </div>
      </div>
    </div>
  );
}
