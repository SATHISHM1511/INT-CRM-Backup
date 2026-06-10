import React from 'react';
import { Sidebar, Header } from './Dashboard';

const Meetings = ({ setView }) => {
    const users = [
        { name: 'Admin', role: 'Admin', available: true },
        { name: 'Karthikeyan Kannan', role: 'Admin', available: true },
        { name: 'Arijit Mondal', role: 'Full Stack Developer', available: true },
        { name: 'Divakar K', role: 'AI Intern', available: true },
        { name: 'Gokulakrishnan K', role: 'AI Engineer', available: true },
        { name: 'Kailash', role: 'ELECTRONICS ENGINEER', available: true },
        { name: 'Rajagopal', role: 'Full Stack / ML', available: true },
    ];

    return (
        <div className="min-h-screen bg-[#F8FAFC]">
            <Sidebar active="Meetings" setView={setView} />
            <div className="ml-64">
                <Header />
                <main className="p-10 space-y-10">
                    <div className="max-w-6xl mx-auto">
                        <h1 className="text-3xl font-black text-[#1E1B4B] mb-6">Meetings Dashboard</h1>

                        <button className="px-8 py-3 bg-[#DC2626] text-white rounded-xl font-bold flex items-center gap-3 shadow-lg shadow-red-500/20 mb-10 hover:bg-red-700 transition-all">
                            Instant Meet (LIVE)
                        </button>

                        <div className="grid lg:grid-cols-2 gap-10">
                            <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm p-8 flex flex-col h-[500px]">
                                <h2 className="text-lg font-black text-[#1E1B4B] mb-8">Available Users</h2>
                                <div className="flex-1 overflow-y-auto pr-4 custom-scrollbar space-y-4">
                                    <div className="pb-2 border-b border-slate-50">
                                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-4">Admins</p>
                                        {users.filter(u => u.role === 'Admin').map((user, i) => (
                                            <div key={i} className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-50 mb-2">
                                                <div>
                                                    <span className="text-sm font-bold text-dark">{user.name} </span>
                                                    <span className="text-[10px] text-slate-400 font-bold">({user.role})</span>
                                                </div>
                                                <span className="bg-emerald-100 text-emerald-600 px-3 py-1 rounded text-[10px] font-black uppercase">Available</span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="pt-2">
                                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-4">Employees</p>
                                        {users.filter(u => u.role !== 'Admin').map((user, i) => (
                                            <div key={i} className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-50 mb-2">
                                                <div>
                                                    <span className="text-sm font-bold text-dark">{user.name} </span>
                                                    <span className="text-[10px] text-slate-400 font-bold">({user.role})</span>
                                                </div>
                                                <span className="bg-emerald-100 text-emerald-600 px-3 py-1 rounded text-[10px] font-black uppercase">Available</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm p-8 h-[200px] flex flex-col">
                                <div className="flex justify-between items-center mb-10">
                                    <h2 className="text-lg font-black text-[#1E1B4B]">Meeting Schedule</h2>
                                    <button className="px-6 py-2 bg-[#0EA5E9] text-white rounded-lg font-bold text-sm shadow-md shadow-blue-500/10">Schedule Meet</button>
                                </div>
                                <div className="flex-1 flex items-center justify-center border-2 border-dashed border-slate-100 rounded-3xl opacity-50">
                                    <p className="text-xs font-bold text-slate-400">No upcoming meetings</p>
                                </div>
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

export default Meetings;
