// src/pages/SupportApp.jsx
import React, { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import {
    Headphones,
    Ticket,
    MessageSquare,
    BarChart3,
    Search,
    Filter,
    Clock,
    User,
    Building2,
    AlertCircle,
    CheckCircle,
    XCircle,
    Send,
    ChevronLeft,
    ChevronRight,
    Eye,
    Edit,
    UserPlus,
    Zap,
    Trash2,
    Shield,
    AlertTriangle,
    Paperclip
} from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { io } from "socket.io-client";

// CRM Server URL for Data and Socket
const CRM_SERVER_URL = import.meta.env.VITE_CRM_BACKEND_URL;

// =====================================================
// REUSABLE UI COMPONENTS (Page Specific)
// =====================================================

const PriorityBadge = ({ priority }) => {
    const variantMap = {
        Low: 'neutral',
        Medium: 'default',
        High: 'warning',
        Critical: 'error'
    };
    return <Badge variant={variantMap[priority] || 'default'}>{priority}</Badge>;
};

const StatusBadge = ({ status }) => {
    const variantMap = {
        Pending: 'warning',
        Open: 'success',
        'In Progress': 'warning',
        Resolved: 'default',
        Closed: 'neutral'
    };
    return <Badge variant={variantMap[status] || 'default'}>{status}</Badge>;
};

const SearchInput = ({ value, onChange, placeholder = 'Search...' }) => (
    <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={20} />
        <input
            type="text"
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary placeholder-text-muted focus:border-teal outline-none"
        />
    </div>
);

const FilterBar = ({ companyFilter, setCompanyFilter, priorityFilter, setPriorityFilter, statusFilter, setStatusFilter, companies }) => (
    <div className="flex flex-wrap gap-4">
        <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            className="px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal [&>option]:text-navy"
        >
            <option value="all">All Companies</option>
            {companies.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal [&>option]:text-navy"
        >
            <option value="all">All Priorities</option>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
        </select>

        <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal [&>option]:text-navy"
        >
            <option value="all">All Status</option>
            <option value="Pending">Pending</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
        </select>
    </div>
);

const Pagination = ({ currentPage, totalPages, onPageChange }) => (
    <div className="flex items-center justify-between mt-6 flex-wrap">
        <span className="text-sm text-text-muted font-medium">Page {currentPage} of {Math.max(1, totalPages)}</span>
        <div className="flex gap-2">
            <button
                className="p-2 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-50 text-white"
                disabled={currentPage === 1}
                onClick={() => onPageChange(currentPage - 1)}
            >
                <ChevronLeft size={20} />
            </button>
            <button className="px-4 py-2 rounded-lg bg-teal text-white font-semibold">{currentPage}</button>
            <button
                className="p-2 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-50 text-white"
                disabled={currentPage >= totalPages}
                onClick={() => onPageChange(currentPage + 1)}
            >
                <ChevronRight size={20} />
            </button>
        </div>
    </div>
);

const Modal = ({ isOpen, onClose, title, children, size = 'md', danger = false }) => {
    if (!isOpen) return null;

    const sizeClasses = {
        sm: 'max-w-md',
        md: 'max-w-2xl',
        lg: 'max-w-4xl'
    };

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4 overflow-y-auto">
            <div className={`glass-card ${sizeClasses[size]} w-full my-8 !p-0 overflow-hidden`}>
                <div className="flex justify-between items-center p-6 border-b border-white/10 bg-white/5">
                    <h3 className={`text-2xl font-bold ${danger ? 'text-red-500' : 'text-text-primary'}`}>{title}</h3>
                    <button onClick={onClose} className="text-text-muted hover:text-white">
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

// =====================================================
// PAGE 1: SUPPORT DASHBOARD
// =====================================================

const SupportDashboard = ({ setActiveTab, setSelectedTicket, tickets }) => {
    const stats = useMemo(() => {
        const open = tickets.filter(t => t.status === "Open" || t.status === "Pending").length;
        const progress = tickets.filter(t => t.status === "In Progress").length;
        const resolved = tickets.filter(t => t.status === "Resolved" || t.status === "Closed").length;
        const critical = tickets.filter(t => t.priority === "Critical").length;

        return [
            { label: 'Open Tickets', value: open, icon: Ticket, color: 'text-teal' },
            { label: 'In Progress', value: progress, icon: Clock, color: 'text-gold' },
            { label: 'Total Resolved', value: resolved, icon: CheckCircle, color: 'text-green-500' },
            { label: 'Critical Issues', value: critical, icon: AlertCircle, color: 'text-red-500' }
        ];
    }, [tickets]);

    const recentTickets = tickets.slice(0, 5); // Already sorted by backend DESC

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {stats.map((stat, idx) => {
                    const Icon = stat.icon;
                    return (
                        <Card key={idx} className="hover:scale-[1.02] transition-transform duration-300">
                            <div className="flex items-start justify-between mb-3">
                                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                    <Icon size={24} className={stat.color} />
                                </div>
                            </div>
                            <p className="text-sm text-text-muted font-medium mb-1">{stat.label}</p>
                            <p className="text-2xl font-bold text-text-primary">{stat.value}</p>
                        </Card>
                    );
                })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                    <h3 className="text-xl font-bold text-text-primary mb-4">Tickets by Status</h3>
                    <div className="h-64 rounded-xl bg-gradient-to-br from-teal/5 to-white/5 border border-teal/10 flex items-center justify-center">
                        <div className="text-center">
                            <BarChart3 size={48} className="text-teal/40 mx-auto mb-2" />
                            <p className="text-text-muted font-medium">Visualization Placeholder</p>
                            <p className="text-sm text-text-secondary">Ticket distribution by status</p>
                        </div>
                    </div>
                </Card>

                <Card>
                    <h3 className="text-xl font-bold text-text-primary mb-4">Tickets by Company</h3>
                    <div className="h-64 rounded-xl bg-gradient-to-br from-gold/5 to-white/5 border border-gold/10 flex items-center justify-center">
                        <div className="text-center">
                            <Building2 size={48} className="text-gold/40 mx-auto mb-2" />
                            <p className="text-text-muted font-medium">Visualization Placeholder</p>
                            <p className="text-sm text-text-secondary">Ticket volume per company</p>
                        </div>
                    </div>
                </Card>
            </div>

            <Card>
                <h3 className="text-xl font-bold text-text-primary mb-4">Recent Tickets</h3>
                <div className="space-y-3">
                    {recentTickets.map(ticket => (
                        <div
                            key={ticket.id}
                            className="p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between"
                            onClick={() => {
                                setSelectedTicket(ticket);
                                setActiveTab('tickets');
                            }}
                        >
                            <div className="flex-1 min-w-0 mb-2 sm:mb-0">
                                <div className="flex items-center gap-3 mb-1">
                                    <span className="font-bold text-teal flex-shrink-0 text-xs">{ticket.id.slice(0, 8)}...</span>
                                    <span className="font-semibold text-text-primary truncate">{ticket.subject}</span>
                                </div>
                                <p className="text-sm text-text-muted">{ticket.company_name || 'No Company'}</p>
                            </div>
                            <div className="flex gap-2 flex-wrap sm:flex-nowrap">
                                <PriorityBadge priority={ticket.priority} />
                                <StatusBadge status={ticket.status} />
                            </div>
                        </div>
                    ))}
                    {recentTickets.length === 0 && <p className="text-text-muted text-center py-4">No recent tickets.</p>}
                </div>

                <Button variant="outline" className="w-full mt-4" onClick={() => setActiveTab('tickets')}>
                    View All Tickets
                </Button>
            </Card>
        </div>
    );
};

// =====================================================
// PAGE 2: TICKETS LIST
// =====================================================

const TicketsList = ({ setSelectedTicket, setActiveTab, tickets, loading }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [companyFilter, setCompanyFilter] = useState('all');
    const [priorityFilter, setPriorityFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [currentPage, setCurrentPage] = useState(1);
    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [currentTicket, setCurrentTicket] = useState(null);

    const companies = useMemo(() => {
        return [...new Set(tickets.map(t => t.company_name).filter(Boolean))];
    }, [tickets]);

    const filteredTickets = tickets.filter(t => {
        const searchMatch = t.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
            t.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (t.company_name || "").toLowerCase().includes(searchTerm.toLowerCase());
        const companyMatch = companyFilter === 'all' || t.company_name === companyFilter;
        const priorityMatch = priorityFilter === 'all' || t.priority === priorityFilter;
        const statusMatch = statusFilter === 'all' || t.status === statusFilter;
        return searchMatch && companyMatch && priorityMatch && statusMatch;
    });

    const ticketsPerPage = 10;
    const totalPages = Math.ceil(filteredTickets.length / ticketsPerPage);
    const startIndex = (currentPage - 1) * ticketsPerPage;
    const paginatedTickets = filteredTickets.slice(startIndex, startIndex + ticketsPerPage);

    React.useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, companyFilter, priorityFilter, statusFilter]);

    const handleView = (ticket) => {
        setCurrentTicket(ticket);
        setShowDetailsModal(true);
    };

    const handleEditTicket = (ticket) => {
        setSelectedTicket(ticket);
        setActiveTab('actions');
    };

    return (
        <div className="space-y-6">
            <Card>
                <div className="flex flex-col xl:flex-row gap-4 mb-6">
                    <SearchInput value={searchTerm} onChange={setSearchTerm} placeholder="Search by ID, subject, or company..." />
                    <FilterBar
                        companyFilter={companyFilter}
                        setCompanyFilter={setCompanyFilter}
                        priorityFilter={priorityFilter}
                        setPriorityFilter={setPriorityFilter}
                        statusFilter={statusFilter}
                        setStatusFilter={setStatusFilter}
                        companies={companies}
                    />
                </div>

                <div className="overflow-x-auto min-h-[300px]">
                    <table className="w-full whitespace-nowrap">
                        <thead>
                            <tr className="border-b border-white/10 text-left">
                                <th className="py-3 px-4 font-bold text-text-secondary">ID</th>
                                <th className="py-3 px-4 font-bold text-text-secondary">Subject</th>
                                <th className="py-3 px-4 font-bold text-text-secondary hidden md:table-cell">Company</th>
                                <th className="py-3 px-4 font-bold text-text-secondary hidden lg:table-cell">Created By</th>
                                <th className="py-3 px-4 font-bold text-text-secondary">Priority</th>
                                <th className="py-3 px-4 font-bold text-text-secondary">Attachments</th>
                                <th className="py-3 px-4 font-bold text-text-secondary">Status</th>
                                <th className="py-3 px-4 font-bold text-text-secondary hidden xl:table-cell">Created At</th>
                                <th className="py-3 px-4 font-bold text-text-secondary">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan="9" className="text-center py-10 text-text-muted">Loading tickets...</td></tr>}
                            {!loading && paginatedTickets.map(ticket => (
                                <tr key={ticket.id} className="border-b border-white/10 hover:bg-white/5 transition-colors">
                                    <td className="py-3 px-4 font-bold text-teal text-sm">{ticket.id.slice(0, 8)}...</td>
                                    <td className="py-3 px-4 font-semibold text-text-primary text-sm max-w-[200px] truncate" title={ticket.subject}>{ticket.subject}</td>
                                    <td className="py-3 px-4 text-text-secondary text-sm hidden md:table-cell">{ticket.company_name || "-"}</td>
                                    <td className="py-3 px-4 text-text-muted text-xs hidden lg:table-cell">{ticket.employee_name || "-"}</td>
                                    <td className="py-3 px-4"><PriorityBadge priority={ticket.priority} /></td>
                                    <td className="py-3 px-4">
                                        {ticket.attachmentPath ? (
                                            <a
                                                href={`${CRM_SERVER_URL}${ticket.attachmentPath}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="text-teal hover:underline flex items-center gap-1 text-sm"
                                            >
                                                <Paperclip size={14} /> View
                                            </a>
                                        ) : (
                                            <span className="text-text-muted text-xs">-</span>
                                        )}
                                    </td>
                                    <td className="py-3 px-4"><StatusBadge status={ticket.status} /></td>
                                    <td className="py-3 px-4 text-text-muted text-xs hidden xl:table-cell">
                                        {new Date(ticket.createdAt).toLocaleString('en-US', { hour: 'numeric', minute: 'numeric', hour12: true, month: 'short', day: 'numeric' })}
                                    </td>
                                    <td className="py-3 px-4">
                                        <div className="flex gap-2">
                                            <Button variant="ghost" onClick={() => handleView(ticket)} className="!p-1.5"><Eye size={18} /></Button>
                                            <Button variant="ghost" onClick={() => handleEditTicket(ticket)} className="!p-1.5"><Edit size={18} /></Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}

                            {!loading && paginatedTickets.length === 0 && (
                                <tr>
                                    <td colSpan="9" className="text-center py-10 text-text-muted">No tickets found matching your filters.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
            </Card>

            <Modal isOpen={showDetailsModal} onClose={() => setShowDetailsModal(false)} title={`Ticket Details: ${currentTicket?.id}`} size="lg">
                {currentTicket && (
                    <div className="space-y-6">
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="text-2xl font-bold text-teal">{currentTicket.id}</span>
                            <PriorityBadge priority={currentTicket.priority} />
                            <StatusBadge status={currentTicket.status} />
                        </div>

                        <div>
                            <h3 className="text-xl font-bold text-text-primary mb-3">{currentTicket.subject}</h3>
                            <p className="text-text-secondary border-l-4 border-text-muted pl-4 py-3 bg-white/5 rounded-r-lg">
                                {currentTicket.message || "No description provided."}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <p className="text-xs font-bold text-text-muted mb-1">Company</p>
                                <p className="font-semibold text-text-primary truncate">{currentTicket.company_name || "-"}</p>
                            </div>

                            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <p className="text-xs font-bold text-text-muted mb-1">Created By</p>
                                <p className="font-semibold text-text-primary truncate">{currentTicket.employee_name || "-"}</p>
                                {currentTicket.email && <p className="text-xs text-text-muted truncate">{currentTicket.email}</p>}
                            </div>

                            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <p className="text-xs font-bold text-text-muted mb-1">Created At</p>
                                <p className="font-semibold text-text-primary">
                                    {new Date(currentTicket.createdAt).toLocaleString()}
                                </p>
                            </div>

                            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                                <p className="text-xs font-bold text-text-muted mb-1">Last Updated</p>
                                <p className="font-semibold text-text-primary truncate">
                                    {new Date(currentTicket.updatedAt).toLocaleString()}
                                </p>
                            </div>
                        </div>


                        <div className="p-4 rounded-xl bg-white/5 border border-white/10 max-h-[300px] overflow-y-auto custom-scrollbar">
                            <h4 className="text-sm font-bold text-text-muted mb-3 flex items-center gap-2">
                                <MessageSquare size={16} /> Conversation History
                            </h4>
                            {currentTicket.HelpRequestReplies && currentTicket.HelpRequestReplies.length > 0 ? (
                                <div className="space-y-3">
                                    {currentTicket.HelpRequestReplies.map((reply) => (
                                        <div key={reply.id} className={`flex flex-col ${reply.sender_role === 'super_admin' ? 'items-end' : 'items-start'}`}>
                                            <div className={`max-w-[85%] p-3 rounded-xl text-sm ${reply.sender_role === 'super_admin'
                                                    ? 'bg-teal/20 text-teal-100 rounded-tr-none border border-teal/30'
                                                    : 'bg-white/10 text-white rounded-tl-none border border-white/10'
                                                }`}>
                                                <p className="whitespace-pre-wrap">{reply.message}</p>
                                                <div className="mt-1 text-[10px] opacity-60 flex justify-between gap-4">
                                                    <span className="font-bold uppercase tracking-wider">{reply.sender_name} ({reply.sender_role})</span>
                                                    <span>{new Date(reply.createdAt).toLocaleString()}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-text-muted italic text-center">No conversation history.</p>
                            )}
                        </div>

                        {currentTicket.attachmentPath && (
                            <div className="p-4 rounded-xl bg-teal/10 border border-teal/20 flex items-center justify-between">
                                <span className="font-semibold text-teal flex items-center gap-2">
                                    <Paperclip size={18} /> Attachment Available
                                </span>
                                <a
                                    href={`${CRM_SERVER_URL}${currentTicket.attachmentPath}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-4 py-2 bg-teal hover:bg-teal-dark text-white rounded-lg text-sm font-bold shadow-lg"
                                >
                                    View Attachment
                                </a>
                            </div>
                        )}
                    </div>
                )}
            </Modal>
        </div>
    );
};

// =====================================================
// PAGE 3: TICKET ACTIONS
// =====================================================

const TicketActions = ({ selectedTicket, setActiveTab, onUpdateStatus }) => {
    const [ticketId, setTicketId] = useState(selectedTicket?.id || '');
    const [newStatus, setNewStatus] = useState(selectedTicket?.status || 'Open');
    const [remarks, setRemarks] = useState('');

    // Update local state if selectedTicket changes externally
    useEffect(() => {
        if (selectedTicket) {
            setTicketId(selectedTicket.id);
            setNewStatus(selectedTicket.status);
            setRemarks(selectedTicket.admin_remarks || '');
        }
    }, [selectedTicket]);

    const handleUpdate = async () => {
        if (!ticketId) return alert("Ticket ID is required");
        await onUpdateStatus(ticketId, newStatus, remarks);
        alert(`Ticket updated successfully to ${newStatus}`);
        setActiveTab('tickets');
    };

    return (
        <div className="space-y-6">
            <Card glow>
                <h3 className="text-2xl font-bold text-text-primary mb-6">Manage Ticket Status</h3>

                <div className="space-y-6 max-w-2xl">
                    <div>
                        <label className="block text-sm font-bold text-text-primary opacity-90 mb-2">Ticket ID</label>
                        <input
                            type="text"
                            value={ticketId}
                            onChange={(e) => setTicketId(e.target.value)}
                            placeholder="Enter Ticket ID (e.g. TKT-1234)"
                            className="w-full px-4 py-3 rounded-xl border border-white/10 text-text-primary bg-white/5 outline-none focus:border-teal"
                        />
                    </div>

                    {selectedTicket && (
                        <div className="p-4 bg-white/5 rounded-xl border border-white/10 mb-4">
                            <p className="font-bold text-lg text-text-primary">{selectedTicket.subject}</p>
                            <p className="text-text-muted text-sm mt-1">{selectedTicket.message}</p>
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-bold text-text-primary opacity-90 mb-2">Update Status</label>
                        <select
                            value={newStatus}
                            onChange={(e) => setNewStatus(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-white/10 text-text-primary bg-white/10 outline-none focus:border-teal [&>option]:text-navy"
                        >
                            <option value="Pending">Pending</option>
                            <option value="Open">Open</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                            <option value="Closed">Closed</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-bold text-text-primary opacity-90 mb-2">Admin Remarks (Internal)</label>
                        <textarea
                            value={remarks}
                            onChange={(e) => setRemarks(e.target.value)}
                            placeholder="Add internal notes about this status change..."
                            className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-text-primary outline-none focus:border-teal resize-none min-h-[100px]"
                        />
                    </div>

                    <div className="flex pt-4 gap-4">
                        <Button variant="primary" icon={CheckCircle} onClick={handleUpdate}>Save Status</Button>
                        <Button variant="ghost" onClick={() => setActiveTab('tickets')}>Cancel</Button>
                    </div>
                </div>
            </Card>
        </div>
    );
};

// =====================================================
// MAIN APP COMPONENT
// =====================================================

export default function SupportApp() {
    const [activeTab, setActiveTab] = useState('dashboard');
    const [selectedTicket, setSelectedTicket] = useState(null);
    const [tickets, setTickets] = useState([]);
    const [loading, setLoading] = useState(true);

    // Fetch Tickets
    const fetchTickets = async () => {
        try {
            const res = await fetch(`${CRM_SERVER_URL}/api/super-admin/support/tickets`);
            const data = await res.json();
            if (Array.isArray(data)) {
                setTickets(data);
            }
        } catch (err) {
            console.error("Failed to fetch tickets", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTickets();

        // Socket Connection
        const socket = io(CRM_SERVER_URL);

        socket.on("connect", () => {
            console.log("Connected to CRM Socket for Support Sync");
        });

        socket.on("super-admin-new-ticket", (newTicket) => {
            // Add new ticket to list instantly
            setTickets(prev => [newTicket, ...prev]);
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    const handleUpdateStatus = async (id, status, remarks) => {
        try {
            await fetch(`${CRM_SERVER_URL}/api/super-admin/support/tickets/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, admin_remarks: remarks })
            });
            // Refresh list to be sure
            fetchTickets();
        } catch (e) {
            console.error("Update failed", e);
        }
    };

    const tabs = [
        { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
        { id: 'tickets', label: 'All Tickets', icon: Ticket },
        { id: 'actions', label: 'Ticket Actions', icon: Edit }
    ];

    const renderPage = () => {
        switch (activeTab) {
            case 'dashboard':
                return <SupportDashboard setActiveTab={setActiveTab} setSelectedTicket={setSelectedTicket} tickets={tickets} />;
            case 'tickets':
                return <TicketsList setActiveTab={setActiveTab} setSelectedTicket={setSelectedTicket} tickets={tickets} loading={loading} />;
            case 'actions':
                return <TicketActions selectedTicket={selectedTicket} setActiveTab={setActiveTab} onUpdateStatus={handleUpdateStatus} />;
            default:
                return <SupportDashboard setActiveTab={setActiveTab} setSelectedTicket={setSelectedTicket} tickets={tickets} />;
        }
    };

    return (
        <DashboardLayout title="Support Portal" subtitle="Manage tickets and user issues (Live Data).">
            <div className="space-y-6">
                {/* Horizontal Tabs */}
                <div className="flex flex-wrap gap-2 mb-6">
                    {tabs.map(tab => {
                        const Icon = tab.icon;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === tab.id
                                    ? 'bg-teal text-white shadow-lg'
                                    : 'bg-white/10 text-gray-400 hover:text-white hover:bg-white/20'
                                    }`}
                            >
                                <Icon size={16} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                <div className="min-h-[500px]">
                    {renderPage()}
                </div>
            </div>
        </DashboardLayout>
    );
}
