// src/pages/UserManagement.jsx

import React, { useEffect, useMemo, useState } from "react";
import DashboardLayout from "../layouts/DashboardLayout";
import {
    Edit,
    Trash2,
    Search as IconSearch,
    Shield,
    Briefcase,
    CheckCircle,
    X,
    ChevronLeft,
    ChevronRight,
    UserPlus,
    Key,
    Award,
    AlertTriangle,
    Users as UsersIcon,
} from "lucide-react";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import CreateSuperAdminModal from "../components/CreateSuperAdminModal";
import CreateAdminModal from "../components/CreateAdminModal";
import { fetchWithAuth } from "../utils/api";
import { socket } from "../services/socket";

/* =========================================================
   Reusable UI primitives (Page Specific)
   ========================================================= */

const Avatar = ({ name, size = 36 }) => {
    const initials = name
        ? name
            .split(" ")
            .map((p) => p[0])
            .join("")
            .slice(0, 2)
        : "U";
    return (
        <div
            className="rounded-full flex items-center justify-center text-white font-bold"
            style={{
                width: size,
                height: size,
                background: "linear-gradient(135deg,var(--logo-teal),var(--logo-gold))",
            }}
        >
            {initials}
        </div>
    );
};

const StatusBadge = ({ status }) => {
    const variant = {
        Active: "success",
        Suspended: "warning",
        Invited: "neutral",
        Pending: "warning",
    }[status] || "default";

    return <Badge variant={variant}>{status}</Badge>;
};

const RoleBadge = ({ role }) => {
    const variant = role === "Admin" ? "warning" : "default"; // Using warning (gold) for Admin
    return <Badge variant={variant}>{role}</Badge>;
};

const SearchBar = ({ value, onChange, placeholder = "Search..." }) => (
    <div className="relative w-full max-w-xl">
        <IconSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white/10 border border-white/10 text-sm text-text-primary outline-none focus:border-teal placeholder-text-muted"
        />
    </div>
);

const Dropdown = ({ value, onChange, options = [], placeholder }) => (
    <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-sm text-text-primary outline-none focus:border-teal [&>option]:text-navy"
    >
        {placeholder && <option value="all" disabled hidden>{placeholder}</option>}
        {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
                {opt.label}
            </option>
        ))}
    </select>
);

const Modal = ({ isOpen, onClose, title, children, size = "md", danger = false }) => {
    if (!isOpen) return null;
    const sizeCls = size === "sm" ? "max-w-md" : size === "lg" ? "max-w-4xl" : "max-w-2xl";
    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className={`${sizeCls} w-full rounded-2xl overflow-hidden glass-card !p-0`} role="dialog" aria-modal="true" aria-label={title}>
                <div className={`p-5 border-b ${danger ? "border-red-500/30 bg-red-500/5" : "border-white/10 bg-white/5"}`}>
                    <div className="flex items-center justify-between">
                        <h3 className={`text-lg font-bold ${danger ? "text-red-400" : "text-text-primary"}`}>{title}</h3>
                        <button onClick={onClose} className="text-text-muted hover:text-white transition-colors">
                            <X size={18} />
                        </button>
                    </div>
                </div>
                <div className="p-6">
                    {children}
                </div>
            </div>
        </div>
    );
};

const Pagination = ({ currentPage, totalPages, onPageChange }) => {
    const pageNumbers = [];
    const maxShow = 5;
    let start = Math.max(1, currentPage - Math.floor(maxShow / 2));
    let end = Math.min(totalPages, start + maxShow - 1);
    if (end - start + 1 < maxShow) {
        start = Math.max(1, end - maxShow + 1);
    }
    for (let i = start; i <= end; i++) pageNumbers.push(i);

    if (totalPages <= 1) return null;

    return (
        <div className="flex items-center justify-between mt-4">
            <div className="text-sm text-text-muted hidden sm:block">Page {currentPage} of {totalPages}</div>
            <div className="flex items-center gap-2">
                <button
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-50 text-white"
                    onClick={() => onPageChange(currentPage - 1)}
                >
                    <ChevronLeft size={18} />
                </button>

                {pageNumbers.map((p) => (
                    <button
                        key={p}
                        onClick={() => onPageChange(p)}
                        className={`px-3 py-1 rounded-lg font-semibold ${p === currentPage ? "bg-teal text-white" : "bg-white/5 text-text-secondary hover:bg-white/10"}`}
                    >
                        {p}
                    </button>
                ))}

                <button
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-50 text-white"
                    onClick={() => onPageChange(currentPage + 1)}
                >
                    <ChevronRight size={18} />
                </button>
            </div>
        </div>
    );
};

const FilterChip = ({ label, onRemove }) => (
    <div className="flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full border border-white/10">
        <span className="text-sm text-text-secondary font-medium">{label}</span>
        <button onClick={onRemove} className="text-text-muted hover:text-white">
            <X size={14} />
        </button>
    </div>
);

/* =========================================================
   Page: All Users (table with search, filters, modals, pagination)
   ========================================================= */

const AllUsersPage = ({ users, onEditUser, onOpenReset, onOpenDelete }) => {
    const [searchTerm, setSearchTerm] = useState("");
    const [companyFilter, setCompanyFilter] = useState("all");
    const [roleFilter, setRoleFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);

    const usersPerPage = 6;

    const companies = useMemo(() => {
        const set = new Set(users.map((u) => u.company));
        return Array.from(set);
    }, [users]);

    const filtered = useMemo(() => {
        let arr = users;
        if (searchTerm) {
            const s = searchTerm.toLowerCase();
            arr = arr.filter((u) => u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s));
        }
        if (companyFilter !== "all") arr = arr.filter((u) => u.company === companyFilter);
        if (roleFilter !== "all") arr = arr.filter((u) => u.role === roleFilter);
        if (statusFilter !== "all") arr = arr.filter((u) => u.status === statusFilter);
        return arr;
    }, [users, searchTerm, companyFilter, roleFilter, statusFilter]);

    useEffect(() => setCurrentPage(1), [searchTerm, companyFilter, roleFilter, statusFilter]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / usersPerPage));
    const pageUsers = filtered.slice((currentPage - 1) * usersPerPage, (currentPage - 1) * usersPerPage + usersPerPage);

    return (
        <div className="space-y-6">
            <div className="flex flex-col lg:flex-row gap-4 items-start">
                <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Search by name or email..." />
                <div className="flex items-center gap-3 flex-wrap">
                    <Dropdown value={companyFilter} onChange={setCompanyFilter} options={[{ value: "all", label: "All Companies" }, ...companies.map(c => ({ value: c, label: c || "No Company" }))]} />
                    <Dropdown value={roleFilter} onChange={setRoleFilter} options={[{ value: "all", label: "All Roles" }, { value: "Admin", label: "Admin" }, { value: "Employee", label: "Employee" }]} />
                    <Dropdown value={statusFilter} onChange={setStatusFilter} options={[{ value: "all", label: "All Statuses" }, { value: "Active", label: "Active" }, { value: "Suspended", label: "Suspended" }, { value: "Invited", label: "Invited" }]} />
                </div>
            </div>

            <Card className="overflow-hidden !p-0">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-white/5">
                            <tr className="text-left text-text-secondary border-b border-white/10">
                                <th className="py-4 px-6 font-bold">User</th>
                                <th className="py-4 px-6 hidden sm:table-cell font-bold">Email</th>
                                <th className="py-4 px-6 font-bold">Role</th>
                                <th className="py-4 px-6 hidden md:table-cell font-bold">Company</th>
                                <th className="py-4 px-6 font-bold">Status</th>
                                <th className="py-4 px-6 hidden lg:table-cell font-bold">Last Login</th>
                                <th className="py-4 px-6 font-bold">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {pageUsers.map((u) => (
                                <tr key={u.id} className="border-b border-white/5 hover:bg-white/5 transition">
                                    <td className="py-4 px-6">
                                        <div className="flex items-center gap-3">
                                            <Avatar name={u.name} />
                                            <div>
                                                <div className="font-bold text-text-primary">{u.name}</div>
                                                <div className="text-xs text-text-muted sm:hidden">{u.email}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="py-4 px-6 hidden sm:table-cell text-text-muted">{u.email}</td>
                                    <td className="py-4 px-6"><RoleBadge role={u.role} /></td>
                                    <td className="py-4 px-6 hidden md:table-cell text-text-primary font-medium">{u.company || "N/A"}</td>
                                    <td className="py-4 px-6"><StatusBadge status={u.status} /></td>
                                    <td className="py-4 px-6 hidden lg:table-cell text-text-muted">{u.last_login ? new Date(u.last_login).toLocaleString() : "Never"}</td>
                                    <td className="py-4 px-6">
                                        <div className="flex items-center gap-2">
                                            <button onClick={() => onEditUser(u)} title="Edit" className="p-2 hover:bg-teal/10 rounded-lg text-teal transition-colors">
                                                <Edit size={16} />
                                            </button>
                                            <button onClick={() => onOpenReset(u)} title="Reset Password" className="p-2 hover:bg-white/10 rounded-lg text-text-muted hover:text-white transition-colors">
                                                <Key size={16} />
                                            </button>
                                            <button onClick={() => onOpenDelete(u)} title="Delete" className="p-2 hover:bg-red-500/10 rounded-lg text-red-500 transition-colors">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}

                            {pageUsers.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="py-8 text-center text-text-muted">No users match your filters.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
        </div>
    );
};

/* =========================================================
   Page: Advanced Filters (stats, filter toolbar, chips preview)
   ========================================================= */

const AdvancedFiltersPage = ({ users, onApplyPreview }) => {
    const [filters, setFilters] = useState({ company: "all", role: "all", status: "all" });
    const [activeFilters, setActiveFilters] = useState([]);

    useEffect(() => {
        // Build active filters from filters state
        const next = [];
        if (filters.company !== "all") next.push({ key: "company", label: `Company: ${filters.company}`, value: filters.company });
        if (filters.role !== "all") next.push({ key: "role", label: `Role: ${filters.role}`, value: filters.role });
        if (filters.status !== "all") next.push({ key: "status", label: `Status: ${filters.status}`, value: filters.status });
        setActiveFilters(next);
    }, [filters]);

    const stats = [
        { label: "Total Users", value: users.length, icon: UsersIcon },
        { label: "Admins", value: users.filter(u => u.role === "Admin").length, icon: Shield },
        { label: "Employees", value: users.filter(u => u.role === "Employee").length, icon: Briefcase },
        { label: "Active", value: users.filter(u => u.status === "Active").length, icon: CheckCircle },
    ];

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {stats.map((s, i) => (
                    <Card key={i} className="flex flex-col justify-between hover:translate-y-[-4px] transition-transform duration-200">
                        <div className="flex items-center justify-between">
                            <div className="p-3 rounded-xl bg-teal/10 text-teal"><s.icon size={24} /></div>
                            <div className="text-right">
                                <div className="text-sm text-text-secondary font-medium">{s.label}</div>
                                <div className="text-2xl font-extrabold text-text-primary">{s.value}</div>
                            </div>
                        </div>
                    </Card>
                ))}
            </div>

            <Card>
                <h3 className="text-lg font-bold text-text-primary mb-4">Filter Builder</h3>
                <div className="flex flex-wrap gap-3 items-center">
                    <Dropdown value={filters.company} onChange={(v) => setFilters(prev => ({ ...prev, company: v }))}
                        options={[{ value: "all", label: "All Companies" }, ...Array.from(new Set(users.map(u => u.company))).filter(Boolean).map(c => ({ value: c, label: c }))]} />
                    <Dropdown value={filters.role} onChange={(v) => setFilters(prev => ({ ...prev, role: v }))}
                        options={[{ value: "all", label: "All Roles" }, { value: "Admin", label: "Admin" }, { value: "Employee", label: "Employee" }]} />
                    <Dropdown value={filters.status} onChange={(v) => setFilters(prev => ({ ...prev, status: v }))}
                        options={[{ value: "all", label: "All Statuses" }, { value: "Active", label: "Active" }, { value: "Suspended", label: "Suspended" }, { value: "Invited", label: "Invited" }]} />

                    <div className="ml-auto flex items-center gap-2">
                        <Button variant="ghost" onClick={() => { setFilters({ company: "all", role: "all", status: "all" }); }}>
                            Clear
                        </Button>
                        <Button onClick={() => onApplyPreview(filters)}>
                            Apply Preview
                        </Button>
                    </div>
                </div>

                {activeFilters.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                        <div className="text-sm text-text-primary font-semibold mr-2 self-center">Active Filters:</div>
                        {activeFilters.map(f => <FilterChip key={f.key} label={f.label} onRemove={() => setFilters(prev => ({ ...prev, [f.key]: "all" }))} />)}
                    </div>
                )}
            </Card>

            <Card>
                <h3 className="text-lg font-bold text-text-primary mb-2">Filtered Results Preview</h3>
                <p className="text-text-muted">
                    {activeFilters.length === 0 ? "Choose filters to estimate the result set." : `Estimated matches based on current filters: ${users.filter(u =>
                        (filters.company === "all" || u.company === filters.company) &&
                        (filters.role === "all" || u.role === filters.role) &&
                        (filters.status === "all" || u.status === filters.status)
                    ).length
                        }`}
                </p>
                <div className="mt-4 p-4 border border-teal/20 bg-teal/5 rounded-lg text-teal text-center font-medium">
                    *Users are filtered based on real data.*
                </div>
            </Card>
        </div>
    );
};

/* =========================================================
   Page: Manage Accounts (card grid per user + modals)
   ========================================================= */

const ManageAccountsPage = ({ users, onOpenPromote, onOpenReset, onOpenDelete }) => {
    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {users.map((u) => (
                    <Card key={u.id} className="flex flex-col relative group">
                        <div className="flex flex-col items-center text-center mb-6">
                            <Avatar name={u.name} size={64} />
                            <div className="mt-4">
                                <div className="font-bold text-text-primary text-lg">{u.name}</div>
                                <div className="text-sm text-text-muted">{u.email}</div>
                            </div>
                            <div className="mt-3 flex items-center gap-2">
                                <RoleBadge role={u.role} />
                                <StatusBadge status={u.status} />
                            </div>
                        </div>

                        <div className="mt-auto space-y-2">
                            <Button variant={u.role === "Admin" ? "ghost" : "secondary"} className="w-full justify-center"
                                onClick={() => onOpenPromote(u)}>
                                {u.role === "Admin" ? "Demote to Employee" : "Promote to Admin"}
                            </Button>
                            <Button variant="outline" className="w-full justify-center" onClick={() => onOpenReset(u)}>Reset Password</Button>
                            <Button variant="danger" className="w-full justify-center" onClick={() => onOpenDelete(u)}>Delete Account</Button>
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );
};


/* =========================================================
   Main Page: UserManagement (holds tab router + modals)
   ========================================================= */

export default function UserManagement() {
    // activeTab: 'all' | 'filters' | 'manage'
    const [activeTab, setActiveTab] = useState("all");

    // Real Data State
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);

    // Modals and selected user states
    const [showEditModal, setShowEditModal] = useState(false);
    const [showResetModal, setShowResetModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showPromoteModal, setShowPromoteModal] = useState(false);
    const [showCreateAdminModal, setShowCreateAdminModal] = useState(false); // For Super Admin
    const [showAddAdminModal, setShowAddAdminModal] = useState(false); // For New Admin

    const [selectedUser, setSelectedUser] = useState(null);

    // Edit form state
    const [editForm, setEditForm] = useState({ name: "", email: "", role: "", status: "", company: "" });

    // Reset Password State
    const [otpStep, setOtpStep] = useState('send'); // 'send' | 'verify'
    const [otpValue, setOtpValue] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [resetEmail, setResetEmail] = useState("");
    const [sendingOtp, setSendingOtp] = useState(false); // Loading state

    // Load Data
    const loadUsers = async () => {
        try {
            setLoading(true);
            const data = await fetchWithAuth('/users');
            if (Array.isArray(data)) {
                setUsers(data);
            }
        } catch (error) {
            console.error("Failed to fetch users", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadUsers();

        socket.connect();
        socket.on('user_updated', loadUsers);
        socket.on('user_deleted', loadUsers);
        socket.on('user_added', loadUsers);

        return () => {
            socket.off('user_updated', loadUsers);
            socket.off('user_deleted', loadUsers);
            socket.off('user_added', loadUsers);
        };
    }, []);

    // Pagination and listing state kept in children pages; top-level handles modals/events
    const handleEditOpen = (user) => {
        setSelectedUser(user);
        setEditForm({ name: user.name, email: user.email, role: user.role, status: user.status, company: user.company || "" });
        setShowEditModal(true);
    };

    const handleResetOpen = (user) => {
        setSelectedUser(user);
        setOtpStep('send');
        setOtpValue("");
        setNewPassword("");
        setShowResetModal(true);
    };

    const handleDeleteOpen = (user) => {
        setSelectedUser(user);
        setShowDeleteModal(true);
    };

    const handlePromoteOpen = (user) => {
        setSelectedUser(user);
        setShowPromoteModal(true);
    };

    const handleSaveEdit = async () => {
        if (!selectedUser) return;
        try {
            await fetchWithAuth(`/users/${selectedUser.id}`, {
                method: 'PUT',
                body: JSON.stringify(editForm)
            });
            setShowEditModal(false);
            setSelectedUser(null);
            alert("User updated successfully");
            loadUsers(); // Immediate refresh
        } catch (error) {
            console.error("Failed to update user", error);
            alert("Failed to update user");
        }
    };

    const handleConfirmDelete = async () => {
        if (!selectedUser) return;
        try {
            await fetchWithAuth(`/users/${selectedUser.id}`, {
                method: 'DELETE'
            });
            setShowDeleteModal(false);
            setSelectedUser(null);
            alert("User deleted successfully");
            loadUsers();
        } catch (error) {
            console.error("Failed to delete user", error);
            alert("Failed to delete user");
        }
    };

    const handleConfirmPromote = async () => {
        if (!selectedUser) return;
        // Promote logic simply toggles Role between Admin <-> Employee for this demo/context
        const newRole = selectedUser.role === 'Admin' ? 'Employee' : 'Admin';
        try {
            await fetchWithAuth(`/users/${selectedUser.id}`, {
                method: 'PUT',
                body: JSON.stringify({ role: newRole })
            });
            setShowPromoteModal(false);
            setSelectedUser(null);
        } catch (error) {
            console.error("Failed to promote/demote user", error);
            alert("Failed to change user role");
        }
    };

    const handleSendOtp = async () => {
        if (!selectedUser) return;
        setSendingOtp(true);
        try {
            const res = await fetchWithAuth('/users/reset-password/send-otp', {
                method: 'POST',
                body: JSON.stringify({ userId: selectedUser.id })
            });

            // STRICT CHECK: Only proceed if backend explicitly returns success flag
            if (res && res.success) {
                setResetEmail(res.email || selectedUser.email);
                setOtpStep('verify');
                alert(`OTP sent to ${res.email || selectedUser.email}`);
            } else {
                throw new Error(res.message || "Unknown error occurred.");
            }
        } catch (error) {
            console.error("Failed to send OTP", error);
            // Ensure UI does NOT move forward
            alert("Failed to send OTP: " + (error.message || "Check console"));
        } finally {
            setSendingOtp(false);
        }
    };

    const handleVerifyOtp = async () => {
        if (!selectedUser) return;
        try {
            const res = await fetchWithAuth('/users/reset-password/verify', {
                method: 'POST',
                body: JSON.stringify({ userId: selectedUser.id, otp: otpValue, newPassword })
            });

            if (res.error) throw new Error(res.error);

            alert("Password reset successfully");
            setShowResetModal(false);
            setSelectedUser(null);
        } catch (error) {
            console.error("Failed to reset password", error);
            alert("Failed to reset password: " + error.message || "Unknown error");
        }
    };

    const handleApplyPreview = (filters) => {
        setActiveTab("all");
    };

    return (
        <DashboardLayout
            title="User Management"
            subtitle="View, filter, and manage all user accounts"
            headerActions={null}
        >
            <div className="space-y-6">
                {/* Top Tabs */}
                {/* Top Tabs & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3 bg-white/5 p-1 rounded-xl w-fit">
                        <button
                            onClick={() => setActiveTab("all")}
                            className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${activeTab === "all" ? "bg-teal text-white shadow-lg" : "text-text-muted hover:text-white"}`}
                        >
                            All Users
                        </button>
                        <button
                            onClick={() => setActiveTab("filters")}
                            className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${activeTab === "filters" ? "bg-teal text-white shadow-lg" : "text-text-muted hover:text-white"}`}
                        >
                            Advanced Filters
                        </button>
                        <button
                            onClick={() => setActiveTab("manage")}
                            className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${activeTab === "manage" ? "bg-teal text-white shadow-lg" : "text-text-muted hover:text-white"}`}
                        >
                            Manage Accounts
                        </button>
                    </div>

                    <div className="flex gap-3">
                        <Button onClick={() => setShowAddAdminModal(true)} variant="secondary" className="flex items-center gap-2">
                            <UserPlus size={18} />
                            Add New Admin
                        </Button>
                        <Button onClick={() => setShowCreateAdminModal(true)} className="flex items-center gap-2">
                            <Shield size={18} />
                            Create Super Admin
                        </Button>
                    </div>
                </div>

                <div className="min-h-[500px]">
                    {activeTab === "all" && (
                        <AllUsersPage users={users} onEditUser={handleEditOpen} onOpenReset={handleResetOpen} onOpenDelete={handleDeleteOpen} />
                    )}

                    {activeTab === "filters" && (
                        <AdvancedFiltersPage users={users} onApplyPreview={handleApplyPreview} />
                    )}

                    {activeTab === "manage" && (
                        <ManageAccountsPage users={users} onOpenPromote={handlePromoteOpen} onOpenReset={handleResetOpen} onOpenDelete={handleDeleteOpen} />
                    )}
                </div>
            </div>

            {/* -------------------- Modals -------------------- */}
            <CreateSuperAdminModal isOpen={showCreateAdminModal} onClose={() => setShowCreateAdminModal(false)} />
            <CreateAdminModal isOpen={showAddAdminModal} onClose={() => setShowAddAdminModal(false)} onSuccess={loadUsers} />

            <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title={`Edit User: ${selectedUser?.name || ""}`} size="md">
                {selectedUser && (
                    <form onSubmit={(e) => { e.preventDefault(); handleSaveEdit(); }} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-text-primary mb-1">Full name</label>
                                <input value={editForm.name} onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors" />
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-text-primary mb-1">Email</label>
                                <input value={editForm.email} onChange={(e) => setEditForm(prev => ({ ...prev, email: e.target.value }))}
                                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors" />
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-text-primary mb-1">Role</label>
                                <select value={editForm.role} onChange={(e) => setEditForm(prev => ({ ...prev, role: e.target.value }))}
                                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors">
                                    <option>Admin</option>
                                    <option>Employee</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-text-primary mb-1">Status</label>
                                <select value={editForm.status} onChange={(e) => setEditForm(prev => ({ ...prev, status: e.target.value }))}
                                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors">
                                    <option>Active</option>
                                    <option>Suspended</option>
                                    <option>Invited</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-text-primary mb-1">Company</label>
                            <input value={editForm.company} onChange={(e) => setEditForm(prev => ({ ...prev, company: e.target.value }))}
                                className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors" />
                        </div>

                        <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                            <Button variant="ghost" type="button" onClick={() => setShowEditModal(false)}>Cancel</Button>
                            <Button type="submit">Save Changes</Button>
                        </div>
                    </form>
                )}
            </Modal>

            <Modal isOpen={showResetModal} onClose={() => setShowResetModal(false)} title="Reset Password" size="sm">
                <div className="text-center">
                    <div className="mx-auto inline-flex items-center justify-center mb-4 rounded-full p-4 bg-teal/10">
                        <Key size={32} className="text-teal" />
                    </div>

                    {otpStep === 'send' ? (
                        <>
                            <p className="text-text-primary mb-6">Send a password reset OTP to <strong className="text-teal">{selectedUser?.email}</strong>?</p>
                            <div className="flex justify-center gap-3">
                                <Button onClick={handleSendOtp} disabled={sendingOtp}>
                                    {sendingOtp ? "Sending..." : "Send OTP"}
                                </Button>
                                <Button variant="ghost" onClick={() => setShowResetModal(false)} disabled={sendingOtp}>Cancel</Button>
                            </div>
                        </>
                    ) : (
                        <div className="space-y-4 text-left">
                            <div className="bg-teal/10 p-2 rounded text-sm text-teal text-center mb-2">
                                OTP sent to <strong>{resetEmail}</strong>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-text-muted mb-1">ONE-TIME PASSWORD (OTP)</label>
                                <input
                                    value={otpValue}
                                    onChange={(e) => setOtpValue(e.target.value)}
                                    placeholder="XXXXXX"
                                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors tracking-widest text-center"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-text-muted mb-1">NEW PASSWORD</label>
                                <input
                                    type="password"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="••••••••"
                                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/10 text-text-primary outline-none focus:border-teal transition-colors"
                                />
                            </div>
                            <div className="flex justify-center gap-3 pt-4">
                                <Button variant="ghost" onClick={() => setOtpStep('send')}>Back</Button>
                                <Button onClick={handleVerifyOtp}>Reset Password</Button>
                            </div>
                        </div>
                    )}
                </div>
            </Modal>

            <Modal isOpen={showPromoteModal} onClose={() => setShowPromoteModal(false)} title={`${selectedUser?.role === "Admin" ? "Demote" : "Promote"} User`} size="sm">
                <div className="text-center">
                    <div className="mx-auto inline-flex items-center justify-center mb-4 rounded-full p-4 bg-gold/10">
                        <Award size={32} className="text-gold" />
                    </div>
                    <p className="text-text-primary mb-6">
                        Are you sure you want to <strong>{selectedUser?.role === "Admin" ? "demote" : "promote"}</strong> <strong>{selectedUser?.name}</strong>?
                    </p>
                    <div className="flex justify-center gap-3">
                        <Button variant={selectedUser?.role === "Admin" ? "danger" : "secondary"} onClick={handleConfirmPromote}>
                            {selectedUser?.role === "Admin" ? "Demote" : "Promote"}
                        </Button>
                        <Button variant="ghost" onClick={() => setShowPromoteModal(false)}>Cancel</Button>
                    </div>
                </div>
            </Modal>

            <Modal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} title="Delete Account" size="sm" danger>
                <div className="text-center">
                    <div className="mx-auto inline-flex items-center justify-center mb-4 rounded-full p-4 bg-red-100">
                        <AlertTriangle size={32} className="text-red-500" />
                    </div>
                    <p className="text-red-500 font-bold mb-2">This action cannot be undone.</p>
                    <p className="text-text-primary mb-6">Permanently delete account for <strong>{selectedUser?.name}</strong>?</p>
                    <div className="flex justify-center gap-3">
                        <Button variant="danger" onClick={handleConfirmDelete}>Yes, Delete</Button>
                        <Button variant="ghost" onClick={() => setShowDeleteModal(false)}>Cancel</Button>
                    </div>
                </div>
            </Modal>
        </DashboardLayout>
    );
}
