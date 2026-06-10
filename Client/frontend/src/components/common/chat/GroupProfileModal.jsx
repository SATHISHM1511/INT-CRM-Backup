import React from 'react';
import UserAvatar from '../meet/UserAvatar';

export default function GroupProfileModal({
    group,
    currentUser,
    onClose,
    onAddMember,
    onRemoveMember,
    onLeaveGroup,
    onDeleteGroup
}) {
    const isCreator = group.creator_id === currentUser.id;

    // Filter out duplicates if any, though backend should handle unique members
    // We expect group.members to be populated. If not, we might need to fetch them or rely on parent passing them.
    // For now, assuming parent passes a group object with a members array.
    const members = group.members || [];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] animate-fadeIn">

                {/* Header */}
                <div className="bg-indigo-600 p-6 text-white flex justify-between items-start">
                    <div>
                        <h2 className="text-2xl font-bold">{group.name}</h2>
                        <p className="text-indigo-100 text-sm mt-1">
                            {members.length} {members.length === 1 ? 'member' : 'members'}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-white hover:bg-white/20 rounded-full p-1 transition"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto flex-1">

                    {/* Actions Section */}
                    <div className="mb-6 flex flex-col gap-3">
                        {isCreator && (
                            <button
                                onClick={onAddMember}
                                className="w-full py-2.5 px-4 bg-indigo-50 text-indigo-700 rounded-xl font-semibold hover:bg-indigo-100 transition flex items-center justify-center gap-2"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
                                </svg>
                                Add Participants
                            </button>
                        )}
                    </div>

                    {/* Members List */}
                    <h3 className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-3">
                        Participants
                    </h3>

                    <div className="space-y-3">
                        {members.map((member) => (
                            <div key={member.id} className="flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                    <div className="shrink-0">
                                        <UserAvatar user={{ name: member.name, photo: member.photo }} small />
                                    </div>
                                    <div>
                                        <p className="text-gray-800 font-medium text-sm">
                                            {member.name}
                                            {member.id === currentUser.id && <span className="text-gray-400 font-normal"> (You)</span>}
                                        </p>
                                        {member.id === group.creator_id && (
                                            <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-semibold">
                                                Group Admin
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Creator Actions on Members */}
                                {isCreator && member.id !== currentUser.id && (
                                    <button
                                        onClick={() => onRemoveMember(member)}
                                        className="text-red-400 hover:text-red-600 p-2 rounded-full hover:bg-red-50 opacity-0 group-hover:opacity-100 transition"
                                        title="Remove from group"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                        </svg>
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="p-4 border-t bg-gray-50 flex flex-col gap-2">
                    {isCreator ? (
                        <button
                            onClick={onDeleteGroup}
                            className="w-full py-3 text-red-600 font-semibold hover:bg-red-50 rounded-xl transition flex items-center justify-center gap-2"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            Delete Group
                        </button>
                    ) : (
                        <button
                            onClick={onLeaveGroup}
                            className="w-full py-3 text-red-600 font-semibold hover:bg-red-50 rounded-xl transition flex items-center justify-center gap-2"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 102 0V4a1 1 0 00-1-1zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" clipRule="evenodd" />
                            </svg>
                            Exit Group
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
