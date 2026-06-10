import React, { useEffect, useState } from "react";
// Assuming MOCK_USERS is available or you pass the names as props.

const getStatusColor = (status) => {
    switch (status) {
        case "Completed": return "bg-green-600";
        case "In Progress": return "bg-blue-600";
        case "Pending Review": return "bg-yellow-600";
        case "Holding": return "bg-orange-600";
        default: return "bg-gray-500";
    }
};

// Dummy helper function to match the required UI data fields
const getUserName = (id) => {
    // Replace with your actual logic to fetch user names
    if (id === "tl1") return "Sarah Kumar";
    if (id === "dev1") return "John Doe";
    if (id === "dev2") return "Maya Singh";
    return "Unassigned";
};


export default function EmployeeProjectCard({
    p,
    updateProgress,
    uploadFiles,
    updateStatus,
    openProjectId,
    setOpenProjectId,
}) {
    const isDevOpen = openProjectId === p.id;
    const isDetailsOpen = openProjectId === p.id + "-details";

    const [tempProgress, setTempProgress] = useState(p.progress);
    const [tempStatus, setTempStatus] = useState(p.status);
    const [tempFiles, setTempFiles] = useState([]);
    
    // Handler to open the file URL, simulating a preview
    const handlePreviewFile = (fileUrl) => {
        window.open(fileUrl, "_blank");
    };

    useEffect(() => {
        // This ensures the temporary states reset when the developer panel is opened/closed
        if (isDevOpen) {
            setTempProgress(p.progress);
            setTempStatus(p.status);
            setTempFiles([]);
        }
    }, [isDevOpen, p.progress, p.status]); 

    const statusOptions = [
        "To Do",
        "In Progress",
        "Pending Review",
        "Completed",
        "Holding",
    ];

    const handleSave = () => {
        updateProgress(p.id, parseInt(tempProgress)); 
        updateStatus(p.id, tempStatus);               
        
        if (tempFiles.length > 0) {
            const uploaded = Array.from(tempFiles).map((f) => ({
                name: f.name,
                size: f.size,
                uploadedAt: new Date().toISOString(),
                url: "/mnt/data/a664c561-12ad-403c-aa01-bd775eaa6aba.png" 
            }));
            uploadFiles(p.id, uploaded);
        }

        setOpenProjectId(null);
    };

    const getProgressBarColor = () => {
        if (p.progress >= 80) return "#10b981";
        if (p.progress >= 40) return "#6366f1";
        return "#f59e0b";
    };

    return (
        <div className="p-5 border rounded-lg shadow-md bg-white hover:shadow-lg transition duration-200 h-full flex flex-col min-h-[350px]">

            {/* HEADER */}
            <div className="flex justify-between items-start mb-3">
                <h3 className="text-xl font-bold text-gray-800">{p.name}</h3>
                <span className={`px-3 py-1 text-xs rounded-full text-white ${getStatusColor(p.status)}`}>
                    {p.status}
                </span>
            </div>

            {/* DESCRIPTION */}
            <p className="text-sm text-gray-500 mb-3 border-b pb-2">{p.desc}</p>

            {/* DATES */}
            <div className="grid grid-cols-2 text-xs text-gray-600 mb-3">
                <p><strong>Start:</strong> {p.startDate}</p>
                <p><strong>Deadline:</strong> {p.deadlineDate}</p>
            </div>

            {/* PROGRESS */}
            <div className="text-sm mb-2">Progress: {p.progress}%</div>

            <div className="w-full bg-gray-200 rounded-full h-2.5">
                <div
                    className="h-2.5 rounded-full"
                    style={{ width: `${p.progress}%`, background: getProgressBarColor() }}
                ></div>
            </div>

            {/* ACCESS FOR DEVELOPER BUTTON */}
            <button
                onClick={() => setOpenProjectId(isDevOpen ? null : p.id)}
                className="mt-4 w-full py-2 rounded bg-indigo-50 text-indigo-700 font-medium hover:bg-indigo-100 transition"
            >
                {isDevOpen ? "Close Developer Tools" : "Access for Developer"}
            </button>

            {/* VIEW DETAILS BUTTON */}
            <button
                onClick={() => setOpenProjectId(isDetailsOpen ? null : p.id + "-details")}
                className="mt-2 w-full py-2 rounded bg-gray-100 text-gray-700 font-medium hover:bg-gray-200 transition"
            >
                {isDetailsOpen ? "Close Details" : "View Details"}
            </button>
            
            {/* DEVELOPER DROPDOWN */}
            {isDevOpen && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg border">

                    {/* STATUS */}
                    <div className="mb-4">
                        <p className="font-semibold mb-1">Change Status</p>
                        <select
                            value={tempStatus}
                            onChange={(e) => setTempStatus(e.target.value)}
                            className="w-full border p-2 rounded text-sm"
                        >
                            {statusOptions.map((s, idx) => (
                                <option key={idx} value={s}>{s}</option>
                            ))}
                        </select>
                    </div>

                    {/* PROGRESS */}
                    <div className="mb-4">
                        <p className="font-semibold mb-1">Edit Progress: {tempProgress}%</p>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            value={tempProgress}
                            onChange={(e) => setTempProgress(e.target.value)}
                            className="w-full"
                        />
                    </div>

                    {/* FILE UPLOAD */}
                    <div className="mb-4">
                        <p className="font-semibold mb-1">Upload Files</p>
                        <input
                            type="file"
                            multiple
                            onChange={(e) => setTempFiles(e.target.files)}
                            className="w-full border p-2 text-sm rounded"
                        />
                    </div>

                    {/* SAVE */}
                    <button
                        onClick={handleSave}
                        className="mt-2 w-full bg-blue-600 text-white py-2 rounded font-semibold"
                    >
                        Save Changes
                    </button>
                </div>
            )}

            {/* DETAILS DROPDOWN - FIXED WITH OPTIONAL CHAINING */}
            {isDetailsOpen && (
                <div className="mt-4 p-4 bg-white rounded-lg border shadow flex-grow">
                    
                    {/* TOP CLOSING BUTTON */}
                    <button
                        onClick={() => setOpenProjectId(null)}
                        className="w-full py-2 rounded bg-red-600 text-white font-medium hover:bg-red-700 transition mb-3"
                    >
                        Close Details
                    </button>

                    {/* ADMIN BUTTON (Placeholder for employee view) */}
                    <div
                        className="w-full py-2 rounded text-center bg-gray-100 text-indigo-700 font-medium mb-4 cursor-default"
                    >
                        Manage (Admin)
                    </div>

                    {/* PROJECT DETAILS BLOCK */}
                    <div className="bg-white p-4 border rounded shadow-md">
                        <h4 className="text-xl font-bold mb-3">Project Details</h4>

                        <p className="text-base mb-2">
                            <strong className="font-bold">Name:</strong> {p.name}
                        </p>
                        <p className="text-base mb-2">
                            <strong className="font-bold">Description:</strong> {p.desc}
                        </p>
                        <p className="text-base mb-2">
                            <strong className="font-bold">Start:</strong> {p.startDate}
                        </p>
                        <p className="text-base mb-2">
                            <strong className="font-bold">Deadline:</strong> {p.deadlineDate}
                        </p>

                        <p className="text-base mb-2">
                            <strong className="font-bold">Status:</strong>{" "}
                            <span className="text-indigo-600">{p.status}</span>
                        </p>
                        <p className="text-base mb-2">
                            <strong className="font-bold">Progress:</strong> {p.progress}%
                        </p>

                        <p className="text-base mb-2">
                            <strong className="font-bold">Team Lead:</strong> {getUserName(p.teamLeadId)}
                        </p>
                        <p className="text-base mb-2">
                            <strong className="font-bold">Developers:</strong> {p.developerIds?.map(getUserName).join(", ") || "None"}
                        </p>
                        
                        {/* File Preview Section - FIX IS HERE */}
                        {/* Check p.files for existence and length before rendering */}
                        {p.files && p.files.length > 0 && (
                            <div className="mt-4 border-t pt-3">
                                <p className="font-semibold text-sm mb-2">Uploaded Files:</p>
                                <div className="space-y-2">
                                    {/* USE OPTIONAL CHAINING to safely map files */}
                                    {p.files?.map((file, idx) => ( 
                                        <div key={idx} className="text-sm flex justify-between items-center bg-gray-50 p-2 rounded">
                                            <span className="truncate">📄 {file.name}</span>
                                            <button
                                                onClick={() => handlePreviewFile(file.url)}
                                                className="text-indigo-600 hover:text-indigo-800 text-xs font-semibold whitespace-nowrap ml-2"
                                            >
                                                Preview
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                        
                        {/* BOTTOM CLOSING BUTTON */}
                        <button
                            onClick={() => setOpenProjectId(null)}
                            className="mt-4 w-full py-2 bg-red-600 text-white rounded hover:bg-red-700 transition font-medium"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}