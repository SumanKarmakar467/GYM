import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import PublicShell, { Icon } from "../components/crimson/PublicShell";
import useAuth from "../hooks/useAuth";
import { getPostAuthRoute } from "../utils/authRoute";

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loginDemo, loginWithGoogle } = useAuth();

  const role = ["owner", "customer", "trainer"].find(
    (r) => location.hash === "#" + r,
  );
  function choose(next) {
    navigate("/login" + (next ? "#" + next : ""), {
      replace: true,
      state: location.state,
    });
    if (!next) {
      setForm({ email: "", password: "" });
      setShowPassword(false);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }
  useEffect(() => {
    if (!role) return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById("loginFormWrap")
        ?.scrollIntoView({
          block: "center",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        }),
    );
    return () => cancelAnimationFrame(frame);
  }, [role]);
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState("");

  useEffect(() => {
    const redirected = sessionStorage.getItem("redirected") === "1";
    const sessionExpired = sessionStorage.getItem("session_expired") === "1";

    if (redirected || sessionExpired) {
      setBanner(
        sessionExpired
          ? "Your session expired. Please log in again."
          : "Please log in to continue.",
      );
      sessionStorage.removeItem("redirected");
      sessionStorage.removeItem("session_expired");
    }
  }, []);

  useEffect(() => {
    if (!banner) {
      return undefined;
    }

    const timer = window.setTimeout(() => setBanner(""), 3000);
    return () => window.clearTimeout(timer);
  }, [banner]);

  const getErrorMessage = (error, fallback) => {
    const status = error.response?.status;
    const serverMessage = error.response?.data?.message;
    if (status === 503) {
      return "Server is waking up — please try again in a few seconds.";
    }
    if (status === 429) {
      return "Too many attempts. Please wait a minute and try again.";
    }
    return serverMessage || fallback;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const nextUser = await login({...form,requestedRole:role});
      const target = getPostAuthRoute(nextUser, location.state?.from);
      toast.success("Welcome back.");
      navigate(target, { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error, "Invalid email or password."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setSubmitting(true);

    try {
      const nextUser = await loginWithGoogle(role);
      const target = getPostAuthRoute(nextUser, location.state?.from);
      toast.success("Welcome back.");
      navigate(target, { replace: true });
    } catch (error) {
      toast.error(
        getErrorMessage(error, "Google sign-in failed. Please try again."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setSubmitting(true);

    try {
      const nextUser = await loginDemo();
      const target = getPostAuthRoute(nextUser, location.state?.from);
      toast.success("Demo mode ready.");
      navigate(target, { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error, "Demo login is unavailable."));
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name) => ({
    name,
    value: form[name],
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
  });
  return (
    <PublicShell>
      <div id="loginPage" className="view auth-view">
        <div className="auth-background"></div>
        <section className="auth-inner">
          <Link className="back-link" to="/#home">
            ‹ Back to home
          </Link>
          <div className="auth-heading">
            <div className="eyebrow">
              <span className="mini-line"></span> WELCOME BACK
            </div>
            <h1>
              Enter your <em>space.</em>
            </h1>
            <p>Choose your role to access your dedicated gym workspace.</p>
          </div>
          {banner && <p role="status">{banner}</p>}
          <div className="login-role-grid">
            <button
              className={
                role === "owner" ? "login-card selected" : "login-card"
              }
              data-role="owner"
              disabled={submitting}
              aria-pressed={role === "owner"}
              onClick={() => choose("owner")}
            >
              <div className="login-icon" data-icon="owner">
                <Icon role="owner" />
              </div>
              <h2>Owner</h2>
              <p>Manage your gym, members and team.</p>
              <span className="card-action">Continue as owner </span>
            </button>
            <button
              className={
                role === "customer" ? "login-card selected" : "login-card"
              }
              data-role="customer"
              disabled={submitting}
              aria-pressed={role === "customer"}
              onClick={() => choose("customer")}
            >
              <div className="login-icon" data-icon="customer">
                <Icon role="customer" />
              </div>
              <h2>Customer</h2>
              <p>Access your fitness journey and training.</p>
              <span className="card-action">Continue as customer </span>
            </button>
            <button
              className={
                role === "trainer" ? "login-card selected" : "login-card"
              }
              data-role="trainer"
              disabled={submitting}
              aria-pressed={role === "trainer"}
              onClick={() => choose("trainer")}
            >
              <div className="login-icon" data-icon="trainer">
                <Icon role="trainer" />
              </div>
              <h2>Trainer</h2>
              <p>Coach your members and manage training.</p>
              <span className="card-action">Continue as trainer </span>
            </button>
          </div>
          {role && (
            <div id="loginFormWrap" className="login-form-wrap">
              <div className="form-top">
                <div>
                  <div className="eyebrow">
                    <span className="mini-line"></span>{" "}
                    <span id="loginRoleLabel">{role.toUpperCase()} LOGIN</span>
                  </div>
                  <h2 id="loginFormTitle">Sign in as {role}</h2>
                </div>
                <button
                  className="plain"
                  id="changeRole"
                  disabled={submitting}
                  onClick={() => choose(null)}
                  type="button"
                >
                  Change role
                </button>
              </div>
              <form onSubmit={handleSubmit} id="loginForm">
                <label htmlFor="loginEmail">Email address</label>
                <input
                  id="loginEmail"
                  type="email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  {...field("email")}
                />
                <label htmlFor="loginPassword">Password</label>
                <div className="password-input">
                  <input
                    id="loginPassword"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    required
                    autoComplete="current-password"
                    {...field("password")}
                  />
                  <button
                    type="button"
                    className="show-password"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={(showPassword ? "Hide" : "Show") + " password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <button
                  className="btn primary form-submit"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? "Please wait…" : "Log in"}
                </button>
                <div className="auth-extras">
                  <Link to="/forgot-password">Forgot password?</Link>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleGoogleLogin}
                  >
                    Continue with Google
                  </button>
                  {import.meta.env.DEV &&
                    import.meta.env.VITE_ENABLE_DEMO_LOGIN === "true" && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleDemoLogin}
                      >
                        Try Demo
                      </button>
                    )}
                </div>
              </form>
            </div>
          )}
          <p className="auth-switch">
            New customer? <Link to="/register">Create an account</Link>
          </p>
        </section>
      </div>
    </PublicShell>
  );
};
export default LoginPage;
