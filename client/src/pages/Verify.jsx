import { useEffect, useState, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import CodeSlots from "../components/crimson/CodeSlots";
import PublicShell from "../components/crimson/PublicShell";
import useAuth from "../hooks/useAuth";
import api from "../api/api";
import { getPostAuthRoute } from "../utils/authRoute";
import "./verify.css";

export default function Verify() {
  const { completeLogin } = useAuth(),
    navigate = useNavigate(),
    location = useLocation();
  const [data, set] = useState(null),
    [code, change] = useState(""),
    [status, mark] = useState("idle"),
    [error, warn] = useState(""),
    [now, tick] = useState(Date.now()),
    [busy, work] = useState(false);
  const lock = useRef(false),
    controller = useRef(),
    timer = useRef();
  const seconds = (t) => Math.max(0, Math.ceil((t - now) / 1000)) || 0;
  const left = seconds(data?.expiresAt),
    wait = seconds(data?.resendAt);
  async function request(action, value) {
    if (lock.current) return;
    lock.current = true;
    work(true);
    warn("");
    const run = new AbortController();
    controller.current = run;
    const reading = action === "status";
    try {
      const r = await api({
        url: "/auth/otp/" + action,
        method: reading ? "get" : "post",
        data: { code: value },
        signal: run.signal,
        timeout: 25000,
      });
      if (run.signal.aborted) return;
      if (action === "cancel") return navigate("/login", { replace: true });
      if (action === "verify") {
        mark("success");
        timer.current = setTimeout(() => {
          completeLogin(r.data);
          navigate(getPostAuthRoute(r.data.user, location.state?.from), {
            replace: true,
          });
        }, 630);
        return;
      }
      const { serverTime, expiresAt, resendAt } = r.data;
      const delta = Date.now() - serverTime;
      tick(Date.now());
      set({
        ...r.data,
        expiresAt: expiresAt + delta,
        resendAt: resendAt + delta,
      });
      change("");
      mark("idle");
    } catch (e) {
      if (run.signal.aborted) return;
      const retry = Number(e.response?.headers?.["retry-after"]);
      warn(
        (e.response?.data?.message || "Connection failed. Please retry.") +
          (retry ? " Retry in " + retry + "s." : ""),
      );
      if (e.response?.status === 410) set(null);
      if (action === "verify" && e.response?.status === 400) mark("error");
    } finally {
      if (!run.signal.aborted && !timer.current) {
        lock.current = false;
        work(false);
      }
    }
  }
  useEffect(() => {
    request("status");
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => {
      clearInterval(id);
      clearTimeout(timer.current);
      controller.current?.abort();
      lock.current = false;
    };
  }, []);
  return (
    <PublicShell>
      <div className="view auth-view">
        <div className="auth-background" />
        <section className="auth-inner verify-panel">
          <div className="login-form-wrap">
            <div className="eyebrow">
              <span className="mini-line" />
              {data?.role?.toUpperCase()} LOGIN
            </div>
            <h2>Verify your email</h2>
            {data && (
              <>
                <p>Enter the code sent to {data.destination}.</p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (code.length === 6 && left) request("verify", code);
                  }}
                >
                  <CodeSlots
                    key={data.expiresAt}
                    autoFocus
                    value={code}
                    status={status}
                    disabled={(busy && status !== "success") || !left}
                    onChange={(v) => {
                      change(v);
                      mark("idle");
                    }}
                    onComplete={(v) => request("verify", v)}
                    accentColor="#ef4a43"
                    inkColor="#f3f3f2"
                    slotColor="#17191d"
                    ariaLabel="Six-digit email verification code"
                  />
                  <p>
                    {left
                      ? "Code expires in " +
                        Math.floor(left / 60) +
                        ":" +
                        String(left % 60).padStart(2, "0")
                      : "Code expired. Sign in again."}
                  </p>
                  <button
                    className="btn primary form-submit"
                    disabled={
                      busy || !left || code.length !== 6 || status === "error"
                    }
                  >
                    {status === "success"
                      ? "Verified"
                      : busy
                        ? "Please wait…"
                        : "Verify"}
                  </button>
                  <button
                    type="button"
                    disabled={busy || !!wait || !left}
                    onClick={() => request("resend")}
                  >
                    {wait ? "Resend in " + wait + "s" : "Resend code"}
                  </button>
                </form>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {!data && !busy && (
              <button onClick={() => request("status")}>Retry</button>
            )}
            <button
              disabled={busy}
              onClick={() =>
                data ? request("cancel") : navigate("/login", { replace: true })
              }
            >
              Back to login
            </button>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
