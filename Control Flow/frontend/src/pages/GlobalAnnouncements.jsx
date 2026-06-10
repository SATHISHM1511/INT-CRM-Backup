// src/pages/GlobalAnnouncement.jsx

import React, { useState, useMemo, useEffect } from "react";
import DashboardLayout from "../layouts/DashboardLayout";
import {
    Megaphone,
    Search,
    Calendar,
    Eye,
    Edit,
    Trash2,
    Download,
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    Clock,
    AlertTriangle,
    Info,
    XCircle,
} from "lucide-react";
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

/* ---------------------------------------------------
   REUSABLE UI BITS (Page Specific)
---------------------------------------------------- */

const Modal = ({ isOpen, onClose, title, children, size = 'md' }) => {
    if (!isOpen) return null;

    const sizeClasses = {
        sm: 'max-w-md',
        md: 'max-w-2xl',
        lg: 'max-w-4xl'
    };

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4 overflow-y-auto">
            <div className={`glass-card ${sizeClasses[size]} w-full my-8 !p-0 overflow-hidden animate-in fade-in zoom-in-95 duration-200`}>
                <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5">
                    <h3 className="text-2xl font-bold text-text-primary">{title}</h3>
                    <button onClick={onClose} className="text-text-muted hover:text-white transition-colors">
                        <XCircle size={24} />
                    </button>
                </div>
                <div className="p-6">
                    {children}
                </div>
            </div>
        </div>
    );
};

const StatusBadge = ({ status }) => {
    const s = status.toLowerCase();
    if (s === "active") {
        return (
            <Badge variant="success" icon={CheckCircle2}>
                Active
            </Badge>
        );
    }
    if (s === "scheduled") {
        return (
            <Badge variant="warning" icon={Clock}>
                Scheduled
            </Badge>
        );
    }
    if (s === "draft") {
        return (
            <Badge variant="neutral">
                Draft
            </Badge>
        );
    }
    if (s === "expired") {
        return (
            <Badge variant="neutral">
                Expired
            </Badge>
        );
    }
    return <Badge>{status}</Badge>;
};

const PriorityBadge = ({ priority }) => {
    const p = priority.toLowerCase();

    const variantMap = {
        high: 'error',
        medium: 'warning',
        low: 'success'
    };

    return (
        <Badge variant={variantMap[p] || 'default'}>
            {priority}
        </Badge>
    );
};

/* ---------------------------------------------------
   MOCK DATA
---------------------------------------------------- */

/* ---------------------------------------------------
   PAGE COMPONENT
---------------------------------------------------- */
import { socket } from "../services/socket";
import { fetchWithAuth } from "../utils/api";

function GlobalAnnouncementContent() {
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [priorityFilter, setPriorityFilter] = useState("all");
    const [dateFilter, setDateFilter] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [announcements, setAnnouncements] = useState([]);

    const [showViewModal, setShowViewModal] = useState(false);
    const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);

    const ITEMS_PER_PAGE = 5;

    // FETCH DATA
    const loadAnnouncements = async () => {
        try {
            const data = await fetchWithAuth("/announcements");
            // Map DB fields to UI expected fields
            const mapped = data.map(a => ({
                ...a,
                summary: a.content || a.summary, // content in DB, summary in UI
                scheduledFor: a.scheduled_at ? new Date(a.scheduled_at).toLocaleString() : "—",
                publishedOn: a.published_at ? new Date(a.published_at).toLocaleString() : "—",
                views: a.views || 0,
                // Formatted ID
                id: `ANN-${String(a.id).padStart(3, '0')}`,
                real_id: a.id
            }));
            setAnnouncements(mapped);
        } catch (err) {
            console.error("Failed to fetch announcements", err);
        }
    };

    // Increment view count
    const handleView = async (announcement) => {
        setSelectedAnnouncement(announcement);
        setShowViewModal(true);
        try {
            await fetchWithAuth(`/announcements/${announcement.real_id || announcement.id.replace('ANN-', '').replace(/^0+/, '')}/views`, { method: "POST" });
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        loadAnnouncements();

        socket.connect();
        const events = ["announcement_added", "announcement_updated", "announcement_deleted"];
        events.forEach(evt => socket.on(evt, loadAnnouncements));

        return () => {
            events.forEach(evt => socket.off(evt));
            socket.disconnect();
        };
    }, []);

    const stats = useMemo(() => {
        const total = announcements.length;
        const active = announcements.filter((a) => a.status === "Active").length;
        const scheduled = announcements.filter((a) => a.status === "Scheduled").length;
        const totalViews = announcements.reduce((sum, a) => sum + (a.views || 0), 0);

        return { total, active, scheduled, totalViews };
    }, [announcements]);

    const filteredAnnouncements = useMemo(() => {
        const term = searchTerm.toLowerCase();

        return announcements.filter((a) => {
            if (statusFilter !== "all" && a.status?.toLowerCase() !== statusFilter) {
                return false;
            }
            if (priorityFilter !== "all" && a.priority?.toLowerCase() !== priorityFilter) {
                return false;
            }

            // DATE FILTER
            if (dateFilter) {
                const getDateString = (d) => {
                    if (!d) return null;
                    const dateObj = new Date(d);
                    const year = dateObj.getFullYear();
                    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
                    const day = String(dateObj.getDate()).padStart(2, '0');
                    return `${year}-${month}-${day}`;
                };

                const pub = getDateString(a.published_at);
                const sched = getDateString(a.scheduled_at);

                // Show if either specific date matches the filter
                if (pub !== dateFilter && sched !== dateFilter) {
                    return false;
                }
            }

            if (!term) return true;
            return (
                a.title.toLowerCase().includes(term) ||
                (a.summary || "").toLowerCase().includes(term) ||
                (a.audience || "").toLowerCase().includes(term) ||
                String(a.id).toLowerCase().includes(term)
            );
        });
    }, [searchTerm, statusFilter, priorityFilter, dateFilter, announcements]);

    const totalPages = Math.ceil(filteredAnnouncements.length / ITEMS_PER_PAGE) || 1;

    const paginated = useMemo(() => {
        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        return filteredAnnouncements.slice(start, start + ITEMS_PER_PAGE);
    }, [filteredAnnouncements, currentPage]);

    const handlePageChange = (page) => {
        if (page >= 1 && page <= totalPages) setCurrentPage(page);
    };

    return (
        <div className="space-y-6">
            {/* STATS ROW */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
                <Card className="p-5 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                        <Megaphone className="text-text-primary" size={22} />
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide">
                            Total Announcements
                        </p>
                        <p className="text-2xl font-bold text-text-primary mt-1">{stats.total}</p>
                    </div>
                </Card>

                <Card className="p-5 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-teal/10">
                        <CheckCircle2 className="text-teal" size={22} />
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide">
                            Active
                        </p>
                        <p className="text-2xl font-bold text-text-primary mt-1">{stats.active}</p>
                    </div>
                </Card>

                <Card className="p-5 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-blue-900/20">
                        <Clock className="text-blue-500" size={22} />
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide">
                            Scheduled
                        </p>
                        <p className="text-2xl font-bold text-text-primary mt-1">{stats.scheduled}</p>
                    </div>
                </Card>

                <Card className="p-5 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-gold/10">
                        <Eye className="text-gold" size={22} />
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide">
                            Total Views
                        </p>
                        <p className="text-2xl font-bold text-text-primary mt-1">
                            {stats.totalViews.toLocaleString()}
                        </p>
                    </div>
                </Card>
            </div>

            {/* FILTER BAR */}
            <Card>
                <div className="flex flex-col lg:flex-row gap-4 items-center">
                    {/* Search */}
                    <div className="relative flex-1 w-full">
                        <Search
                            size={18}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                        />
                        <input
                            type="text"
                            placeholder="Search announcements..."
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal placeholder-text-muted"
                        />
                    </div>

                    {/* Status */}
                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setCurrentPage(1);
                        }}
                        className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-text-primary text-sm min-w-[150px] focus:outline-none focus:ring-2 focus:ring-teal/30 [&>option]:text-navy"
                    >
                        <option value="all">All Status</option>
                        <option value="active">Active</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="draft">Draft</option>
                        <option value="expired">Expired</option>
                    </select>

                    {/* Priority */}
                    <select
                        value={priorityFilter}
                        onChange={(e) => {
                            setPriorityFilter(e.target.value);
                            setCurrentPage(1);
                        }}
                        className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-text-primary text-sm min-w-[150px] focus:outline-none focus:ring-2 focus:ring-teal/30 [&>option]:text-navy"
                    >
                        <option value="all">All Priorities</option>
                        <option value="info">Info</option>
                        <option value="critical">Critical</option>
                        <option value="general">General</option>
                    </select>

                    {/* Date filter - Functional Date Picker */}
                    <div className="relative">
                        <Calendar
                            size={18}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
                        />
                        <input
                            type="date"
                            value={dateFilter}
                            onChange={(e) => {
                                setDateFilter(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="pl-9 pr-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-text-primary text-sm w-36 focus:outline-none focus:ring-2 focus:ring-teal/30 placeholder-text-muted"
                        />
                    </div>

                    {/* Export */}
                    <Button
                        variant="primary"
                        icon={Download}
                        className="whitespace-nowrap"
                    >
                        Export Logs
                    </Button>
                </div>
            </Card>

            {/* TABLE */}
            <Card className="!p-0 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full text-sm text-left">
                        <thead>
                            <tr className="bg-white/5 border-b border-white/10 text-text-secondary">
                                <th className="py-3.5 px-5 font-semibold">
                                    Announcement
                                </th>
                                <th className="py-3.5 px-5 font-semibold">
                                    Audience
                                </th>
                                <th className="py-3.5 px-5 font-semibold">
                                    Name
                                </th>
                                <th className="py-3.5 px-5 font-semibold">
                                    Company Name
                                </th>
                                <th className="py-3.5 px-5 font-semibold">
                                    Status
                                </th>
                                <th className="py-3.5 px-5 font-semibold">
                                    Priority
                                </th>
                                <th className="py-3.5 px-5 font-semibold">
                                    Type
                                </th>
                                <th className="py-3.5 px-5 font-semibold">
                                    Published / Scheduled
                                </th>
                                <th className="py-3.5 px-5 font-semibold">
                                    Views
                                </th>
                                <th className="text-right py-3.5 px-5 font-semibold">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginated.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={10}
                                        className="py-10 px-5 text-center text-text-muted text-sm"
                                    >
                                        No announcements match your filters.
                                    </td>
                                </tr>
                            )}

                            {paginated.map((a) => (
                                <tr
                                    key={a.id}
                                    className="border-t border-white/5 hover:bg-white/5 transition-colors"
                                >
                                    <td className="py-4 px-5 align-top">
                                        <div className="flex flex-col gap-1">
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-medium text-text-muted">
                                                    {a.id}
                                                </span>
                                                <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-white/10 text-text-primary">
                                                    <Megaphone size={14} />
                                                </span>
                                            </div>
                                            <p className="font-semibold text-text-primary">
                                                {a.title}
                                            </p>
                                            <p className="text-xs text-text-secondary line-clamp-2">
                                                {a.summary}
                                            </p>
                                        </div>
                                    </td>

                                    <td className="py-4 px-5 align-top">
                                        <span className="text-xs font-semibold text-text-secondary bg-white/10 px-2.5 py-1 rounded-full">
                                            {a.audience}
                                        </span>
                                    </td>

                                    <td className="py-4 px-5 align-top">
                                        <span className="text-sm text-text-primary">
                                            {a.name || "—"}
                                        </span>
                                    </td>

                                    <td className="py-4 px-5 align-top">
                                        <span className="text-sm text-text-primary">
                                            {a.company_name || "—"}
                                        </span>
                                    </td>

                                    <td className="py-4 px-5 align-top">
                                        <StatusBadge status={a.status} />
                                    </td>

                                    <td className="py-4 px-5 align-top">
                                        <PriorityBadge priority={a.priority} />
                                    </td>

                                    <td className="py-4 px-5 align-top">
                                        <span className="text-xs font-medium text-text-secondary bg-white/5 px-2 py-1 rounded-full border border-white/10">
                                            {a.type}
                                        </span>
                                    </td>

                                    <td className="py-4 px-5 align-top">
                                        <div className="flex flex-col gap-1 text-xs text-text-muted">
                                            <div className="flex items-center gap-1">
                                                <Clock size={14} className="text-text-secondary" />
                                                <span>
                                                    {a.publishedOn !== "—"
                                                        ? a.publishedOn
                                                        : a.scheduledFor}
                                                </span>
                                            </div>
                                            <span className="text-[10px] uppercase tracking-wide text-text-secondary">
                                                {a.publishedOn !== "—" ? "Published" : "Scheduled"}
                                            </span>
                                        </div>
                                    </td>

                                    <td className="py-4 px-5 align-top">
                                        <span className="font-semibold text-text-primary">
                                            {a.views.toLocaleString()}
                                        </span>
                                    </td>

                                    <td className="py-4 px-5 align-top">
                                        <div className="flex justify-end gap-2">
                                            <Button
                                                variant="ghost"
                                                className="!p-1.5"
                                                onClick={() => handleView(a)}
                                            >
                                                <Eye size={16} />
                                            </Button>
                                            <Button variant="ghost" className="!p-1.5"><Edit size={16} /></Button>
                                            <Button
                                                variant="ghost"
                                                className="!p-1.5 max-w-fit text-red-500 hover:text-red-400 hover:bg-red-500/10"
                                                onClick={async () => {
                                                    if (window.confirm("Are you sure you want to delete this announcement?")) {
                                                        try {
                                                            await fetchWithAuth(`/announcements/${a.real_id || a.id.replace('ANN-', '').replace(/^0+/, '')}`, { method: "DELETE" });
                                                        } catch (e) { console.error(e); }
                                                    }
                                                }}
                                            >
                                                <Trash2 size={16} />
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination footer */}
                <div className="flex items-center justify-between px-5 py-3 border-t border-white/10 text-xs text-text-muted">
                    <span>
                        Showing{" "}
                        {filteredAnnouncements.length === 0
                            ? 0
                            : (currentPage - 1) * ITEMS_PER_PAGE + 1}{" "}
                        -{" "}
                        {Math.min(
                            currentPage * ITEMS_PER_PAGE,
                            filteredAnnouncements.length
                        )}{" "}
                        of {filteredAnnouncements.length} announcements
                    </span>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={currentPage === 1}
                            onClick={() => handlePageChange(currentPage - 1)}
                            className="p-1.5 rounded-lg border border-white/10 text-white disabled:opacity-40 hover:bg-white/5"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <span className="px-3 py-1 rounded-lg bg-teal text-white text-xs font-semibold">
                            {currentPage}
                        </span>
                        <button
                            type="button"
                            disabled={currentPage === totalPages}
                            onClick={() => handlePageChange(currentPage + 1)}
                            className="p-1.5 rounded-lg border border-white/10 text-white disabled:opacity-40 hover:bg-white/5"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            </Card>

            {/* VIEW DETAILS MODAL */}
            <Modal
                isOpen={showViewModal}
                onClose={() => setShowViewModal(false)}
                title={`Announcement Details: ${selectedAnnouncement?.id}`}
                size="lg"
            >
                {selectedAnnouncement && (
                    <div className="space-y-6">
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="text-2xl font-bold text-teal">{selectedAnnouncement.id}</span>
                            <PriorityBadge priority={selectedAnnouncement.priority} />
                            <StatusBadge status={selectedAnnouncement.status} />
                            <span className="text-xs font-semibold text-text-secondary bg-white/10 px-2.5 py-1 rounded-full">
                                {selectedAnnouncement.type}
                            </span>
                        </div>

                        <div>
                            <h3 className="text-xl font-bold text-text-primary mb-3">{selectedAnnouncement.title}</h3>
                            <p className="text-text-secondary border-l-4 border-text-muted pl-4 py-3 bg-white/5 rounded-r-lg">
                                {selectedAnnouncement.summary}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <p className="text-xs font-bold text-text-muted mb-1">Audience</p>
                                <p className="font-semibold text-text-primary truncate">{selectedAnnouncement.audience}</p>
                            </div>

                            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <p className="text-xs font-bold text-text-muted mb-1">Company</p>
                                <p className="font-semibold text-text-primary truncate">{selectedAnnouncement.company_name || "-"}</p>
                            </div>

                            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <p className="text-xs font-bold text-text-muted mb-1">Created By</p>
                                <p className="font-semibold text-text-primary truncate">{selectedAnnouncement.name || "-"}</p>
                            </div>

                            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <p className="text-xs font-bold text-text-muted mb-1">Total Views</p>
                                <p className="font-semibold text-text-primary">{selectedAnnouncement.views}</p>
                            </div>

                            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <p className="text-xs font-bold text-text-muted mb-1">Published On</p>
                                <p className="font-semibold text-text-primary">
                                    {selectedAnnouncement.publishedOn}
                                </p>
                            </div>

                            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <p className="text-xs font-bold text-text-muted mb-1">Scheduled For</p>
                                <p className="font-semibold text-text-primary">
                                    {selectedAnnouncement.scheduledFor}
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}

/* ---------------------------------------------------
   MAIN EXPORT – used in router at /super-admin/announcements
---------------------------------------------------- */

export default function GlobalAnnouncement() {
    return (
        <DashboardLayout
            title="Announcements"
            subtitle="Overview of all system announcements."
        >
            <GlobalAnnouncementContent />
        </DashboardLayout>
    );
}
