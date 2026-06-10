// src/layouts/DashboardLayout.jsx

import React, { useState } from "react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import { X } from 'lucide-react';

/**
 * DashboardLayout
 * The central layout wrapper. Must now accept activeTab and setActiveTab
 * to control the Sidebar and Header navigation links.
 */
export default function DashboardLayout({ title, subtitle, children, activeTab, setActiveTab, headerActions }) {
        const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

        // Lock body scroll when mobile menu is open
        React.useEffect(() => {
                if (mobileMenuOpen) {
                        document.body.style.overflow = 'hidden';
                } else {
                        document.body.style.overflow = 'unset';
                }
                return () => {
                        document.body.style.overflow = 'unset';
                };
        }, [mobileMenuOpen]);

        return (
                <div className="flex h-screen overflow-hidden bg-navy text-white page-gradient">
                        {/* Desktop Sidebar - Fixed Position */}
                        <div className="hidden lg:block fixed top-0 left-0 h-full w-72 z-30">
                                <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
                        </div>

                        {/* Mobile overlay - High Z-index with blur and darker dim */}
                        {mobileMenuOpen && (
                                <div
                                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] lg:hidden"
                                        onClick={() => setMobileMenuOpen(false)}
                                        aria-hidden="true"
                                />
                        )}

                        {/* Mobile Sidebar Slide-In */}
                        <div
                                className={`fixed inset-y-0 left-0 w-72 h-full bg-[#0e1a2e] shadow-2xl z-[70] transform transition-transform duration-300 lg:hidden
        ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`}
                        >
                                {/* Close Button */}
                                <button
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="absolute top-4 right-4 text-gray-400 hover:text-white transition z-50 p-2"
                                >
                                        <X size={24} />
                                </button>

                                {/* Sidebar Component */}
                                <div className="h-full w-full overflow-y-auto">
                                        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} onMobileClose={() => setMobileMenuOpen(false)} isMobile={true} />
                                </div>
                        </div>

                        {/* Main Content Area - Scrollable */}
                        <div className="flex-1 flex flex-col lg:ml-72 h-full overflow-y-auto relative">

                                {/* Header */}
                                <Header
                                        title={title}
                                        subtitle={subtitle}
                                        // Pass navigation state for mobile tabs
                                        activeTab={activeTab}
                                        setActiveTab={setActiveTab}
                                        onMenuClick={() => setMobileMenuOpen((open) => !open)}
                                        headerActions={headerActions}
                                />

                                {/* Page Content */}
                                <main className="px-4 sm:px-8 lg:px-10 py-6 min-h-[calc(100vh-72px)]">
                                        {children}
                                </main>
                        </div>
                </div>
        );
}