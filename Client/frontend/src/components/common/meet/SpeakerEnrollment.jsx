import React, { useState } from 'react';
import { Mic, Plus, User, Check, X } from 'lucide-react';

export default function SpeakerEnrollment({ onSpeakersUpdate }) {
    const [speakers, setSpeakers] = useState([]);
    const [isAdding, setIsAdding] = useState(false);
    const [newSpeakerName, setNewSpeakerName] = useState('');
    const [isRecording, setIsRecording] = useState(false);

    const handleAddSpeaker = () => {
        if (newSpeakerName.trim()) {
            const newSpeaker = {
                id: Date.now(),
                name: newSpeakerName,
                enrolled: true
            };
            const updated = [...speakers, newSpeaker];
            setSpeakers(updated);
            onSpeakersUpdate(updated);
            setNewSpeakerName('');
            setIsAdding(false);
        }
    };

    const toggleRecording = () => {
        setIsRecording(!isRecording);
        // Simulate recording logic here
        if (!isRecording) {
            setTimeout(() => setIsRecording(false), 2000); // Auto-stop for demo
        }
    };

    return (
        <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                    <Mic className="w-5 h-5 text-indigo-600" />
                    Speaker Enrollment
                </h3>
                <button
                    onClick={() => setIsAdding(!isAdding)}
                    className="text-sm bg-indigo-50 text-indigo-600 px-3 py-1 rounded-lg font-medium hover:bg-indigo-100 transition-colors flex items-center gap-1"
                >
                    <Plus className="w-4 h-4" />
                    Add Speaker
                </button>
            </div>

            {isAdding && (
                <div className="mb-4 p-4 bg-gray-50 rounded-lg border border-gray-200 animate-fadeIn">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Speaker Name</label>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={newSpeakerName}
                            onChange={(e) => setNewSpeakerName(e.target.value)}
                            placeholder="Enter name..."
                            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                        />
                        <button
                            onClick={toggleRecording}
                            className={`p-2 rounded-lg transition-colors ${isRecording ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-gray-200 text-gray-600 hover:bg-gray-300'}`}
                            title="Record Voice Sample"
                        >
                            <Mic className="w-5 h-5" />
                        </button>
                        <button
                            onClick={handleAddSpeaker}
                            disabled={!newSpeakerName.trim()}
                            className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Save
                        </button>
                    </div>
                    {isRecording && <p className="text-xs text-red-500 mt-1">Recording sample...</p>}
                </div>
            )}

            {speakers.length === 0 ? (
                <p className="text-gray-400 text-sm italic text-center py-4">No speakers enrolled yet.</p>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {speakers.map(speaker => (
                        <div key={speaker.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-xs">
                                    {speaker.name.charAt(0).toUpperCase()}
                                </div>
                                <span className="font-medium text-gray-700">{speaker.name}</span>
                            </div>
                            <div className="flex items-center gap-1 text-green-600 text-xs font-medium bg-green-50 px-2 py-1 rounded-full">
                                <Check className="w-3 h-3" />
                                Enrolled
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
