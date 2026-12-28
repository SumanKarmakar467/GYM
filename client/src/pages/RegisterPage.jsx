import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AuthShell, { Field } from "../components/AuthShell";
import useAuth from "../hooks/useAuth";
import { getPostAuthRoute } from "../utils/authRoute";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getPasswordStrength = (password) => {
  if (!password) {
    return { label: "", width: "0%", barClass: "bg-steel" };
  }

  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const hasMixed = /(?=.*[a-z])(?=.*[A-Z])|(?=.*[A-Za-z])(?=.*\d)/.test(password);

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
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    dietPreference: "veg",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);

  const finishWelcome = (route) => navigate(route, { replace: true });

  if (user && !submitting) {
    return <Navigate to={getPostAuthRoute(user)} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();

    const name = form.name.trim();
    const email = form.email.trim();
    const password = form.password;
    const confirmPassword = form.confirmPassword;

    if (!name) {
      toast.error("Full name is required.");
      return;
    }

    if (!emailRegex.test(email)) {
      toast.error("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register({ name, email, password, dietPreference: form.dietPreference });
      toast.success("Account created. Let's forge your plan.");
      finishWelcome("/onboarding");
    } catch (error) {
      const status = error.response?.status;
      const serverMessage = error.response?.data?.message;
      let message;
      if (status === 503) {
        message = "Server is waking up — please try again in a few seconds.";
      } else if (status === 429) {
        message = "Too many attempts. Please wait a minute and try again.";
      } else {
        message = serverMessage || "Registration failed. Please try again.";
      }
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleRegister = async () => {
    setSubmitting(true);
    try {
      const nextUser = await loginWithGoogle();
      toast.success("Welcome back.");
      finishWelcome(getPostAuthRoute(nextUser));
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
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
  });
  return (
    <AuthShell
      busy={submitting}
      title="Create account"
      google={handleGoogleRegister}
      footer={
        <>
          Already registered? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit}>
        <Field label="Full name" autoComplete="name" {...field("name")} />
        <Field label="Email address" type="email" autoComplete="email" {...field("email")} />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          {...field("password")}
          reveal={showPassword}
          toggle={setShowPassword}
        />
        <small>
          {strength.label ? "Password strength · " + strength.label : "Use at least 8 characters"}
        </small>
        <Field
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          {...field("confirmPassword")}
          reveal={showConfirmPassword}
          toggle={setShowConfirmPassword}
        />
        <label>
          Diet preference
          <select {...field("dietPreference")}>
            <option value="veg">Vegetarian</option>
            <option value="non-veg">Non-vegetarian</option>
          </select>
        </label>
        <button className="copper-btn" type="submit" disabled={submitting}>
          {submitting ? "Please wait…" : "Create account"}
        </button>
      </form>
    </AuthShell>
  );
};
export default RegisterPage;
