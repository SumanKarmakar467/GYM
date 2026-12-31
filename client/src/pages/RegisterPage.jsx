import "../components/crimson/internal.css";
import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import PublicShell, { Icon } from "../components/crimson/PublicShell";
import useAuth from "../hooks/useAuth";
import { getPostAuthRoute } from "../utils/authRoute";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getPasswordStrength = (password) => {
  if (!password) {
    return { label: "", width: "0%", barClass: "bg-steel" };
  }

  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const hasMixed = /(?=.*[a-z])(?=.*[A-Z])|(?=.*[A-Za-z])(?=.*\d)/.test(
    password,
  );

  if (password.length >= 10 && hasNumber && hasSpecial) {
    return { label: "Strong", width: "100%", barClass: "bg-emerald-500" };
  }

  if (password.length >= 8 && password.length <= 10 && hasMixed) {
    return { label: "Medium", width: "66%", barClass: "bg-gold" };
  }

  return { label: "Weak", width: "33%", barClass: "bg-red-500" };
};

const RegisterPage = () => {
  const navigate = useNavigate();
  const { user, register, loginWithGoogle } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    confirmMobile: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const strength = useMemo(
    () => getPasswordStrength(form.password),
    [form.password],
  );

  const finishWelcome = (route) => navigate(route, { replace: true });

  if (user && !submitting) {
    return <Navigate to={getPostAuthRoute(user)} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();

    setFailure(null);
    const name = form.name.trim();
    const email = form.email.trim();
    const password = form.password;
    const confirmPassword = form.confirmPassword;

    if (!name) {
      setFailure({ message: "Full name is required." });
      return;
    }

    if (!emailRegex.test(email)) {
      setFailure({ message: "Please enter a valid email address." });
      return;
    }

    const mobile = form.mobile.replace(/[\s()-]/g, "");
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setFailure({ message: "Enter a 10-digit Indian mobile number." });
      return;
    }
    if (mobile !== form.confirmMobile.replace(/[\s()-]/g, "")) {
      setFailure({ message: "Mobile numbers do not match." });
      return;
    }

    if (password.length < 8) {
      setFailure({ message: "Password must be at least 8 characters." });
      return;
    }

    if (password !== confirmPassword) {
      setFailure({ message: "Passwords do not match." });
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name,
        email,
        mobile,
        password,
      });
      finishWelcome("/verify");
    } catch (error) {
      const status = error.response?.status;
      const serverMessage = error.response?.data?.message;
      let message;
      if(serverMessage)message=serverMessage;
      else if (status === 503) {
        message = "Server is waking up — please try again in a few seconds.";
      } else if (status === 429) {
        message = "Too many attempts. Please wait a minute and try again.";
      } else {
        message = serverMessage || "Registration failed. Please try again.";
      }
      setFailure({ status, message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleRegister = async () => {
    setSubmitting(true);
    try {
      await loginWithGoogle("customer");
      finishWelcome("/verify");
    } catch (error) {
      const status = error.response?.status;
      toast.error(
        status === 503
          ? "Server is waking up — please try again in a few seconds."
          : "Failed to continue with Google.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name) => ({
    name,
    value: form[name],
    onChange: (e) => {
      const raw = e.target.value;
      const value = name === "mobile" || name === "confirmMobile"
        ? raw.replace(/[\s()-]/g, "").replace(/^\+91/, "")
        : raw;
      setForm({ ...form, [name]: value });
    },
  });
  return (
    <PublicShell>
      <div id="signupPage" className="view auth-view">
        <div className="auth-background"></div>
        <section className="signup-inner">
          <div className="signup-aside">
            <Link className="back-link" to="/#home">
              ‹ Back to home
            </Link>
            <div className="eyebrow">
              <span className="mini-line"></span> CUSTOMER MEMBERSHIP
            </div>
            <h1>
              Your next{" "}
              <br />
              chapter
              <br />
              <em>starts here.</em>
            </h1>
            <p>
              Create a customer account and start building a training experience
              that’s right for you.
            </p>
            <div className="signup-visual">
              <div className="signup-ring"></div>
              <div className="signup-icon" data-icon="customer">
                <Icon role="customer" />
              </div>
            </div>
            <p className="auth-switch">
              Already a member? <Link to="/login#customer">Log in</Link>
            </p>
          </div>
          <div className="signup-card">
            <div className="form-top">
              <div>
                <div className="eyebrow">
                  <span className="mini-line"></span> CUSTOMER SIGN UP
                </div>
                <h2>Create your account</h2>
              </div>
              <span className="pill">Customer only</span>
            </div>
            <p className="form-intro">
              We will send a verification code to your email.
            </p>
            <form onSubmit={handleSubmit} id="signupForm">
              <div className="form-grid">
                <div className="full">
                  <label htmlFor="fullName">Full name</label>
                  <input
                    id="fullName"
                    type="text"
                    placeholder="Your name"
                    maxLength="100"
                    required
                    autoComplete="name"
                    {...field("name")}
                  />
                </div>
                <div className="full">
                  <label htmlFor="email">Email address</label>
                  <input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    maxLength="254"
                    required
                    autoComplete="email"
                    {...field("email")}
                  />
                </div>
                <div>
                  <label htmlFor="mobile">Mobile number</label>
                  <div className="mobile-field">
                    <span>+91</span>
                    <input
                      id="mobile"
                      type="tel"
                      autoComplete="tel-national"
                      placeholder="10-digit mobile number"
                      maxLength={20}
                      inputMode="numeric"
                      pattern="[6-9][0-9]{9}"
                      required
                      {...field("mobile")}
                    />
                  </div><small className="strength-text">Used for membership and training notifications.</small>
                </div>
                <div>
                  <label htmlFor="confirmMobile">Confirm mobile number</label>
                  <div className="mobile-field">
                    <span>+91</span>
                    <input
                      id="confirmMobile"
                      type="tel"
                      autoComplete="off"
                      placeholder="Retype mobile number"
                      maxLength={20}
                      inputMode="numeric"
                      pattern="[6-9][0-9]{9}"
                      required
                      {...field("confirmMobile")}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="signupPassword">Password</label>
                  <div className="password-input">
                    <input
                      type={showPassword ? "text" : "password"}
                      id="signupPassword"
                      placeholder="At least 8 characters"
                      minLength="8"
                      required
                      autoComplete="new-password"
                      {...field("password")}
                    />
                    <button
                      type="button"
                      className="show-password"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        (showPassword ? "Hide" : "Show") + " password"
                      }
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  <div className="strength-track">
                    <i
                      id="strengthBar"
                      style={{
                        width: strength.width,
                        background:
                          strength.label === "Strong"
                            ? "#71d79a"
                            : strength.label === "Medium"
                              ? "#e8a94f"
                              : "#ef4a43",
                      }}
                    ></i>
                  </div>
                  <small className="strength-text" id="strengthText">
                    {strength.label
                      ? "Password strength · " + strength.label
                      : "Use at least 8 characters"}
                  </small>
                </div>
                <div>
                  <label htmlFor="confirmPassword">Confirm password</label>
                  <div className="password-input">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      id="confirmPassword"
                      placeholder="Repeat password"
                      required
                      autoComplete="new-password"
                      {...field("confirmPassword")}
                    />
                    <button
                      type="button"
                      className="show-password"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={
                        (showConfirmPassword ? "Hide" : "Show") +
                        " confirm password"
                      }
                    >
                      {showConfirmPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
              </div>
              {failure && (
                <p role="alert" className="signup-error">
                  {failure.message}{" "}
                  {failure.status === 409 && <><Link to="/login#customer">Sign in</Link> or <Link to="/forgot-password">reset password</Link></>}
                </p>
              )}
              <button
                className="btn primary form-submit" aria-busy={submitting}
                type="submit"
                disabled={submitting}
              >
                {submitting ? "Please wait…" : "Create account"}
              </button>
              <div className="auth-extras">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleRegister}
                >
                  Continue with Google
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </PublicShell>
  );
};
export default RegisterPage;
