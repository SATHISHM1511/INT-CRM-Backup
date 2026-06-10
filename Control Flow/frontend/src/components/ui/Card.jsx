import React from 'react';

const Card = ({ children, className = "", glow = false }) => {
    return (
        <div
            className={`glass-card p-6 ${glow ? "glow-teal" : ""} ${className}`}
        >
            {children}
        </div>
    );
};

export default Card;
