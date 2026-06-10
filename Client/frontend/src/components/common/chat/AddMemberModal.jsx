import React, { useState } from 'react';
import UserAvatar from '../meet/UserAvatar';

export default function AddMemberModal({ onClose, users, currentMembers, onAddMember }) {
    const [selectedUserIds, setSelectedUserIds] = useState([]);

    // Filter out users who are already members
    const availableUsers = users.filter(u => !currentMembers.some(m => m.id === u.id));

    const handleToggleUser = (userId) => {
        setSelectedUserIds(prev =>
            prev.includes(userId)
                ? prev.filter(id => id !== userId)
                : [...prev, userId]
        );
    };

    const handleAdd = () => {
        if (selectedUserIds.length === 0) return;

        const usersToAdd = users.filter(u => selectedUserIds.includes(u.id));
        onAddMember(usersToAdd);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-2xl w-full max-w-sm p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4">Add Members</h2>

                <div className="mb-4 max-h-60 overflow-y-auto border border-gray-200 rounded-lg p-2">
                    {availableUsers.length === 0 ? (
                        <p className="text-gray-500 text-sm text-center py-2">No users available to add.</p>
                    ) : (
                        availableUsers.map(u => (
                            <div key={u.id} className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded cursor-pointer" onClick={() => handleToggleUser(u.id)}>
                                <input
                                    type="checkbox"
                                    checked={selectedUserIds.includes(u.id)}
                                    onChange={() => handleToggleUser(u.id)}
                                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                                />
                                <div className="flex items-center gap-3 flex-1">
                                    <div className="shrink-0">
                                        <UserAvatar user={u} small />
                                    </div>
                                    <span className="text-gray-700 text-sm font-medium">
                                        {u.name} <span className="text-xs text-gray-500 font-normal">({u.role})</span>
                                    </span>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="flex justify-end space-x-3">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleAdd}
                        disabled={selectedUserIds.length === 0}
                        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition disabled:bg-gray-400"
                    >
                        Add ({selectedUserIds.length})
                    </button>
                </div>
            </div>
        </div>
    );
}
