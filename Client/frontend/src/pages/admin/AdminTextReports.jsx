
import React, { useState } from "react";
import { Search, Filter, ChevronLeft, ChevronRight } from "lucide-react";
import UserAvatar from "../../components/common/meet/UserAvatar";

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../../utils/dateUtils";

const AdminTextReports = ({ reports }) => {
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const [dateFilter, setDateFilter] = useState("");

    // Helper: 12-Hour Format
    const formatTime12Hour = (timeStr) => {
        if (!timeStr) return "";
        // Check if already in AM/PM format
        if (timeStr.toLowerCase().includes('am') || timeStr.toLowerCase().includes('pm')) return timeStr;

        const [hours, minutes] = timeStr.split(':');
        const h = parseInt(hours, 10);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 || 12;
        return `${h12}:${minutes} ${ampm}`;
    };

    // Filter Logic
    const filteredReports = reports.filter(report => {
        const name = report.employee_name || report.name || "";
        const matchesSearch = name.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === "All" || (report.status || "Completed") === statusFilter;

        let matchesDate = true;
        if (dateFilter) {
            const reportDate = new Date(report.created_at).toISOString().split('T')[0];
            matchesDate = reportDate === dateFilter;
        }

        return matchesSearch && matchesStatus && matchesDate;
    });

    // Pagination Logic
    const totalPages = Math.ceil(filteredReports.length / itemsPerPage);
    const paginatedReports = filteredReports.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden animate-in fade-in duration-300">
            {/* FILTERS HEADER */}
            <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    <input
                        type="text"
                        placeholder="Search by Employee..."
                        className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    />
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                    {/* DATE FILTER */}
                    <div className="relative">
                        <input
                            type="date"
                            value={dateFilter}
                            onChange={(e) => { setDateFilter(e.target.value); setCurrentPage(1); }}
                            className="pl-3 pr-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm"
                        />
                    </div>

                    {/* STATUS FILTER */}
                    <div className="relative">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <select
                            value={statusFilter}
                            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                            className="pl-9 pr-8 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer appearance-none"
                        >
                            <option value="All">All Status</option>
                            <option value="Completed">Completed</option>
                            <option value="Hold">Hold</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Urgent">Urgent</option>
                        </select>
                    </div>
                </div>
            </div>
            {/* TABLE */}
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                        <tr>
                            <th className="p-4 border-b">Employee</th>
                            <th className="p-4 border-b w-1/3">Type of Work</th>
                            <th className="p-4 border-b">Working Hours</th>
                            <th className="p-4 border-b text-center">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {paginatedReports.length === 0 ? (
                            <tr>
                                <td colSpan="4" className="p-8 text-center text-gray-400 italic">
                                    No reports found matching your filters.
                                </td>
                            </tr>
                        ) : (
                            paginatedReports.map((report) => (
                                <tr key={report.id} className="hover:bg-gray-50/50 transition-colors">
                                    <td className="p-4 align-top">
                                        <div className="flex items-center gap-3">
                                            <UserAvatar
                                                user={{
                                                    name: report.employee_name || report.name || "Unknown",
                                                    photo: report.employee_photo || report.photo // Backend now sends employee_photo
                                                }}
                                                size="sm"
                                                className="bg-blue-500 text-white"
                                            />
                                            <div>
                                                <div className="font-semibold text-gray-900 text-sm">
                                                    {report.employee_name || report.name || "Unknown"}
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    {report.employee_email || report.email}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-4 align-top">
                                        <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed line-clamp-3">
                                            {report.work_description || report.work || "No description"}
                                        </p>
                                    </td>
                                    <td className="p-4 align-top whitespace-nowrap">
                                        <div className="text-sm text-gray-900 font-medium">
                                            {formatTime12Hour(report.start_time)} - {formatTime12Hour(report.end_time)}
                                        </div>
                                        <div className="text-xs text-gray-500 mt-0.5">
                                            {formatDateOnly(report.created_at)}
                                        </div>
                                    </td>
                                    <td className="p-4 align-top text-center">
                                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold border
                      ${report.status === 'Completed' ? 'bg-green-50 text-green-700 border-green-100' :
                                                report.status === 'Hold' ? 'bg-orange-50 text-orange-700 border-orange-100' :
                                                    report.status === 'Urgent' ? 'bg-red-50 text-red-700 border-red-100' :
                                                        'bg-blue-50 text-blue-700 border-blue-100' // In Progress
                                            }`}>
                                            {report.status || "Unknown"}
                                        </span>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
            {/* PAGINATION */}
            {totalPages > 1 && (
                <div className="p-4 border-t border-gray-100 flex justify-between items-center bg-gray-50/30">
                    <span className="text-sm text-gray-500">
                        Page <span className="font-bold text-gray-900">{currentPage}</span> of {totalPages}
                    </span>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="p-1 px-3 bg-white border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm font-medium"
                        >
                            Prev
                        </button>
                        <button
                            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className="p-1 px-3 bg-white border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm font-medium"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminTextReports;
