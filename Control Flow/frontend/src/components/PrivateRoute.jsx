import React, { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";

const PrivateRoute = () => {
    const token = localStorage.getItem("cf_token");

    // UseEffect to double-check or handle side effects if needed
    useEffect(() => {
        if (!token) {
            console.log("No token found, redirecting to login...");
        }
    }, [token]);

    // If no token, redirect to CRM Login
    if (!token) {
        // Redirect logic: we can't use <Navigate to="..." /> for external URLs easily standardly within RR unless we use a wrapper.
        // For external redirect, valid approach is window.location handled here or returning null + effect.
        // But Navigate is for internal. 
        // Let's return a simple redirect component or just null and effect.
        window.location.href = `${import.meta.env.VITE_CRM_FRONTEND_URL}/?error=unauthorized`;
        return null;
    }

    // If token exists, render child routes
    return <Outlet />;
};

export default PrivateRoute;
