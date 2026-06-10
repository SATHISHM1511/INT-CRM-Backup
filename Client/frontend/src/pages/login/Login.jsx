// src/pages/login/Login.jsx

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import TroubleLoginModal from "../../components/common/auth/TroubleLoginModal";
import RegisterModal from "../../components/common/auth/RegisterModal";

import LoginHelpModal from "../../components/common/auth/LoginHelpModal";
import { HelpCircle, Eye, EyeOff, X, Key } from "lucide-react";
import { useNotification } from "../../context/NotificationContext";
import { addMessage } from "../../utils/messageStore";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const { login, user } = useAuth();
  const navigate = useNavigate();
  const { showNotification } = useNotification();
  const [helpOpen, setHelpOpen] = useState(false);
  const [loginHelpOpen, setLoginHelpOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [savedLogins, setSavedLogins] = useState([]);
  const [showLogins, setShowLogins] = useState(false);
  const isElectron = typeof window !== 'undefined' && !!window.electron;

  // 🔄 Persistent Login Support: Redirect if user session already exists (on tab reopen)
  useEffect(() => {
    if (user) {
      if (user.role === "admin") navigate("/admin/dashboard");
      else if (user.role === "super_admin") {
        const cfUrl = `${import.meta.env.VITE_CONTROL_FLOW_FRONTEND_URL}/super-admin/dashboard?token=${user.token}`;
        window.location.href = cfUrl;
      }
      else navigate("/employee/dashboard");
    }
  }, [user, navigate]);

  // Load saved logins if in Electron
  useEffect(() => {
    if (isElectron) {
      loadLogins();
    }
  }, [isElectron]);

  const loadLogins = async () => {
    if (window.electron && window.electron.getLogins) {
      const logins = await window.electron.getLogins();
      setSavedLogins(logins || []);
    }
  };

  const handleSelectLogin = async (selectedEmail) => {
    setEmail(selectedEmail);
    if (window.electron && window.electron.getPassword) {
      const result = await window.electron.getPassword(selectedEmail);
      if (result.success) {
        setPassword(result.password);
      }
    }
    setShowLogins(false);
  };

  const handleRemoveLogin = async (e, emailToRemove) => {
    e.stopPropagation();
    if (window.electron && window.electron.removeLogin) {
      await window.electron.removeLogin(emailToRemove);
      loadLogins();
    }
  };

  const handleLogin = async () => {
    const user = await login(email, password, rememberMe);
    if (!user) return;

    // Save credentials if in Electron
    if (isElectron && window.electron.saveCredentials) {
      await window.electron.saveCredentials(email, password);
    }

    if (user.role === "admin") navigate("/admin/dashboard");
    else if (user.role === "super_admin") {
      // Redirect to Control Flow Frontend (assuming port 5174) with token
      // NOTE: In production, send token via secure cookie or one-time exchange
      const cfUrl = `${import.meta.env.VITE_CONTROL_FLOW_FRONTEND_URL}/super-admin/dashboard?token=${user.token}`;
      window.location.href = cfUrl;
    }
    else navigate("/employee/dashboard");
  };

  return (
    <div className="flex justify-center items-center h-screen bg-gradient-to-br from-primary-200 to-primary-300">

      <div className="bg-white p-12 rounded-2xl shadow-xl w-full max-w-sm border border-gray-200">

        {/* LOGO + TITLES */}
        <div className="text-center mb-10">

          {/* ⭐ COMPANY LOGO (Option B: public/logo.png) */}
          <img
            src="/skandax_int_logo.png"
            alt="Skandax INT Logo"
            className="w-20 h-20 mx-auto mb-4 drop-shadow-lg object-contain"
          />

          <h1 className="text-4xl font-extrabold text-indigo-700 tracking-tight">
            Skandax INT
          </h1>

          <h2 className="text-xl font-semibold text-gray-800 mt-3">
            Welcome to Your Dashboard
          </h2>

          <p className="text-gray-500 text-sm mt-1">
            Access the Admin or Employee portal by signing in below.
          </p>
        </div>

        {/* FORM FIELDS */}
        <div className="space-y-6">

          <div className="relative">
            <label
              htmlFor="email"
              className="block text-sm font-semibold text-gray-700 mb-1"
            >
              Work Email Address
            </label>
            <input
              id="email"
              type="email"
              placeholder="e.g., john.doe@company.com"
              className="w-full p-3 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 transition"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => isElectron && savedLogins.length > 0 && setShowLogins(true)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              aria-label="Work Email Address"
              autoComplete="off"
            />

            {/* Autofill Suggestions Menu */}
            {showLogins && savedLogins.length > 0 && (
              <div className="absolute z-50 mt-1 w-full bg-[#1e1e1e] border border-gray-700 rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="flex items-center justify-between p-3 border-b border-gray-800 bg-[#252525]">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-gray-500">Suggested Logins</span>
                  <button onClick={() => setShowLogins(false)} className="text-gray-500 hover:text-white transition">
                    <X size={14} />
                  </button>
                </div>
                <div className="max-h-60 overflow-y-auto">
                  {savedLogins.map((login) => (
                    <div
                      key={login.email}
                      className="group flex items-center justify-between p-3 hover:bg-[#2a2a2a] cursor-pointer border-b border-gray-800 last:border-0 transition-colors"
                      onClick={() => handleSelectLogin(login.email)}
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-900/30 flex items-center justify-center border border-indigo-500/30">
                          <img src="/skandax_int_logo.png" className="w-5 h-5 object-contain opacity-80" alt="" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium text-gray-200 truncate max-w-[180px]">
                            {login.email}
                          </span>
                          <span className="text-[10px] text-gray-500 font-mono tracking-[0.2em] mt-0.5">
                            ••••••••
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={(e) => handleRemoveLogin(e, login.email)}
                        className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/10 text-gray-500 hover:text-red-400 rounded-md transition-all"
                        title="Remove login"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="p-2 border-t border-gray-800 bg-[#252525] flex items-center justify-center">
                  <button
                    className="flex items-center space-x-2 text-[11px] text-indigo-400 hover:text-indigo-300 font-medium transition py-1"
                    onClick={() => {
                        // In a real app this might open Electron settings
                        setShowLogins(false);
                    }}
                  >
                    <Key size={12} />
                    <span>Manage passwords...</span>
                  </button>
                </div>
              </div>
            )}
            
            {/* Click surface to close dropdown */}
            {showLogins && (
                <div 
                    className="fixed inset-0 z-40 bg-transparent" 
                    onClick={() => setShowLogins(false)}
                />
            )}
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-gray-700 mb-1"
            >
              Secure Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your confidential password"
                className="w-full p-3 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 transition pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                aria-label="Secure Password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 focus:outline-none"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          {/* Remember Me + Forgot */}
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <input
                id="remember-me"
                name="remember-me"
                type="checkbox"
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-900">
                Keep me logged in
              </label>
            </div>

            <div className="text-sm">
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="font-medium text-indigo-600 hover:text-indigo-500"
              >
                Forgot password?
              </button>
            </div>
          </div>

          {/* Login Button */}
          <button
            onClick={handleLogin}
            className="w-full flex justify-center py-3 px-4 rounded-lg shadow-sm text-lg font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition transform hover:scale-[1.01]"
          >
            Access Portal
          </button>

          {/* Register Link */}
          <div className="mt-4 text-center">
            <p className="text-sm text-gray-600">
              New here?{" "}
              <button
                onClick={() => setRegisterOpen(true)}
                className="font-semibold text-indigo-600 hover:text-indigo-500 hover:underline"
              >
                Register
              </button>
            </p>
          </div>
        </div>

        {/* Footer */}
        <p className="mt-8 text-center text-xs text-gray-500 border-t pt-4">
          Powered by Skandax-Nexus © 2025
        </p>

      </div>

      <TroubleLoginModal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        onSubmit={async (payload) => {
          try {
            const response = await fetch("/api/auth/forgot-password", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: payload.email }),
            });

            const data = await response.json();

            if (!response.ok) {
              throw new Error(data.message || "Failed to send reset link");
            }

            showNotification({
              title: "Reset Link Sent",
              message: data.message || "If the email exists, a password reset link has been sent.",
              type: "password_reset",
              duration: 4500,
              icon: "📧",
            });

            addMessage({
              type: "password_reset",
              title: "Password Reset Requested",
              description: `Password reset requested for ${payload.email}`,
              icon: "📧",
            });
          } catch (err) {
            console.error(err);
            showNotification({
              title: "Request Failed",
              message: err.message || "Could not send reset link.",
              type: "error",
              duration: 4500,
              icon: "❌",
            });
          } finally {
            setHelpOpen(false);
          }
        }}
      />

      {/* --- LOGIN PAGE HELP SYSTEM (NEW) --- */}

      {/* 1. Floating Help Icon */}
      <div className="fixed bottom-6 left-6 z-40 group">
        <button
          onClick={() => setLoginHelpOpen(true)}
          className="flex items-center justify-center w-14 h-14 bg-white rounded-full shadow-lg border border-gray-100 hover:scale-110 hover:shadow-2xl transition-all duration-300 group-hover:border-indigo-100"
          aria-label="Need Help?"
        >
          <HelpCircle className="w-8 h-8 text-indigo-600 transition-transform duration-300 group-hover:rotate-12" />
        </button>
        {/* Tooltip */}
        <div className="absolute left-16 top-1/2 -translate-y-1/2 ml-2 w-max px-3 py-1 bg-gray-900 text-white text-xs font-medium rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-300 shadow-md">
          Need Help?
        </div>
      </div>

      {/* 2. Login Help Modal */}
      <LoginHelpModal
        isOpen={loginHelpOpen}
        onClose={() => setLoginHelpOpen(false)}
      />

      {/* 3. Register Modal */}
      <RegisterModal
        isOpen={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onSuccess={() => {
          showNotification({
            title: "Registration Successful",
            message: "Please login with your new credentials.",
            type: "success",
            duration: 5000,
            icon: "✅"
          });
        }}
      />

    </div >
  );
}
