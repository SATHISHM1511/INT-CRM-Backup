import React, { useState, useEffect } from "react";

export default function TroubleLoginModal({ isOpen, onClose, onSubmit }) {
  // Now acts as a Forgot Password modal — collects email and sends a reset
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEmail("");
      setSubmitting(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);

    try {
      if (typeof onSubmit === "function") {
        await onSubmit({ email: email.trim() });
      } else {
        // Default: simulate sending reset link
        console.log("Forgot password requested for:", email.trim());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
      onClose && onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={() => onClose && onClose()} />

      <div className="relative bg-white w-full max-w-md mx-4 rounded-lg shadow-lg p-6 z-10">
        <div className="flex items-start justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-800">Forgot Password</h3>
          <button
            aria-label="Close"
            className="text-gray-500 hover:text-gray-700"
            onClick={() => onClose && onClose()}
          >
            ✕
          </button>
        </div>

        <p className="text-sm text-gray-600 mb-4">
          Enter your work email and we'll send a password reset link to help you regain access.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Work Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full border rounded-md p-2"
              placeholder="you@company.com"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => onClose && onClose()}
              className="px-4 py-2 rounded bg-gray-100 text-gray-700 hover:bg-gray-200"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded bg-primary-700 text-white hover:bg-primary-800 disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Send Reset Link"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
