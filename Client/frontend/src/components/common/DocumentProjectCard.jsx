import { useState, useRef } from "react";
import {
    Folder, Upload, Eye, Download, X, FileText, File,
    ImageIcon, User, Calendar, Archive, Trash2
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export default function DocumentProjectCard({ project, onUpload, onDelete, canUpload = false, canDelete = false }) {
    const fileInputRef = useRef(null);
    const [isUploading, setIsUploading] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [isZipping, setIsZipping] = useState(false);
    const { user } = useAuth();

    /* ── helpers ── */
    const formatDate = (ds) => {
        if (!ds) return "N/A";
        return new Date(ds).toLocaleDateString("en-GB"); // DD/MM/YYYY
    };

    const getFileIcon = (mimeType = "", fileName = "") => {
        const mt = mimeType.toLowerCase();
        const fn = fileName.toLowerCase();
        if (mt.includes("image") || /\.(png|jpg|jpeg|gif|webp|svg)$/.test(fn))
            return <ImageIcon size={18} className="text-blue-400" />;
        if (mt.includes("pdf") || fn.endsWith(".pdf"))
            return <FileText size={18} className="text-red-400" />;
        if (mt.includes("word") || /\.(doc|docx)$/.test(fn))
            return <FileText size={18} className="text-blue-500" />;
        if (mt.includes("sheet") || /\.(xls|xlsx|csv)$/.test(fn))
            return <FileText size={18} className="text-green-500" />;
        return <File size={18} className="text-slate-400" />;
    };

    const statusStyle = (status) => {
        if (status === "Completed") return "bg-emerald-100 text-emerald-700";
        if (status === "In Progress") return "bg-blue-100 text-blue-700";
        return "bg-slate-100 text-slate-600";
    };

    /* ── upload ── */
    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (onUpload) {
            setIsUploading(true);
            await onUpload(project.id, file);
            setIsUploading(false);
        }
        e.target.value = null;
    };

    /* ── open / view file ── */
    const openFile = (filePath) => {
        if (window.electron?.openDocument) window.electron.openDocument(filePath);
        else window.open(filePath, "_blank");
    };

    /* ── group documents by uploader ── */
    const docs = project.documents || [];
    const grouped = docs.reduce((acc, doc) => {
        const key = doc.uploaded_by_name || "Unknown";
        if (!acc[key]) acc[key] = [];
        acc[key].push(doc);
        return acc;
    }, {});
    const uploaderNames = Object.keys(grouped);

    /* ── ZIP download ── */
    const downloadZip = async () => {
        if (docs.length === 0) return;
        setIsZipping(true);
        try {
            /* Dynamic import so JSZip is only loaded when needed */
            const JSZip = (await import("jszip")).default;
            const zip = new JSZip();
            const folder = zip.folder(project.title || `project-${project.id}`);

            await Promise.all(
                docs.map(async (doc) => {
                    try {
                        const resp = await fetch(doc.file_path);
                        if (!resp.ok) throw new Error("fetch failed");
                        const blob = await resp.blob();
                        folder.file(doc.file_name || "file", blob);
                    } catch {
                        /* skip failed file */
                    }
                })
            );

            const content = await zip.generateAsync({ type: "blob" });
            const url = URL.createObjectURL(content);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${project.title || "project"}-documents.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (err) {
            console.error("ZIP Error:", err);
            alert("Failed to create ZIP. Please try again.");
        } finally {
            setIsZipping(false);
        }
    };

    return (
        <>
            {/* ═══════════════════════════════════════
                FOLDER CARD
            ═══════════════════════════════════════ */}
            <div className="doc-folder-card">

                {/* ── Tab / Folder Header ── */}
                <div className="doc-folder-tab">
                    <div className="doc-folder-tab-inner">
                        <Folder size={18} className="doc-folder-icon" />
                        <span className="doc-folder-title">{project.title}</span>
                    </div>
                    <span className={`doc-status-badge ${statusStyle(project.status)}`}>
                        {project.status || "Active"}
                    </span>
                </div>

                {/* ── Card Body ── */}
                <div className="doc-folder-body">
                    {/* Meta row */}
                    <div className="doc-meta-row" style={{ flexDirection: 'column', gap: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {project.team_leader_photo ? (
                                <img
                                    src={project.team_leader_photo}
                                    alt="TL"
                                    style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }}
                                    className="border shadow-sm border-gray-200 dark:border-gray-600"
                                />
                            ) : (
                                <div style={{
                                    width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#e0e7ff', color: '#4f46e5',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '14px'
                                }}>
                                    {(project.team_leader_name || "N").charAt(0).toUpperCase()}
                                </div>
                            )}
                            <span style={{ fontWeight: '500' }} className="text-slate-800 dark:text-slate-200">
                                TL: {project.team_leader_name || "N/A"}
                            </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                            <span className="doc-meta-item">
                                <Calendar size={13} />
                                Start: {formatDate(project.start_date)}
                            </span>
                            <span className="doc-meta-item">
                                <Calendar size={13} />
                                Due: {formatDate(project.deadline)}
                            </span>
                        </div>
                    </div>

                    {/* Description */}
                    {project.overview && (
                        <p className="doc-overview">{project.overview}</p>
                    )}

                    {/* ── Documents Section ── */}
                    <div className="doc-section">
                        <div className="doc-section-header">
                            <span className="doc-section-label">PROJECT DOCUMENTS</span>
                        </div>

                        <div className="doc-actions-row">
                            {/* Upload Button (green-ish / primary) */}
                            {canUpload && (
                                <>
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        className="hidden"
                                        onChange={handleFileChange}
                                    />
                                    <button
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploading}
                                        className="doc-btn doc-btn-upload"
                                        id={`upload-btn-${project.id}`}
                                    >
                                        <Upload size={15} />
                                        {isUploading ? "Uploading…" : "Upload Document"}
                                    </button>
                                </>
                            )}

                            {/* View Button (accent / red-ish per spec marking) */}
                            <button
                                onClick={() => setShowModal(true)}
                                className="doc-btn doc-btn-view"
                                id={`view-btn-${project.id}`}
                            >
                                <Eye size={15} />
                                View Documents
                                {docs.length > 0 && (
                                    <span className="doc-count-badge">{docs.length}</span>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* ═══════════════════════════════════════
                VIEW DOCUMENTS MODAL
            ═══════════════════════════════════════ */}
            {showModal && (
                <div
                    className="doc-modal-backdrop"
                    onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}
                >
                    <div className="doc-modal">
                        {/* Modal Header */}
                        <div className="doc-modal-header">
                            <div className="doc-modal-title-row">
                                <Folder size={22} className="doc-folder-icon" />
                                <h2 className="doc-modal-title">{project.title}</h2>
                            </div>
                            <button
                                className="doc-modal-close"
                                onClick={() => setShowModal(false)}
                                title="Close"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* ── Download entire project as ZIP ── */}
                        {docs.length > 0 && (
                            <div className="doc-modal-zip-bar">
                                <button
                                    onClick={downloadZip}
                                    disabled={isZipping}
                                    className="doc-zip-btn"
                                    id={`zip-btn-${project.id}`}
                                >
                                    <Archive size={16} />
                                    {isZipping ? "Creating ZIP…" : "Download Entire Project (ZIP)"}
                                </button>
                                <span className="doc-zip-hint">{docs.length} file{docs.length !== 1 ? "s" : ""} total</span>
                            </div>
                        )}

                        {/* ── Modal Body ── */}
                        <div className="doc-modal-body">
                            {docs.length === 0 ? (
                                <div className="doc-empty-state">
                                    <Folder size={40} className="text-slate-300" />
                                    <p className="doc-empty-text">No documents uploaded yet.</p>
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    {uploaderNames.map((uploaderName) => {
                                        let userPhoto = null;
                                        if (uploaderName === project.team_leader_name) {
                                            userPhoto = project.team_leader_photo;
                                        } else if (project.members) {
                                            const member = project.members.find(m => m.employee_name === uploaderName);
                                            if (member && member.employee_photo) userPhoto = member.employee_photo;
                                        }

                                        if (!userPhoto && user && uploaderName === user.name) {
                                            userPhoto = user.photo;
                                        }

                                        if (!userPhoto && project.replies) {
                                            const replyMatch = project.replies.find(r => r.user_name === uploaderName);
                                            if (replyMatch && replyMatch.user_photo) userPhoto = replyMatch.user_photo;
                                        }

                                        return (
                                            <div key={uploaderName} className="doc-user-group">
                                                {/* User label */}
                                                <div className="doc-user-label" style={{ paddingLeft: '14px', gap: '10px' }}>
                                                    {userPhoto ? (
                                                        <img
                                                            src={userPhoto}
                                                            alt={uploaderName}
                                                            style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                                                            className="border shadow-sm border-gray-200 dark:border-gray-600"
                                                        />
                                                    ) : (
                                                        <div style={{
                                                            width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#e0e7ff', color: '#4f46e5',
                                                            display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '14px',
                                                            flexShrink: 0
                                                        }}>
                                                            {(uploaderName || "N").charAt(0).toUpperCase()}
                                                        </div>
                                                    )}
                                                    <span className="doc-user-name" style={{ fontSize: '0.9rem' }}>{uploaderName}</span>
                                                    <span className="doc-user-count">
                                                        {grouped[uploaderName].length} file{grouped[uploaderName].length !== 1 ? "s" : ""}
                                                    </span>
                                                </div>

                                                {/* Files for this user */}
                                                <div className="doc-files-list">
                                                    {grouped[uploaderName].map((doc) => (
                                                        <div key={doc.id} className="doc-file-row">
                                                            {/* File info */}
                                                            <div className="doc-file-info">
                                                                <span className="doc-file-icon">
                                                                    {getFileIcon(doc.file_type, doc.file_name)}
                                                                </span>
                                                                <div className="doc-file-meta">
                                                                    <p
                                                                        className="doc-file-name"
                                                                        title={doc.file_name}
                                                                    >
                                                                        {doc.file_name}
                                                                    </p>
                                                                    <p className="doc-file-date">
                                                                        {formatDate(doc.uploaded_at)}
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            {/* Actions */}
                                                            <div className="doc-file-actions">
                                                                <button
                                                                    onClick={() => openFile(doc.file_path)}
                                                                    className="doc-file-btn doc-file-btn-view"
                                                                    title="View"
                                                                >
                                                                    <Eye size={14} />
                                                                    View
                                                                </button>
                                                                <a
                                                                    href={doc.file_path}
                                                                    download
                                                                    className="doc-file-btn doc-file-btn-dl"
                                                                    title="Download"
                                                                >
                                                                    <Download size={14} />
                                                                    Download
                                                                </a>
                                                                {canDelete && (
                                                                    <button
                                                                        onClick={() => onDelete && onDelete(project.id, doc.id)}
                                                                        className="doc-file-btn doc-file-btn-del"
                                                                        title="Delete"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                        Delete
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
