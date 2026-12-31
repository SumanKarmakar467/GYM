import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../api/api";
import { ArrowLeft, ArrowRight, Check, KeyRound, LockKeyhole, MailCheck } from "lucide-react";
import PublicShell, { MotionButton } from "../components/crimson/PublicShell";
import "./recovery.css";

function RecoveryWaves() {
  return (
    <svg className="recovery-waves" viewBox="0 0 1440 800" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="recovery-steel">
          <stop stopColor="currentColor" />
          <stop offset=".24" stopColor="#ffaaa2" />
          <stop offset=".5" stopColor="currentColor" stopOpacity=".1" />
          <stop offset=".78" stopColor="#ffaaa2" />
          <stop offset="1" stopColor="currentColor" />
        </linearGradient>
      </defs>
      {Array.from({ length: 28 }, (_, i) => (
        <path key={i} pathLength="100"
          d={`M-80 ${135 + i * 15} C300 ${145 + i * 21} 315 ${785 - i * 15} 720 400 S1170 ${-120 + i * 22} 1520 ${370 + i * 13}`}
        />
      ))}
    </svg>
  );
}

export default function Recovery() {
  const { pathname, hash } = useLocation(),
    reset = pathname === "/reset-password";
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [done, setDone] = useState(false),
    [show, toggle] = useState(false);
  const Badge = done ? (reset ? Check : MailCheck) : (reset ? KeyRound : LockKeyhole);
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setMessage("");
    setBusy(true);
    try {
      if (reset) data.token = hash.slice(1);
      if (
        import.meta.env.DEV &&
        data.email &&
        import.meta.env.VITE_LOCAL_ROLE_EMAILS?.includes(data.email.trim().toLowerCase())
      ) {
        setMessage("Local practice accounts cannot receive email. Use your local sign-in details.");
        return;
      }
      await api.post("/auth" + pathname, data, { skipAuthRedirect: true });
      setMessage(
        reset
          ? "You can now sign in with your new password."
          : "If you have an eligible account, check your inbox for a link valid for 15 minutes.",
      );
      setDone(true);
    } catch (err) {
      setMessage(err.response?.data?.message || "Unable to process this request. Please try again later.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <PublicShell>
      <section className="view auth-view recovery-view">
        <div className="auth-background" aria-hidden="true" />
        <RecoveryWaves />
        <div className="login-form-wrap recovery-card">
          <div className="recovery-badge" key={String(done)} aria-hidden="true">
            <Badge size={30} strokeWidth={1.7} />
          </div>
          <div className="eyebrow"><span className="mini-line" /> ACCOUNT RECOVERY</div>
          <h1>
            {done ? (reset ? "Password updated" : "Check your inbox")
              : (reset ? "Set a new password" : "Forgot password?")}
          </h1>
          <p role="status">
            {done ? message : reset
              ? "Choose a new password with at least 12 characters."
              : "Enter your account email and we'll send you a link to reset your password."}
          </p>
          {!done && (
            <form onSubmit={submit} aria-busy={busy}>
              {reset ? (
                <div>
                  <label htmlFor="new-password">New password</label>
                  <div className="password-input">
                    <input id="new-password" name="password" type={show ? "text" : "password"}
                      required minLength={12} autoComplete="new-password" />
                    <button type="button" className="show-password" onClick={() => toggle(!show)}
                      aria-label={show ? "Hide password" : "Show password"}>
                      {show ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="recovery-email">Email address</label>
                  <input id="recovery-email" name="email" type="email" required
                    placeholder="you@example.com" autoComplete="email" />
                </div>
              )}
              {message && <div role="alert">{message}</div>}
              <button className="btn primary form-submit" aria-busy={busy} disabled={busy}>
                {busy ? (reset ? "Updating..." : "Sending...") : (reset ? "Update password" : "Email reset link")}
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </form>
          )}
          {reset && !done && message && <Link className="recovery-retry" to="/forgot-password">Request a new link</Link>}
          <Link className="recovery-return" to="/login">
            <ArrowLeft size={16} aria-hidden="true" /> Return to sign in
          </Link>
        </div>
        <MotionButton fixed />
      </section>
    </PublicShell>
  );
}
