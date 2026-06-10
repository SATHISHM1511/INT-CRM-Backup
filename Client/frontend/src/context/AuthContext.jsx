// src/context/AuthContext.jsx

import { createContext, useContext, useState, useEffect } from "react";
import { TL_USERS, EMPLOYEE_USERS } from "../utils/roleRules";
import { useNotification } from "./NotificationContext";
import { addMessage } from "../utils/messageStore";
import { getClientFingerprint } from "../utils/deviceFingerprint";

const AuthContext = createContext();

// Key for storing user in localStorage
const USER_STORAGE_KEY = "workflow_user";

/**
 * Read user from storage and return it (or null).
 * Centralised so both initial state and refresh read the same way.
 */
function readUserFromStorage() {
  try {
    const raw =
      localStorage.getItem(USER_STORAGE_KEY) ||
      sessionStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  // ─── auth state ────────────────────────────────────────────────────────────
  const [user, setUser] = useState(() => readUserFromStorage());

  /**
   * authReady:
   *  false  → we haven't finished verifying/restoring the session yet
   *  true   → restore attempt is done (user may be null if no session / expired)
   *
   * Child components (dashboards, etc.) MUST wait for authReady === true
   * before making authenticated API calls.
   */
  const [authReady, setAuthReady] = useState(false);

  const { showNotification } = useNotification();

  // ─── login ─────────────────────────────────────────────────────────────────
  const login = async (email, password, rememberMe = false) => {
    if (!email || !password) {
      try {
        showNotification({
          title: "Login Error",
          message: "Please enter both email and password",
          type: "error",
          duration: 4000,
          icon: "⚠️",
        });
        addMessage({
          type: "error",
          title: "Login Error",
          description: "Missing email or password",
          icon: "⚠️",
        });
      } catch (err) {}
      return null;
    }

    try {
      const fingerprint = getClientFingerprint();

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-device-fingerprint": fingerprint,
        },
        body: JSON.stringify({ email, password, rememberMe }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed");
      }

      const loggedUser = {
        ...data.user,
        token: data.token,
      };

      setUser(loggedUser);
      setAuthReady(true); // auth is definitely ready now

      try {
        localStorage.setItem("token", data.token);
        if (rememberMe) {
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(loggedUser));
          sessionStorage.removeItem(USER_STORAGE_KEY);
        } else {
          sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(loggedUser));
          localStorage.removeItem(USER_STORAGE_KEY);
        }
      } catch (error) {
        console.error("Error setting storage:", error);
      }

      try {
        showNotification({
          title: "Login",
          message: `Logged in as ${loggedUser.email}`,
          type: "login",
          duration: 4000,
          icon: "🔓",
        });
        addMessage({
          type: "login",
          title: "User Logged In",
          description: `User ${loggedUser.email} logged in.`,
          icon: "🔓",
        });
      } catch (err) {}

      return loggedUser;
    } catch (error) {
      console.error("Login Error:", error);
      try {
        showNotification({
          title: "Login Failed",
          message: error.message || "Invalid email or password",
          type: "error",
          duration: 4000,
          icon: "❌",
        });
        addMessage({
          type: "login",
          title: "Failed Login",
          description: `Invalid login attempt for ${email}: ${error.message}`,
          icon: "❌",
        });
      } catch (err) {}
      return null;
    }
  };

  // ─── session restore on mount ───────────────────────────────────────────────
  /**
   * On every app start (page load / tab open / browser open):
   *  1. Read stored user + token from storage
   *  2. Verify the token with the backend
   *  3. If valid → restore user state + set axios header
   *  4. If invalid/expired → logout & clear storage
   *  5. Always set authReady = true when done
   *
   * This guarantees that dashboard API calls never fire before auth is restored.
   */
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      const storedUser = readUserFromStorage();

      if (!storedUser || !storedUser.token) {
        // No stored session → nothing to restore
        if (!cancelled) setAuthReady(true);
        return;
      }

      // Determine profile endpoint based on role
      const isAdmin =
        storedUser.role === "Admin" || storedUser.role === "admin";
      const endpoint = isAdmin ? "/api/admin/profile/me" : "/api/profile/me";

      try {
        const res = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${storedUser.token}` },
        });

        if (cancelled) return;

        if (res.ok) {
          const freshData = await res.json();

          // ⚠️  CRITICAL: The profile endpoint returns its own `id` (the profile
          // table's auto-increment PK) and may return `employee_id`.  We must
          // NEVER let those overwrite the auth-critical values that came from
          // the JWT token (stored in storedUser).  Only safe profile fields
          // (photo, name, phone, department, etc.) should be merged.
          const safeProfileFields = {
            photo:      freshData.photo      ?? storedUser.photo,
            name:       freshData.name       ?? storedUser.name,
            phone:      freshData.phone      ?? storedUser.phone,
            department: freshData.department ?? storedUser.department,
            dob:        freshData.dob        ?? storedUser.dob,
            location:   freshData.location   ?? storedUser.location,
            skills:     freshData.skills     ?? storedUser.skills,
          };

          const restoredUser = {
            ...storedUser,        // keep all original JWT fields (id, employee_id, company_name, role …)
            ...safeProfileFields, // overlay only safe display fields
            token: storedUser.token, // always keep original token
          };

          setUser(restoredUser);

          // Sync storage with freshest data
          if (localStorage.getItem(USER_STORAGE_KEY)) {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(restoredUser));
          } else {
            sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(restoredUser));
          }

          // Also keep the "token" key in localStorage up-to-date
          localStorage.setItem("token", storedUser.token);
        } else if (res.status === 401) {
          // Token expired / invalid → clear session
          console.warn("Session expired during restore. Logging out.");
          _clearSession();
        } else {
          // Other server error → keep existing stored user rather than logging out
          // (e.g. 500 during server restart — don't punish the user)
          setUser(storedUser);
        }
      } catch (networkErr) {
        // Network offline or server down → keep stored user so UI isn't broken
        console.warn("Network error during session restore – using cached user:", networkErr.message);
        if (!cancelled) setUser(storedUser);
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    };

    restoreSession();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run ONCE on mount

  // ─── fetchCurrentUser (manual refresh of profile data) ─────────────────────
  const fetchCurrentUser = async () => {
    try {
      const storedUser = readUserFromStorage();
      if (!storedUser) return;

      const isAdmin =
        storedUser.role === "Admin" || storedUser.role === "admin";
      const endpoint = isAdmin ? "/api/admin/profile/me" : "/api/profile/me";

      const res = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${storedUser.token}` },
      });

      if (res.ok) {
        const freshData = await res.json();

        // ⚠️  Same protection as restoreSession: only overlay safe display
        // fields — never let the profile endpoint's own `id` overwrite the
        // auth-critical employee id / company_name from the JWT.
        const safeProfileFields = {
          photo:      freshData.photo      ?? storedUser.photo,
          name:       freshData.name       ?? storedUser.name,
          phone:      freshData.phone      ?? storedUser.phone,
          department: freshData.department ?? storedUser.department,
          dob:        freshData.dob        ?? storedUser.dob,
          location:   freshData.location   ?? storedUser.location,
          skills:     freshData.skills     ?? storedUser.skills,
        };

        const updatedUser = {
          ...storedUser,
          ...safeProfileFields,
          token: storedUser.token,
        };

        setUser(updatedUser);

        if (localStorage.getItem(USER_STORAGE_KEY)) {
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updatedUser));
        } else {
          sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updatedUser));
        }
      } else if (res.status === 401) {
        console.warn("Session expired. Logging out.");
        logout();
      }
    } catch (error) {
      console.error("Failed to sync user profile", error);
    }
  };

  // ─── updateUserPhoto (instant local update) ─────────────────────────────────
  const updateUserPhoto = (photoUrl) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, photo: photoUrl };

      if (localStorage.getItem(USER_STORAGE_KEY)) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      } else {
        sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      }
      return updated;
    });
  };

  // ─── internal session clear (without redirect) ──────────────────────────────
  const _clearSession = () => {
    setUser(null);
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem("token");
      sessionStorage.removeItem(USER_STORAGE_KEY);
    } catch {}
  };

  // ─── logout ─────────────────────────────────────────────────────────────────
  const logout = () => {
    _clearSession();

    try {
      showNotification({
        title: "Logout",
        message: "You have been logged out.",
        type: "logout",
        duration: 3500,
        icon: "🔒",
      });
      addMessage({
        type: "logout",
        title: "User Logged Out",
        description: `User logged out.`,
        icon: "🔒",
      });
    } catch (err) {}

    setTimeout(() => {
      window.location.href = "/";
    }, 300);
  };

  return (
    <AuthContext.Provider
      value={{ user, login, logout, updateUserPhoto, fetchCurrentUser, authReady }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);