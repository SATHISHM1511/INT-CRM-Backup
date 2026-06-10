// src/context/TrialContext.jsx
// Provides trial status to the entire app.
// Fetches /api/billing/trial-status once on mount (after user is set).
// Components can useTrialContext() to read { isExpired, trialData, loading }.

import { createContext, useContext, useState, useEffect, useRef } from "react";
import { useAuth } from "./AuthContext";

const TrialContext = createContext({
    isExpired: false,
    trialData: null,
    loading: true,
    refresh: () => { }
});

export function TrialProvider({ children }) {
    const { user } = useAuth();
    const [trialData, setTrialData] = useState(null);
    const [loading, setLoading] = useState(true);
    const fetchedRef = useRef(false);

    const fetchStatus = async () => {
        if (!user?.token) { setLoading(false); return; }
        try {
            const res = await fetch("/api/billing/trial-status", {
                headers: { Authorization: `Bearer ${user.token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setTrialData(data);
            }
        } catch (e) {
            console.error("[TrialContext] fetch error:", e.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (user?.token && !fetchedRef.current) {
            fetchedRef.current = true;
            fetchStatus();
        } else if (!user) {
            // User logged out — reset
            fetchedRef.current = false;
            setTrialData(null);
            setLoading(true);
        }
    }, [user]);

    // Derive isExpired: only for new companies with trial_ends_at, plan != ACTIVE, and expired
    const isExpired =
        trialData?.has_trial === true &&
        !trialData?.is_existing_company &&
        trialData?.is_expired === true &&
        !trialData?.is_paid;

    return (
        <TrialContext.Provider value={{ isExpired, trialData, loading, refresh: fetchStatus }}>
            {children}
        </TrialContext.Provider>
    );
}

export const useTrialContext = () => useContext(TrialContext);
