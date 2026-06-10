import React from 'react';
import { ShieldCheck, Video, XCircle, Disc, MousePointer2 } from 'lucide-react';

export default function MeetingConsentModal({ onConfirm, onCancel, variant = 'consent' }) {

    if (variant === 'select') {
        return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in p-4">
                {/* Main Modal Card */}
                <div className="relative w-full max-w-3xl bg-[#0f172a] rounded-2xl shadow-2xl border border-gray-800 overflow-hidden">

                    {/* Close Button */}
                    <button
                        onClick={onCancel}
                        className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors"
                    >
                        <XCircle className="w-6 h-6" />
                    </button>

                    {/* Header */}
                    <div className="text-center pt-8 pb-4 px-6">
                        <h2 className="text-2xl font-bold text-white mb-2">Meeting Recording Mode</h2>
                        <p className="text-gray-400 text-sm">Choose how you want to record this session</p>
                    </div>

                    {/* Body - Side by Side Cards */}
                    <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6">

                        {/* Auto Recording Card */}
                        <button
                            onClick={() => onConfirm('auto')}
                            className="group relative flex flex-col items-start p-6 rounded-2xl bg-[#1e293b]/50 border border-transparent hover:border-red-500/50 hover:bg-[#1e293b] transition-all duration-300 text-left h-full"
                        >
                            <div className="mb-4 p-4 rounded-xl bg-red-500/10 text-red-500 group-hover:bg-red-500 group-hover:text-white transition-colors">
                                <Disc className="w-8 h-8" />
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2">Auto Recording</h3>
                            <p className="text-gray-400 text-sm mb-4 leading-relaxed">
                                Recording starts automatically when you join.
                            </p>
                            <div className="mt-auto space-y-2 w-full">
                                <div className="flex items-center gap-2 text-xs text-gray-500 group-hover:text-gray-300">
                                    <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
                                    <span>Starts immediately</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-500 group-hover:text-gray-300">
                                    <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
                                    <span>Full session captured</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-500 group-hover:text-gray-300">
                                    <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
                                    <span>Automatic transcription</span>
                                </div>
                            </div>
                        </button>

                        {/* Manual Recording Card */}
                        <button
                            onClick={() => onConfirm('manual')}
                            className="group relative flex flex-col items-start p-6 rounded-2xl bg-[#1e293b]/50 border border-transparent hover:border-blue-500/50 hover:bg-[#1e293b] transition-all duration-300 text-left h-full"
                        >
                            <div className="mb-4 p-4 rounded-xl bg-blue-500/10 text-blue-500 group-hover:bg-blue-500 group-hover:text-white transition-colors">
                                <MousePointer2 className="w-8 h-8" />
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2">Manual Recording</h3>
                            <p className="text-gray-400 text-sm mb-4 leading-relaxed">
                                You control when to start and stop the recording.
                            </p>
                            <div className="mt-auto space-y-2 w-full">
                                <div className="flex items-center gap-2 text-xs text-gray-500 group-hover:text-gray-300">
                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                                    <span>No auto-start</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-500 group-hover:text-gray-300">
                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                                    <span>Record specific parts</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-500 group-hover:text-gray-300">
                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                                    <span>Full control</span>
                                </div>
                            </div>
                        </button>
                    </div>

                    {/* Footer Hint */}
                    <div className="text-center pb-6 px-6">
                        <p className="text-xs text-gray-500">
                            Choose 'Auto' for important meetings to ensure nothing is missed.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    // Default: Consent (Participant)
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in">
            <div className="relative w-full max-w-lg bg-[#1e293b] rounded-2xl shadow-2xl border border-red-500/50 overflow-hidden transform transition-all scale-100 p-0">

                {/* Header */}
                <div className="bg-red-900/80 px-6 py-4 flex items-center gap-3">
                    <ShieldCheck className="text-white w-6 h-6" />
                    <h2 className="text-lg font-bold text-white uppercase tracking-wider">Recording Console</h2>
                </div>

                {/* Body */}
                <div className="p-8 text-center space-y-6">
                    <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                        <Video className="w-10 h-10 text-red-500" />
                    </div>

                    <h3 className="text-2xl font-bold text-white">This meeting is being recorded.</h3>

                    <p className="text-gray-300 leading-relaxed text-sm">
                        For quality assurance and automatic transcription, this session is recorded.
                        <br /><br />
                        <span className="text-yellow-400 font-semibold">By clicking "Join Meeting", you consent to this recording.</span>
                    </p>

                    {/* Warning Box */}
                    <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3 text-xs text-yellow-200 text-left">
                        <strong>Note:</strong> If you do not wish to be recorded, please cancel and leave the meeting.
                    </div>
                </div>

                {/* Footer Buttons */}
                <div className="px-6 py-4 bg-[#0f172a]/50 border-t border-gray-700/50 flex gap-4">
                    <button
                        onClick={onCancel}
                        className="flex-1 py-3 rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-300 font-semibold transition-all flex items-center justify-center gap-2"
                    >
                        <XCircle size={18} />
                        Cancel
                    </button>

                    <button
                        onClick={() => onConfirm('consent')}
                        className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold shadow-lg shadow-red-500/30 transition-all transform hover:scale-[1.02] flex items-center justify-center gap-2"
                    >
                        <Video size={18} />
                        Join Meeting
                    </button>
                </div>
            </div>
        </div>
    );
}
