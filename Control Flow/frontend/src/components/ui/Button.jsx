import React from 'react';

const Button = ({ children, variant = "primary", className = "", ...props }) => {
    const variants = {
        primary: "bg-teal text-white hover:bg-opacity-90 glow-teal shadow-lg border-none",
        secondary: "bg-gold text-navy hover:bg-opacity-90 glow-gold shadow-lg border-none",
        outline: "border-2 border-teal text-teal hover:bg-teal/10",
        danger: "bg-red-500 text-white hover:bg-red-600 shadow-lg",
        ghost: "text-muted hover:text-white hover:bg-white/5",
    };

    return (
        <button
            className={`px-6 py-2.5 rounded-xl font-bold transition-all duration-200 active:scale-95 ${variants[variant]} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
};

export default Button;
