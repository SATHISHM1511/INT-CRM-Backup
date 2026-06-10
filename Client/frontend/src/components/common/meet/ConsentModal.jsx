
import React from 'react';
import { ShieldCheck, AlertCircle } from 'lucide-react';

const ConsentModal = ({ onConfirm, onCancel }) => {
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm">
            <div className="bg-gray-900 border border-gray-700 rounded-xl shadow-2xl w-full max-w-md p-6 transform transition-all scale-100">
                <div className="flex flex-col items-center text-center gap-4">
                    <div className="p-4 bg-indigo-600/20 rounded-full">
                        <ShieldCheck className="w-12 h-12 text-indigo-500" />
                    </div>

                    <h2 className="text-2xl font-bold text-white">Meeting Consent</h2>

                    <div className="bg-gray-800/50 p-4 rounded-lg border border-gray-700 w-full mb-2">
                        <div className="flex items-center gap-3 text-amber-400 mb-2">
                            <AlertCircle className="w-5 h-5" />
                            <span className="font-semibold text-sm uppercase tracking-wider">Notice</span>
                        </div>
                        <p className="text-gray-300 text-lg font-medium leading-relaxed">
                            "This meeting will be recorded."
                        </p>
                    </div>

                    <p className="text-gray-400 text-sm">
                        By joining, you consent to being recorded for compliance and transcript generation.
                    </p>

                    <div className="flex gap-3 w-full mt-4">
                        <button
                            onClick={onCancel}
                            className="flex-1 px-6 py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 font-semibold rounded-lg transition-colors border border-gray-600"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={onConfirm}
                            className="flex-1 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg transition-colors shadow-lg shadow-indigo-500/30"
                        >
                            I Consensus (OK)
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ConsentModal;
