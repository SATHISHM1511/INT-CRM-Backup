import React from 'react';
import { Sidebar, Header } from './Dashboard';

const Tasks = ({ setView }) => {
    const taskList = [
        { title: 'check 2', assigned: 'Sathish M', status: 'Pending', priority: true },
        { title: 'noted', assigned: 'Sathish M, Gokulakrishnan K', status: 'In Progress', priority: true },
        { title: 'Attendace', assigned: 'GokulaKrishnan', status: 'Pending', type: 'Attendance' },
        { title: 'crm electron', assigned: 'Sathish M', status: 'In Progress', priority: true },
    ];

    return (
        <div className="min-h-screen bg-[#F8FAFC]">
            <Sidebar active="Tasks" setView={setView} />
            <div className="ml-64">
                <Header />
                <main className="p-10">
                    <div className="max-w-5xl mx-auto">
                        <div className="flex justify-between items-center mb-10">
                            <h2 className="text-3xl font-black text-[#1E1B4B]">Admin Task Review Panel</h2>
                            <button className="flex items-center gap-2 px-6 py-3 bg-[#DC2626] text-white rounded-xl font-bold text-sm shadow-lg shadow-red-500/20 hover:bg-red-700 transition-all">
                                <span className="bg-white/20 rounded-full w-5 h-5 flex items-center justify-center">!</span>
                                Create Priority Task
                            </button>
                        </div>

                        <div className="space-y-6">
                            {taskList.map((task, i) => (
                                <div key={i} className={`p-8 rounded-[2rem] border transition-all hover:shadow-xl ${task.status === 'In Progress' ? 'bg-[#EEF2FF] border-[#E0E7FF]' : 'bg-white border-slate-100'}`}>
                                    <div className="flex justify-between items-center">
                                        <div className="flex gap-6 items-center">
                                            {task.priority && (
                                                <span className="bg-[#DC2626] text-white text-[10px] font-black px-2 py-1 rounded uppercase tracking-widest">
                                                    Priority
                                                </span>
                                            )}
                                            <div>
                                                <h3 className="text-2xl font-black text-[#1E1B4B]">{task.title}</h3>
                                                <p className="text-xs text-slate-400 font-bold mt-1">
                                                    {task.type === 'Attendance' ? 'Submitted by' : 'Assigned To'}: <span className="text-[#4F46E5]">{task.assigned}</span>
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-10">
                                            <span className={`text-sm font-bold ${task.status === 'In Progress' ? 'text-blue-500' : 'text-slate-400'}`}>
                                                {task.status}
                                            </span>
                                            <button className="px-6 py-2 bg-[#FEE2E2] text-[#991B1B] rounded-lg font-black text-sm hover:bg-[#FECACA] transition-colors border border-red-100 shadow-sm">
                                                View
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
};

export default Tasks;
