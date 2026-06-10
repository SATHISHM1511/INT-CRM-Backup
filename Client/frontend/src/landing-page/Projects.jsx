import React from 'react';
import { Sidebar, Header } from './Dashboard';

const Projects = ({ setView }) => {
    return (
        <div className="min-h-screen bg-[#F8FAFC]">
            <Sidebar active="Projects" setView={setView} />
            <div className="ml-64">
                <Header />
                <main className="p-10">
                    <div className="max-w-6xl mx-auto">
                        <div className="flex justify-between items-center mb-8">
                            <div>
                                <h1 className="text-4xl font-black text-[#1E1B4B] mb-2">Projects</h1>
                                <p className="text-slate-400 font-bold text-sm">Manage teams, track progress, and organize documents.</p>
                            </div>
                            <button className="px-6 py-3 bg-[#4F46E5] text-white rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-indigo-500/20">
                                <span className="text-xl">+</span>
                                New Project
                            </button>
                        </div>

                        <div className="bg-white border border-slate-100 rounded-2xl p-4 mb-10 flex items-center gap-3">
                            <span className="text-slate-400">🔍</span>
                            <input type="text" placeholder="Search projects by title..." className="flex-1 bg-transparent outline-none text-sm font-medium" />
                        </div>

                        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden p-10">
                            <div className="flex justify-between items-start mb-10">
                                <div>
                                    <span className="bg-blue-100 text-blue-600 px-3 py-1 rounded text-[10px] font-black uppercase tracking-widest mb-4 inline-block">In Progress</span>
                                    <h2 className="text-4xl font-black text-[#1E1B4B] mb-2">Test project</h2>
                                    <div className="flex gap-6 text-slate-400 text-sm font-bold">
                                        <span className="flex items-center gap-2 italic">📅 Start: 01/02/2026</span>
                                        <span className="flex items-center gap-2 italic">📌 Deadline: 10/02/2026</span>
                                    </div>
                                </div>
                                <div className="flex gap-4">
                                    <button className="px-6 py-2 bg-[#4F46E5] text-white rounded-lg font-bold text-sm">Edit Details</button>
                                    <button className="px-6 py-2 bg-[#FEE2E2] text-[#991B1B] rounded-lg font-bold text-sm border border-red-100">Delete</button>
                                </div>
                            </div>

                            <div className="mb-12">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Team Progress <span className="text-blue-500">(Total Days: 10)</span></span>
                                    <span className="text-2xl font-black text-dark">0%</span>
                                </div>
                                <div className="h-4 bg-slate-100 rounded-full overflow-hidden">
                                    <div className="h-full bg-blue-500 w-[0%] transition-all duration-1000"></div>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-6 mb-12">
                                <div className="p-6 bg-slate-50 rounded-2xl">
                                    <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Total Tasks</p>
                                    <p className="text-2xl font-black text-dark">0</p>
                                </div>
                                <div className="p-6 bg-slate-50 rounded-2xl">
                                    <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Completed</p>
                                    <p className="text-2xl font-black text-dark">0</p>
                                </div>
                                <div className="p-6 bg-slate-50 rounded-2xl">
                                    <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Pending</p>
                                    <p className="text-2xl font-black text-dark">0</p>
                                </div>
                            </div>

                            <div className="flex justify-between items-end">
                                <div>
                                    <h3 className="text-xl font-black text-[#1E1B4B] mb-8">Project Tasks</h3>
                                    <div className="flex-1 flex flex-col items-center justify-center p-10 border-2 border-dashed border-slate-100 rounded-3xl opacity-50">
                                        <p className="text-sm font-bold text-slate-400">No tasks linked to this project yet.</p>
                                    </div>
                                </div>
                                <div className="w-80 bg-[#FAFAFA] rounded-2xl p-6 border border-slate-100">
                                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Project Summary</h4>
                                    <p className="text-sm text-slate-600 font-medium mb-6">test</p>

                                    <div className="flex justify-between items-center mb-4">
                                        <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">Team Members</h4>
                                        <button className="text-[10px] font-black text-primary uppercase">+ Manage Team</button>
                                    </div>
                                    <div className="space-y-4">
                                        <div className="flex flex-col">
                                            <span className="text-[10px] font-black text-slate-400 uppercase">Team Lead</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
};

export default Projects;
