import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AuthShell, { Field } from "../components/AuthShell";
import useAuth from "../hooks/useAuth";
import { getPostAuthRoute } from "../utils/authRoute";

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loginDemo, loginWithGoogle } = useAuth();

  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState("");

  useEffect(() => {
    const redirected = sessionStorage.getItem("redirected") === "1";
    const sessionExpired = sessionStorage.getItem("session_expired") === "1";

    if (redirected || sessionExpired) {
      setBanner(sessionExpired ? "Your session expired. Please log in again." : "Please log in to continue.");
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
      const nextUser = await login(form);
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
      const nextUser = await loginWithGoogle();
      const target = getPostAuthRoute(nextUser, location.state?.from);
      toast.success("Welcome back.");
      navigate(target, { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error, "Google sign-in failed. Please try again."));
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
    <AuthShell
      busy={submitting}
      title="Welcome back"
      google={handleGoogleLogin}
      footer={
        <>
          New to GymForge? <Link to="/register">Create account</Link>
        </>
      }
    >
      {banner && <p role="status">{banner}</p>}
      <form onSubmit={handleSubmit}>
        <Field label="Email address" type="email" autoComplete="email" {...field("email")} />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          {...field("password")}
          reveal={showPassword}
          toggle={setShowPassword}
        />
        <Link to="/forgot-password">Forgot password?</Link>
        <button className="copper-btn" type="submit" disabled={submitting}>
          {submitting ? "Please wait…" : "Sign in"}
        </button>
      </form>
      {import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_LOGIN === "true" && (
        <button disabled={submitting} onClick={handleDemoLogin}>
          Try Demo
        </button>
      )}
    </AuthShell>
  );
};
export default LoginPage;
