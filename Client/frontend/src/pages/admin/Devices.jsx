import React, { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useNotification } from "../../context/NotificationContext";
import { Monitor, Trash2, Smartphone, Search, ChevronLeft, ChevronRight } from "lucide-react";
import UserAvatar from "../../components/common/meet/UserAvatar";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

export default function AdminDevices() {
    const [devices, setDevices] = useState([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalRecords, setTotalRecords] = useState(0);

    const { showNotification } = useNotification();
    const { user } = useAuth();

    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deviceToDelete, setDeviceToDelete] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // View Modal State
    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [deviceToView, setDeviceToView] = useState(null);

    const [roleFilter, setRoleFilter] = useState("ALL"); // ALL, Admin, Employee

    // Debounced Search & Role Change
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchDevices(1); // Reset to page 1 on search or role change
        }, 500);
        return () => clearTimeout(timer);
    }, [search, roleFilter]);

    // Page Change
    useEffect(() => {
        fetchDevices(currentPage);
    }, [currentPage]);

    const fetchDevices = async (page) => {
        setLoading(true);
        try {
            const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
            if (!storedUser) return;
            const { token } = JSON.parse(storedUser);

            // Search param
            const query = `?page=${page}&limit=10${search ? `&search=${search}` : ""}&role=${roleFilter}`;

            const res = await fetch(`/api/device/list${query}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            if (res.ok) {
                const data = await res.json();
                setDevices(data.devices);
                setTotalPages(data.pages);
                setTotalRecords(data.total);
                // If current page > total pages (e.g. after search), adjust
                if (page > data.pages && data.pages > 0) {
                    setCurrentPage(data.pages);
                }
            }
        } catch (err) {
            console.error("Fetch devices error", err);
        } finally {
            setLoading(false);
        }
    };

    const initiateDelete = (device) => {
        setDeviceToDelete(device);
        setDeleteModalOpen(true);
    };

    const confirmDelete = async () => {
        if (!deviceToDelete) return;
        setIsDeleting(true);
        try {
            const storedUser = localStorage.getItem("workflow_user") || sessionStorage.getItem("workflow_user");
            if (!storedUser) return;
            const { token } = JSON.parse(storedUser);

            const res = await fetch(`/api/device/${deviceToDelete.id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });

            if (res.ok) {
                showNotification({
                    title: "Device Deleted",
                    message: "Device removed successfully from all records.",
                    type: "success",
                    icon: "🗑️"
                });
                fetchDevices(currentPage);
            } else {
                const data = await res.json();
                throw new Error(data.message || "Failed to delete device");
            }
        } catch (error) {
            showNotification({
                title: "Error",
                message: error.message,
                type: "error",
                icon: "❌"
            });
        } finally {
            setIsDeleting(false);
            setDeleteModalOpen(false);
            setDeviceToDelete(null);
        }
    };

    // Pagination Logic
    const handlePrev = () => {
        if (currentPage > 1) setCurrentPage(p => p - 1);
    };

    const handleNext = () => {
        if (currentPage < totalPages) setCurrentPage(p => p + 1);
    };

    return (
        <div className="p-8 bg-gray-50 min-h-screen">
            <div className="max-w-7xl mx-auto space-y-6">

                {/* HEADER */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Devices</h1>
                        <p className="text-gray-500 mt-1">Manage registered devices for your company employees.</p>
                    </div>
                </div>

                {/* SEARCH & FILTERS */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                        <input
                            type="text"
                            placeholder="Search user or device ID..."
                            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    {/* ROLE FILTER */}
                    <div className="flex items-center gap-2">
                        <label className="text-sm font-medium text-gray-700">Role:</label>
                        <select
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value)}
                        >
                            <option value="ALL">ALL</option>
                            <option value="Admin">Admin</option>
                            <option value="Employee">Employee</option>
                        </select>
                    </div>
                </div>

                {/* TABLE */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col min-h-[500px]">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-gray-600">
                            <thead className="bg-gray-50 text-gray-700 font-semibold border-b">
                                <tr>
                                    <th className="px-6 py-4 whitespace-nowrap">User Name</th>
                                    <th className="px-6 py-4 whitespace-nowrap">Role</th>
                                    <th className="px-6 py-4 whitespace-nowrap">Device ID</th>
                                    <th className="px-6 py-4 whitespace-nowrap">OS</th>
                                    <th className="px-6 py-4 whitespace-nowrap">Device Type</th>
                                    <th className="px-6 py-4 whitespace-nowrap">Created At</th>
                                    <th className="px-6 py-4 text-right whitespace-nowrap">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {loading ? (
                                    Array.from({ length: 5 }).map((_, i) => (
                                        <tr key={i} className="animate-pulse">
                                            <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                                            <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>
                                            <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-32"></div></td>
                                            <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>
                                            <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-20"></div></td>
                                            <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                                            <td className="px-6 py-4 text-right"><div className="h-8 bg-gray-200 rounded w-8 ml-auto"></div></td>
                                        </tr>
                                    ))
                                ) : devices.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="px-6 py-12 text-center text-gray-400 italic">
                                            No devices found matching your search.
                                        </td>
                                    </tr>
                                ) : (
                                    devices.map((device) => (
                                        <tr key={device.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap">
                                                <div className="flex items-center gap-3">
                                                    <UserAvatar
                                                        user={{ name: device.user_name, photo: device.photo }}
                                                        size="sm"
                                                    />
                                                    <span>{device.user_name}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap align-middle">
                                                <span className={`px-2 py-1 rounded text-xs font-semibold ${device.role === 'Admin' ? 'bg-purple-100 text-purple-700' : 'bg-green-100 text-green-700'}`}>
                                                    {device.role || 'Employee'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 align-middle">
                                                <div className="max-w-[200px] truncate font-mono text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded border border-gray-100" title={device.device_id}>
                                                    {device.device_id}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap align-middle">{device.os}</td>
                                            <td className="px-6 py-4 whitespace-nowrap align-middle">
                                                <span className="flex items-center gap-2">
                                                    {device.device_type === 'Mobile' ? <Smartphone size={16} /> : <Monitor size={16} />}
                                                    {device.device_type}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-gray-500 whitespace-nowrap align-middle">
                                                {formatDateOnly(device.created_at)}
                                            </td>
                                            <td className="px-6 py-4 text-right align-middle">
                                                <div className="flex items-center justify-end gap-2">
                                                    {/* View Button */}
                                                    <button
                                                        onClick={() => {
                                                            setDeviceToView(device);
                                                            setViewModalOpen(true);
                                                        }}
                                                        className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded hover:bg-blue-100 transition whitespace-nowrap"
                                                    >
                                                        View
                                                    </button>

                                                    {/* Delete Button */}
                                                    <button
                                                        onClick={() => initiateDelete(device)}
                                                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition"
                                                        title="Delete Device"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* PAGINATION FOOTER */}
                    <div className="mt-auto border-t border-gray-200 bg-white p-4 flex items-center justify-between">
                        <span className="text-sm text-gray-600 font-medium">
                            Page {currentPage} to {totalPages}
                        </span>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={handlePrev}
                                disabled={currentPage === 1}
                                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-gray-600"
                            >
                                <ChevronLeft size={18} />
                            </button>

                            <span className="bg-blue-600 text-white w-8 h-8 flex items-center justify-center rounded-lg font-bold text-sm shadow-sm">
                                {currentPage}
                            </span>

                            <button
                                onClick={handleNext}
                                disabled={currentPage === totalPages}
                                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-gray-600"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>
                </div>

            </div>
            {/* DELETE MODAL */}
            {deleteModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200">
                        <h3 className="text-xl font-bold text-gray-900 mb-2">Delete Device?</h3>
                        <p className="text-gray-600 text-sm mb-6">
                            Are you sure you want to delete <span className="font-semibold text-gray-800">{deviceToDelete?.user_name}'s</span> device? This action cannot be undone.
                        </p>

                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setDeleteModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-gray-600 hover:bg-gray-100 font-medium transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                disabled={isDeleting}
                                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium transition shadow-lg hover:shadow-red-500/30 flex items-center gap-2"
                            >
                                {isDeleting ? "Deleting..." : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* VIEW MODAL */}
            {viewModalOpen && deviceToView && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-gray-900">Device Details</h3>
                            <button
                                onClick={() => setViewModalOpen(false)}
                                className="text-gray-400 hover:text-gray-600 transition"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="grid grid-cols-3 gap-4 pb-4 border-b border-gray-100">
                                <div className="col-span-1 text-sm font-medium text-gray-500">User Name</div>
                                <div className="col-span-2 text-sm font-semibold text-gray-900">{deviceToView.user_name}</div>
                            </div>

                            <div className="grid grid-cols-3 gap-4 pb-4 border-b border-gray-100">
                                <div className="col-span-1 text-sm font-medium text-gray-500">Device ID</div>
                                <div className="col-span-2 text-sm font-mono text-gray-600 bg-gray-50 p-1.5 rounded break-all">
                                    {deviceToView.device_id}
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-4 pb-4 border-b border-gray-100">
                                <div className="col-span-1 text-sm font-medium text-gray-500">OS</div>
                                <div className="col-span-2 text-sm text-gray-900">{deviceToView.os}</div>
                            </div>

                            <div className="grid grid-cols-3 gap-4 pb-4 border-b border-gray-100">
                                <div className="col-span-1 text-sm font-medium text-gray-500">Device Type</div>
                                <div className="col-span-2 text-sm text-gray-900 flex items-center gap-2">
                                    {deviceToView.device_type === 'Mobile' ? <Smartphone size={16} /> : <Monitor size={16} />}
                                    {deviceToView.device_type}
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-4">
                                <div className="col-span-1 text-sm font-medium text-gray-500">Created At</div>
                                <div className="col-span-2 text-sm text-gray-900">
                                    {formatUserTimezone(deviceToView.created_at)}
                                </div>
                            </div>
                        </div>

                        <div className="mt-8 flex justify-end">
                            <button
                                onClick={() => setViewModalOpen(false)}
                                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition shadow-lg hover:shadow-blue-500/30"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
