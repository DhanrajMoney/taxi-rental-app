import React, { useState } from "react";
import { AuthAPI } from "../api/client.js";
import { APP_VERSION } from "../App.jsx";
import "../styles/auth.css";

export default function Login({ onLogin }) {
  const resetParams = new URLSearchParams(window.location.search);
  const resetToken = resetParams.get("reset_token");
  const [mode, setMode] = useState(resetToken ? "reset" : "login");
  const [email, setEmail] = useState(resetParams.get("email") || "admin@ridedesk.test");
  const [password, setPassword] = useState("password");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      if (mode === "forgot") {
        await AuthAPI.forgotPassword(email);
        setMessage("If an account exists for this email, a reset link has been sent.");
      } else if (mode === "reset") {
        await AuthAPI.resetPassword({ email, token: resetToken, password, password_confirmation: passwordConfirmation });
        setMessage("Password reset successfully. You can now sign in.");
        setMode("login");
        setPassword("");
        setPasswordConfirmation("");
        window.history.replaceState({}, "", window.location.pathname);
      } else {
        const response = await AuthAPI.login({ email, password });
        onLogin(response);
      }
    } catch (requestError) {
      setError(requestError?.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const isLogin = mode === "login";
  const isReset = mode === "reset";

  return (
    <main className="auth-page">
      <div className="auth-split">
        <aside className="auth-brand-panel">
          <div className="auth-brand-content">
            <span className="auth-brand-badge">🚕 RideDesk Fleet OS</span>
            <h2 className="auth-brand-title">Fleet &amp; Driver Operations, Simplified.</h2>
            <p className="auth-brand-subtitle">
              Manage bookings, dispatch taxis, track maintenance, and monitor driver compliance from one unified command center.
            </p>
            <ul className="auth-feature-list">
              <li><span>⚡</span> Real-time booking &amp; dispatch control</li>
              <li><span>🛡️</span> Automated license &amp; document alerts</li>
              <li><span>📊</span> Revenue, GST &amp; fleet utilization reports</li>
            </ul>
          </div>

          <div className="auth-taxi-road" aria-hidden="true">
            <div className="auth-taxi-track">
              <svg
                className="auth-taxi-svg"
                viewBox="0 0 120 48"
                width="88"
                height="35"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect x="46" y="4" width="22" height="7" rx="2" fill="#102f3a" />
                <text x="57" y="9.5" textAnchor="middle" fill="#fbbf24" fontSize="5" fontWeight="bold">TAXI</text>
                <path
                  d="M14 26 L26 14 C28 12 31 11 35 11 H76 C80 11 83 12 85 15 L96 24 H106 C110 24 112 26 112 30 V35 C112 37 110 38 108 38 H14 C11 38 9 36 9 33 V29 C9 27 11 26 14 26 Z"
                  fill="#f59e0b"
                  stroke="#102f3a"
                  strokeWidth="2"
                />
                <path d="M31 14 H53 V23 H22 L31 14 Z" fill="#e0f2fe" stroke="#102f3a" strokeWidth="1.5" />
                <path d="M57 14 H76 L85 23 H57 V14 Z" fill="#e0f2fe" stroke="#102f3a" strokeWidth="1.5" />
                <rect x="34" y="28" width="44" height="3" fill="#102f3a" opacity="0.85" />
                <rect x="107" y="27" width="4" height="5" rx="1" fill="#fef08a" />
                <circle cx="30" cy="38" r="7" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
                <circle cx="30" cy="38" r="2.5" fill="#cbd5e1" />
                <circle cx="88" cy="38" r="7" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
                <circle cx="88" cy="38" r="2.5" fill="#cbd5e1" />
              </svg>
            </div>
          </div>
        </aside>

        <section className="auth-form-panel">
          <form className="card form auth-form" onSubmit={submit}>
            <div className="auth-form-header">
              <h1>{isLogin ? "Welcome back" : isReset ? "Create new password" : "Reset password"}</h1>
              <p>
                {isLogin
                  ? "Sign in to Rent A Ride Desk to manage taxis and drivers."
                  : isReset
                    ? "Enter a new password for your account."
                    : "Enter your email and we will send you a reset link."}
              </p>
            </div>
            <label>
              Email Address
              <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@ridedesk.test" />
            </label>
            {isLogin || isReset ? (
              <label>
                Password
                <input type="password" minLength="8" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" />
              </label>
            ) : null}
            {isReset ? (
              <label>
                Confirm Password
                <input type="password" minLength="8" required value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} placeholder="••••••••" />
              </label>
            ) : null}
            {error && <p className="error">{error}</p>}
            {message && <p className="success-message">{message}</p>}
            <button type="submit" className="primary auth-submit-btn" disabled={loading}>
              {loading ? "Please wait..." : isLogin ? "Sign in" : isReset ? "Reset password" : "Send reset link"}
            </button>
            {isLogin ? (
              <button type="button" className="auth-link" onClick={() => { setMode("forgot"); setError(""); setMessage(""); }}>
                Reset password?
              </button>
            ) : (
              <button type="button" className="auth-link" onClick={() => { setMode("login"); setError(""); setMessage(""); }}>
                Back to sign in
              </button>
            )}
          </form>
          <footer className="app-footer auth-footer">
            <span>Rent A Ride Desk</span>
            <span>Taxi &amp; Driver Management</span>
            <span>v{APP_VERSION}</span>
          </footer>
        </section>
      </div>
    </main>
  );
}
