import React, { useState, useEffect } from "react";
import { useSocket } from "../../context/SocketContext";
import { useNotification } from "../../context/NotificationContext";
import DocumentProjectCard from "../../components/common/DocumentProjectCard";

export default function EmployeeDocuments() {
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState(""); // Search State

    const { showNotification } = useNotification();
    const socket = useSocket();
    const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
    const currentUser = storedUser ? JSON.parse(storedUser) : null;

    // FETCH DATA
    const fetchData = async () => {
        if (!currentUser) return;
        try {
            setLoading(true);
            const res = await fetch("/api/projects", {
                headers: { "Authorization": `Bearer ${currentUser.token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setProjects(data);
            }
        } catch (err) {
            console.error("Fetch Data Error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // SOCKET LISTENERS
    useEffect(() => {
        if (!socket) return;
        const handleUpdate = (data) => {
            if (['project_created', 'project_updated', 'project_deleted'].includes(data.type)) {
                fetchData();
            }
        };
        socket.on("dashboard-update", handleUpdate);
        return () => socket.off("dashboard-update", handleUpdate);
    }, [socket]);

    // UPLOAD HANDLER
    const handleUpload = async (projectId, file) => {
        try {
            const formData = new FormData();
            formData.append("file", file);

            const res = await fetch(`/api/projects/${projectId}/upload`, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${currentUser.token}`
                },
                body: formData
            });

            if (!res.ok) throw new Error("Upload failed");
            showNotification({ title: "Success", message: "File uploaded successfully", type: "success" });
            // Socket will trigger refresh, but we can also opt update locally if needed. 
            // Socket is reliable enough here.

        } catch (err) {
            showNotification({ title: "Error", message: err.message, type: "error" });
        }
    };

    // DELETE HANDLER
    const handleDelete = async (projectId, docId) => {
        if (!window.confirm("Are you sure you want to delete this document?")) return;
        try {
            const res = await fetch(`/api/projects/${projectId}/documents/${docId}`, {
                method: "DELETE",
                headers: {
                    "Authorization": `Bearer ${currentUser.token}`
                }
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "Delete failed");
            }
            showNotification({ title: "Success", message: "File deleted successfully", type: "success" });

        } catch (err) {
            showNotification({ title: "Error", message: err.message, type: "error" });
        }
    };

    if (!currentUser) return <div className="p-8">Please log in.</div>;

    return (
        <div className="p-6 md:p-8 bg-gray-50 min-h-screen font-sans">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800 tracking-tight">Project Documents</h1>
                    <p className="text-gray-500 mt-1">Manage documentation for your assigned projects</p>
                </div>
                {/* SEARCH BAR */}
                <div className="relative w-full md:w-72">
                    <input
                        type="text"
                        placeholder="Search projects..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-sm"
                    />
                    <span className="absolute left-3 top-2.5 text-gray-400">🔍</span>
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center items-center h-64 text-gray-400">Loading documents...</div>
            ) : (
                <div className="doc-projects-grid">
                    {projects.length === 0 ? (
                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
                            <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">📂</div>
                            <h3 className="text-xl font-semibold text-gray-800">No Projects Found</h3>
                            <p className="text-gray-500 mt-2">You don't have any projects with documentation access.</p>
                        </div>
                    ) : (
                        projects
                            .filter(p => (p.title || p.name || "").toLowerCase().includes(searchTerm.toLowerCase()))
                            .map(project => (
                                <DocumentProjectCard
                                    key={project.id}
                                    project={project}
                                    onUpload={handleUpload}
                                    onDelete={handleDelete}
                                    canUpload={true}
                                    canDelete={true} // Component will also check generic logic if needed, or we enforce strictness in backend
                                />
                            ))
                    )}
                </div>
            )}
        </div>
    );
}
