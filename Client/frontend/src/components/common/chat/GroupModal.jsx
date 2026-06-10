import React, { useState } from 'react';
import { useNotification } from '../../../context/NotificationContext';
import UserAvatar from '../meet/UserAvatar';

export default function GroupModal({ onClose, users, currentUserId, currentUserRole, onCreateGroup }) {
    const { showNotification } = useNotification();
    const [groupName, setGroupName] = useState('');
    const [selectedMembers, setSelectedMembers] = useState([currentUserId]);
    const availableUsers = users.filter(u => u.id !== currentUserId);

    const handleToggleMember = (userId) => {
        setSelectedMembers(prev =>
            prev.includes(userId)
                ? prev.filter(id => id !== userId)
                : [...prev, userId]
        );
    };

    const handleCreate = () => {
        if (groupName.trim() === '' || selectedMembers.length < 2) {
            try {
                showNotification({
                    title: 'Validation',
                    message: 'Group must have a name and at least two members.',
                    type: 'error',
                    duration: 4000,
                    icon: '⚠️',
                });
            } catch (err) { }
            return;
        }

        const name = groupName.trim();

        // Map selected IDs to user objects with role
        const membersPayload = selectedMembers.map(memberId => {
            if (memberId === currentUserId) {
                return { id: currentUserId, role: currentUserRole || 'employee' };
            }
            const user = users.find(u => u.id === memberId);
            return { id: memberId, role: user?.role || 'employee' };
        });

        const newGroup = {
            id: `g-${Date.now()}`,
            name: name,
            members: membersPayload,
            initials: name.substring(0, 2).toUpperCase(),
            color: '#34D399', // Default group color
            type: 'group'
        };

        onCreateGroup(newGroup);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-2xl w-full max-w-md p-6">

                <h2 className="text-2xl font-bold text-gray-800 mb-4 border-b pb-2">Create New Group</h2>

                {/* Group Name Input */}
                <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Group Name</label>
                    <input
                        type="text"
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        placeholder="e.g., Q4 Deployment Team"
                        className="w-full p-2 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
                    />
                </div>

                {/* Member Selection */}
                <div className="mb-6 h-40 overflow-y-auto border p-2 rounded-lg bg-gray-50">
                    <p className="text-sm font-medium text-gray-700 mb-2">Add Members (Required: Min 2)</p>
                    {availableUsers.map(user => (
                        <label key={user.id} className="flex items-center justify-between p-2 hover:bg-gray-100 rounded cursor-pointer">
                            <span className="flex items-center gap-3">
                                <div className="shrink-0">
                                    <UserAvatar user={user} small />
                                </div>
                                <span className="font-medium">
                                    {user.name.replace(' (Active)', '').replace(' (TL)', '')}
                                </span>
                            </span>
                            <input
                                type="checkbox"
                                checked={selectedMembers.includes(user.id)}
                                onChange={() => handleToggleMember(user.id)}
                                className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                                disabled={user.id === currentUserId} // Should always be checked/disabled
                            />
                        </label>
                    ))}
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end space-x-3">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleCreate}
                        disabled={groupName.trim() === '' || selectedMembers.length < 2}
                        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition disabled:bg-gray-400"
                    >
                        Create Group ({selectedMembers.length})
                    </button>
                </div>
            </div>
        </div>
    );
}