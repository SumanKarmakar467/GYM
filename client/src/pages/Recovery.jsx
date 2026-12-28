import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../api/api";
import AuthShell, { Field } from "../components/AuthShell";
export default function Recovery() {
  const { pathname, hash } = useLocation(),
    reset = pathname === "/reset-password";
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [done, setDone] = useState(false),
    [show, toggle] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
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
          ? "Password updated. Sign in again."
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
    <AuthShell
      title={reset ? "New password" : "Reset password"}
      footer={<Link to="/login">Return to sign in</Link>}
    >
      {!done && (
        <form onSubmit={submit}>
          {reset ? (
            <Field
              name="password"
              type="password"
              label="New password (at least 12 characters)"
              minLength={12}
              autoComplete="new-password"
              reveal={show}
              toggle={toggle}
            />
          ) : (
            <Field name="email" type="email" label="Account email" autoComplete="email" />
          )}
          <button className="copper-btn" disabled={busy}>
            {reset ? "Update password" : "Email reset link"}
          </button>
        </form>
      )}
      <p role="status">{message}</p>
    </AuthShell>
  );
}
