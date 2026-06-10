import React, { useState, useEffect } from 'react';
import { Calendar, X, Plus, Trash2, PartyPopper, MapPin } from 'lucide-react';
import { holidayApi } from '../utils/api';

import { formatDateOnly, formatTimeOnly, formatUserTimezone } from "../utils/dateUtils";

// --- UTILS ---
const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        weekday: 'short'
    });
};

const getRelativeTime = (dateStr) => {
    const diff = new Date(dateStr) - new Date();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return "Today";
    if (days === 1) return "Tomorrow";
    if (days < 0) return "Passed";
    return `in ${days} days`;
};

// --- HOLIDAY LIST MODAL ---
export const HolidayListModal = ({ isOpen, onClose, holidays, adminMode, onHolidayAdded, onHolidayDeleted }) => {
    if (!isOpen) return null;

    const upcoming = holidays.filter(h => new Date(h.date) >= new Date().setHours(0, 0, 0, 0));
    const past = holidays.filter(h => new Date(h.date) < new Date().setHours(0, 0, 0, 0));

    // Admin State
    const [form, setForm] = useState({ name: '', date: '', type: 'company' });
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleAdd = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            await holidayApi.addHoliday(form);
            setForm({ name: '', date: '', type: 'company' });
            if (onHolidayAdded) onHolidayAdded();
        } catch (e) {
            alert("Failed to add holiday");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Delete this holiday?")) return;
        try {
            await holidayApi.deleteHoliday(id);
            if (onHolidayDeleted) onHolidayDeleted();
        } catch (e) {
            alert("Failed to delete (National holidays cannot be deleted)");
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
                {/* Header */}
                <div className="p-6 border-b bg-gradient-to-r from-indigo-500 to-purple-600 text-white flex justify-between items-center">
                    <div>
                        <h3 className="text-2xl font-bold flex items-center gap-2">
                            <Calendar className="w-6 h-6" />
                            Holiday Calendar {new Date().getFullYear()}
                        </h3>
                        <p className="text-indigo-100 text-sm mt-1">
                            {adminMode ? "Manage Company & National Holidays" : "Upcoming official holidays"}
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full transition-colors">
                        <X size={24} />
                    </button>
                </div>

                {/* Content */}
                <div className="overflow-y-auto p-6 space-y-8 flex-1">

                    {/* ADMIN: Add Holiday Form */}
                    {adminMode && (
                        <section className="bg-indigo-50 p-4 rounded-xl border border-indigo-100 mb-6 animate-in slide-in-from-top-2">
                            <h4 className="text-sm font-bold text-indigo-900 mb-3 flex items-center gap-2">
                                <Plus className="w-4 h-4" /> Add Company Holiday
                            </h4>
                            <form onSubmit={handleAdd} className="flex flex-wrap gap-3 items-end">
                                <div className="flex-1 min-w-[200px]">
                                    <input
                                        required
                                        type="text"
                                        className="w-full p-2 border border-indigo-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                        placeholder="Holiday Name"
                                        value={form.name}
                                        onChange={e => setForm({ ...form, name: e.target.value })}
                                    />
                                </div>
                                <div className="w-[130px]">
                                    <input
                                        required
                                        type="date"
                                        className="w-full p-2 border border-indigo-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                        value={form.date}
                                        onChange={e => setForm({ ...form, date: e.target.value })}
                                    />
                                </div>
                                <button
                                    disabled={isSubmitting}
                                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-bold text-sm transition-all disabled:opacity-50"
                                >
                                    Add
                                </button>
                            </form>
                        </section>
                    )}

                    {/* Upcoming Section */}
                    <section>
                        <h4 className="text-lg font-bold text-indigo-900 mb-4 flex items-center gap-2">
                            <PartyPopper className="w-5 h-5 text-indigo-600" />
                            Upcoming Holidays
                        </h4>
                        <div className="grid gap-3">
                            {upcoming.length === 0 ? (
                                <p className="text-gray-500 text-sm italic">No upcoming holidays this year.</p>
                            ) : (
                                upcoming.map((h, idx) => (
                                    <div key={h.id || idx} className="flex items-center justify-between p-4 bg-white border border-indigo-100 rounded-xl shadow-sm hover:shadow-md hover:border-indigo-300 transition-all group">
                                        <div className="flex items-center gap-4">
                                            <div className="w-24 h-16 bg-indigo-50 rounded-lg flex flex-col items-center justify-center text-indigo-700 font-bold border border-indigo-100 shadow-inner px-2">
                                                <span className="text-xs uppercase text-indigo-400">{formatDateOnly(h.date)}</span>
                                                <span className="text-2xl leading-none mt-1">{new Date(h.date).getDate()}</span>
                                            </div>
                                            <div>
                                                <h5 className="font-bold text-gray-800 group-hover:text-indigo-700 transition-colors">{h.name}</h5>
                                                <p className="text-xs text-slate-500 font-medium">{formatDate(h.date)} • {formatDateOnly(h.date)}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${h.type === 'national' ? 'bg-orange-100 text-orange-700' : 'bg-purple-100 text-purple-700'
                                                }`}>
                                                {h.type === 'national' ? 'National' : 'Company'}
                                            </span>
                                            {adminMode && !String(h.id).startsWith('nat_') && (
                                                <button
                                                    onClick={() => handleDelete(h.id)}
                                                    className="text-red-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors"
                                                    title="Delete"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </section>

                    {/* Past Section */}
                    {past.length > 0 && (
                        <section className="opacity-60 grayscale hover:grayscale-0 transition-all duration-300">
                            <h4 className="text-lg font-bold text-gray-500 mb-4 border-t pt-6">Past Holidays</h4>
                            <div className="grid gap-2">
                                {past.map((h, idx) => (
                                    <div key={h.id || idx} className="flex items-center justify-between p-3 bg-gray-50 border border-gray-100 rounded-xl">
                                        <div className="flex items-center gap-3">
                                            <div className="text-gray-400 text-sm font-bold w-24 text-center">
                                                {formatDateOnly(h.date)}
                                            </div>
                                            <div>
                                                <h5 className="font-semibold text-gray-600 text-sm">{h.name}</h5>
                                            </div>
                                        </div>
                                        {adminMode && !String(h.id).startsWith('nat_') && (
                                            <button
                                                onClick={() => handleDelete(h.id)}
                                                className="text-red-400 hover:text-red-600 p-2"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
};

// --- UPCOMING HOLIDAYS CARD (REUSABLE) ---
export const UpcomingHolidaysCard = ({ adminMode = false, titleOverride }) => {
    const [holidays, setHolidays] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(true);

    const loadHolidays = async () => {
        try {
            const data = await holidayApi.getHolidays();
            setHolidays(data);
        } catch (e) {
            console.error("Failed to load holidays", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadHolidays(); }, []);

    const upcoming = holidays.filter(h => new Date(h.date) >= new Date().setHours(0, 0, 0, 0));
    const nextHoliday = upcoming[0];

    return (
        <>
            <div
                className={`group relative overflow-hidden bg-gradient-to-br rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 cursor-pointer text-white p-6 flex flex-col justify-between h-[160px]
                    ${adminMode ? 'from-slate-700 to-slate-900 border border-slate-600' : 'from-indigo-600 to-purple-700'}
                `}
                onClick={() => setIsModalOpen(true)}
            >
                {/* Background Pattern */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none group-hover:bg-white/20 transition-all"></div>

                <div className="relative z-10 flex justify-between items-start">
                    <div className="bg-white/20 p-2 rounded-lg backdrop-blur-md">
                        <Calendar className="w-6 h-6 text-white" />
                    </div>
                    {nextHoliday && (
                        <span className="text-xs font-bold bg-white/20 px-2 py-1 rounded backdrop-blur-md">
                            {getRelativeTime(nextHoliday.date)}
                        </span>
                    )}
                </div>

                <div className="relative z-10 mt-4">
                    <h3 className="text-sm font-bold opacity-80 uppercase tracking-wider mb-1">
                        {titleOverride || "Upcoming Holiday"}
                    </h3>
                    {loading ? (
                        <div className="animate-pulse h-6 w-32 bg-white/30 rounded"></div>
                    ) : nextHoliday ? (
                        <>
                            <h3 className="text-lg font-bold leading-tight line-clamp-1" title={nextHoliday.name}>
                                {nextHoliday.name}
                            </h3>
                            <p className="text-white/80 text-sm mt-1 font-medium">
                                {formatDate(nextHoliday.date)}
                            </p>
                        </>
                    ) : (
                        <p className="text-sm font-medium opacity-80">No upcoming holidays</p>
                    )}
                </div>

                <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300">
                    <span className="text-xs font-bold bg-white text-indigo-600 px-3 py-1.5 rounded-full shadow-lg">
                        {adminMode ? "Manage" : "View All"}
                    </span>
                </div>
            </div>

            <HolidayListModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                holidays={holidays}
                adminMode={adminMode}
                onHolidayAdded={loadHolidays}
                onHolidayDeleted={loadHolidays}
            />
        </>
    );
};

// DO NOT Export AdminHolidayManager anymore as it's deprecated/integrated
