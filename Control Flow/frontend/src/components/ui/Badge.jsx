import React from 'react';

const Badge = ({ children, variant = "default", className = "" }) => {
    const variants = {
        success: "bg-green-500/20 text-green-400 border-green-500/30",
        warning: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
        error: "bg-red-500/20 text-red-400 border-red-500/30",
        default: "bg-teal/15 text-teal border-teal/30",
        neutral: "bg-white/10 text-gray-300 border-white/20",
    };

    return (
        <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${variants[variant]} ${className}`}
        >
            {children}
        </span>
    );
};

export default Badge;
