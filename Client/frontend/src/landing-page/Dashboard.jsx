import React from 'react';

const Sidebar = ({ active, setView }) => {
    const items = [
        { icon: '📊', label: 'Dashboard', view: 'dashboard' },
        { icon: '📅', label: 'Attendance', view: 'dashboard' },
        { icon: '📋', label: 'Tasks', view: 'tasks' },
        { icon: '📂', label: 'Projects', view: 'projects' },
        { icon: '📹', label: 'Meetings', view: 'meetings' },
        { icon: '💬', label: 'Chat', view: 'dashboard' },
        { icon: '📧', label: 'Messages', view: 'dashboard' },
        { icon: '🏠', label: 'Leave', view: 'dashboard' },
        { icon: '📢', label: 'Announcements', view: 'dashboard' },
        { icon: '👥', label: 'Employees', view: 'dashboard' },
        { icon: '📄', label: 'EOD', view: 'dashboard' },
        { icon: '📁', label: 'Documents', view: 'dashboard' },
        { icon: '💳', label: 'Billing Hub', view: 'dashboard' },
        { icon: '📱', label: 'Devices', view: 'dashboard' },
    ];

    return (
        <div className="w-64 bg-[#1E1B4B] h-screen fixed left-0 top-0 text-white overflow-y-auto pb-10 shadow-2xl z-50">
            <div className="p-6 flex items-center gap-3 border-b border-white/10 mb-4">
                <div className="w-8 h-8 bg-gradient-to-br from-primary to-accent rounded-lg flex items-center justify-center">
                    <span className="text-white font-black italic text-xs">INT</span>
                </div>
                <span className="text-xl font-black tracking-tight">Admin Panel</span>
            </div>
            <nav className="px-4 space-y-1">
                {items.map((item, i) => (
                    <button
                        key={i}
                        onClick={() => setView(item.view)}
                        className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all text-sm font-bold ${item.label === active ? 'bg-[#4F46E5] text-white shadow-lg' : 'hover:bg-white/5 text-slate-400'}`}
                    >
                        <span className="text-lg">{item.icon}</span>
                        {item.label}
                    </button>
                ))}
            </nav>
            <div className="mt-8 px-4 pt-8 border-t border-white/10">
                <button
                    onClick={() => setView('landing')}
                    className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-red-400 hover:bg-red-400/10 transition-all text-sm font-bold"
                >
                    <span>🚪</span>
                    Logout
                </button>
            </div>
        </div>
    );
};

const Header = ({ onSearch }) => (
    <header className="h-20 bg-white border-b border-slate-100 flex items-center justify-between px-10 sticky top-0 z-40">
        <div>
            <h1 className="text-2xl font-black text-[#1E1B4B]">Welcome back, Admin</h1>
            <p className="text-xs text-slate-400 font-bold">Skandax Nexus Private Limited Admin Panel</p>
        </div>
        <div className="flex items-center gap-6">
            <div className="bg-slate-50 border border-slate-100 rounded-full px-4 py-2 flex items-center gap-2">
                <span className="text-slate-400">🔍</span>
                <input type="text" placeholder="Search pages..." className="bg-transparent outline-none text-sm font-medium w-48" />
            </div>
            <button className="relative p-2">
                <span className="text-lg">🔔</span>
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
            </button>
            <div className="w-10 h-10 bg-[#4F46E5] rounded-full flex items-center justify-center text-white font-black text-xs">AD</div>
        </div>
    </header>
);

const Dashboard = ({ setView }) => {
    return (
        <div className="min-h-screen bg-[#F8FAFC]">
            <Sidebar active="Dashboard" setView={setView} />
            <div className="ml-64">
                <Header />
                <main className="p-10 space-y-10">
                    {/* Top Row Stats */}
                    <div className="grid grid-cols-2 gap-8">
                        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm border-t-4 border-t-green-500 flex items-center justify-between bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-green-50/50 via-transparent to-transparent">
                            <div className="flex items-center gap-6">
                                <div className="w-14 h-14 bg-green-50 rounded-2xl flex items-center justify-center text-3xl">👥</div>
                                <div>
                                    <p className="text-slate-400 font-bold text-sm">Currently Working</p>
                                    <h2 className="text-4xl font-black text-dark">3</h2>
                                </div>
                            </div>
                            <span className="text-slate-300">▼</span>
                        </div>
                        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm border-t-4 border-t-red-500 flex items-center justify-between bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-red-50/50 via-transparent to-transparent">
                            <div className="flex items-center gap-6">
                                <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center text-3xl">❌</div>
                                <div>
                                    <p className="text-slate-400 font-bold text-sm">Absentees Today</p>
                                    <h2 className="text-4xl font-black text-dark">11</h2>
                                </div>
                            </div>
                            <span className="text-slate-300">▼</span>
                        </div>
                    </div>

                    {/* Middle Row Details */}
                    <div className="grid grid-cols-2 gap-8">
                        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
                            <h3 className="text-lg font-black text-dark mb-6">Task Details</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-6 bg-slate-50 rounded-2xl text-center">
                                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mb-1">Total</p>
                                    <p className="text-2xl font-black text-dark">5</p>
                                </div>
                                <div className="p-6 bg-blue-50/50 rounded-2xl text-center">
                                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mb-1">Today</p>
                                    <p className="text-2xl font-black text-dark">0</p>
                                </div>
                                <div className="p-6 bg-amber-50 rounded-2xl text-center">
                                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mb-1">Pending</p>
                                    <p className="text-2xl font-black text-dark">3</p>
                                </div>
                                <div className="p-6 bg-emerald-50 rounded-2xl text-center">
                                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mb-1">Completed</p>
                                    <p className="text-2xl font-black text-dark">0</p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
                            <h3 className="text-lg font-black text-dark mb-6">Project Summary</h3>
                            <div className="space-y-4">
                                <div className="flex justify-between items-center p-4 border-b border-slate-50">
                                    <span className="text-sm font-bold text-slate-500">Total Projects</span>
                                    <span className="text-lg font-black text-orange-500">3</span>
                                </div>
                                <div className="flex justify-between items-center p-4 border-b border-slate-50">
                                    <span className="text-sm font-bold text-slate-500">In Progress</span>
                                    <span className="text-lg font-black text-blue-500">3</span>
                                </div>
                                <div className="flex justify-between items-center p-4">
                                    <span className="text-sm font-bold text-slate-500">Completed</span>
                                    <span className="text-lg font-black text-green-500">0</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Row Feed */}
                    <div className="grid grid-cols-4 gap-6">
                        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm h-64 flex flex-col">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-sm font-black text-dark uppercase tracking-widest">Recent Messages</h3>
                                <button className="text-[10px] font-black text-primary uppercase">View All</button>
                            </div>
                            <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar">
                                <div className="flex gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-blue-100 flex-shrink-0"></div>
                                    <div>
                                        <p className="text-xs font-bold text-dark leading-tight">Welcome back, Admin — By System</p>
                                        <p className="text-[10px] text-slate-400 font-bold mt-1 text-right">09:28</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm h-64 flex flex-col">
                            <h3 className="text-sm font-black text-dark uppercase tracking-widest mb-6">Announcements</h3>
                            <div className="flex-1 space-y-4">
                                <div className="p-4 bg-slate-50 rounded-2xl flex justify-between items-start">
                                    <span className="text-xs font-bold text-dark">pongal</span>
                                    <span className="text-[10px] text-slate-400 font-bold">22/01/2026</span>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm h-64 flex flex-col">
                            <h3 className="text-sm font-black text-dark uppercase tracking-widest mb-6">Upcoming Meetings</h3>
                            <div className="flex-1 flex flex-col items-center justify-center text-center opacity-50">
                                <span className="text-4xl mb-2">📅</span>
                                <p className="text-xs font-bold text-slate-400">No upcoming meetings</p>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm h-64 flex flex-col">
                            <h3 className="text-sm font-black text-dark uppercase tracking-widest mb-6">Recent EOD Messages</h3>
                            <div className="flex-1 flex flex-col items-center justify-center text-center opacity-50">
                                <span className="text-4xl mb-2">📝</span>
                                <p className="text-xs font-bold text-slate-400">No EODs today</p>
                            </div>
                        </div>
                    </div>
                </main>
            </div>

            <style dangerouslySetInnerHTML={{
                __html: `
                .custom-scrollbar::-webkit-scrollbar { width: 4px; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: #E2E8F0; border-radius: 10px; }
            `}} />
        </div>
    );
};

export default Dashboard;
export { Sidebar, Header };
