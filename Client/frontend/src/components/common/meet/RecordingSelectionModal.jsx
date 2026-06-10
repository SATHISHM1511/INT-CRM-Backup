import React from 'react';
import { Disc, MousePointer, X } from 'lucide-react';

export default function RecordingSelectionModal({ onConfirm, onCancel }) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
            <div className="relative w-full max-w-2xl bg-[#1e293b] rounded-2xl shadow-2xl border border-gray-700/50 overflow-hidden animation-scale-in">

                {/* Header */}
                <div className="flex items-center justify-between px-8 py-6 border-b border-gray-700/50 bg-[#0f172a]/50">
                    <div>
                        <h2 className="text-2xl font-bold text-white tracking-tight">Meeting Recording Mode</h2>
                        <p className="text-gray-400 mt-1 text-sm">Choose how you want to record this session</p>
                    </div>
                    <button
                        onClick={onCancel}
                        className="p-2 rounded-full hover:bg-gray-700/50 text-gray-400 hover:text-white transition-colors"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Options */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-0">

                    {/* Auto Recording */}
                    <button
                        onClick={() => onConfirm('auto')}
                        className="group relative p-8 text-left transition-all hover:bg-[#0f172a]/80 flex flex-col h-full border-b md:border-b-0 md:border-r border-gray-700/50"
                    >
                        <div className="absolute top-0 left-0 w-1 h-full bg-red-500 opacity-0 group-hover:opacity-100 transition-opacity" />

                        <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center mb-6 text-red-500 group-hover:bg-red-500 group-hover:text-white transition-all shadow-lg shadow-red-500/10">
                            <Disc size={32} />
                        </div>

                        <h3 className="text-xl font-semibold text-white mb-2 group-hover:text-red-400 transition-colors">
                            Auto Recording
                        </h3>
                        <div className="space-y-2">
                            <p className="text-sm text-gray-400 leading-relaxed">
                                Recording starts automatically when you join.
                            </p>
                            <ul className="text-xs text-gray-500 space-y-1 mt-2">
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500/50"></span>
                                    Starts immediately
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500/50"></span>
                                    Full session captured
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500/50"></span>
                                    Automatic transcription
                                </li>
                            </ul>
                        </div>
                    </button>

                    {/* Manual Recording */}
                    <button
                        onClick={() => onConfirm('manual')}
                        className="group relative p-8 text-left transition-all hover:bg-[#0f172a]/80 flex flex-col h-full"
                    >
                        <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 opacity-0 group-hover:opacity-100 transition-opacity" />

                        <div className="w-14 h-14 rounded-2xl bg-blue-500/10 flex items-center justify-center mb-6 text-blue-500 group-hover:bg-blue-500 group-hover:text-white transition-all shadow-lg shadow-blue-500/10">
                            <MousePointer size={32} />
                        </div>

                        <h3 className="text-xl font-semibold text-white mb-2 group-hover:text-blue-400 transition-colors">
                            Manual Recording
                        </h3>
                        <div className="space-y-2">
                            <p className="text-sm text-gray-400 leading-relaxed">
                                You control when to start and stop the recording.
                            </p>
                            <ul className="text-xs text-gray-500 space-y-1 mt-2">
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500/50"></span>
                                    No auto-start
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500/50"></span>
                                    Record specific parts
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500/50"></span>
                                    Full control
                                </li>
                            </ul>
                        </div>
                    </button>
                </div>

                {/* Footer / Tip */}
                <div className="px-8 py-4 bg-[#0f172a]/30 border-t border-gray-700/50 text-center">
                    <p className="text-xs text-gray-500">
                        Choose 'Auto' for important meetings to ensure nothing is missed.
                    </p>
                </div>
            </div>
        </div>
    );
}
