
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";

export default function Signup() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const navigate = useNavigate();
  const from = useLocation().state?.from || "/";
  const { signup } = useAuth();
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setMessage("");
  }

async function handleSubmit(e) {
  e.preventDefault();

  if (form.password !== form.confirmPassword) {
    setIsError(true);
    setMessage("Passwords do not match.");
    return;
  }
  if (form.password.length < 8) {
    setIsError(true);
    setMessage("Password must be at least 8 characters.");
    return;
  }

  setLoading(true);
  const result = await signup(form);

  if (!result.ok) {
    setIsError(true);
    setMessage(result.error);
    setLoading(false);
    return;
  }

  setIsError(false);
  setMessage("Account created! Welcome to Globe Roam.");
  timer.current = setTimeout(() => navigate(from), 900);
}

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <p className="auth-eyebrow">YOUR NEXT ADVENTURE STARTS HERE</p>
        <h1>Create Account</h1>
        <p className="auth-subtitle">Join Globe Roam and explore Nepal.</p>

        <label htmlFor="full-name">Full name</label>
        <input
          id="full-name"
          autoComplete="name"
          name="name"
          placeholder="Enter your name"
          value={form.name}
          onChange={handleChange}
          required
        />

        <label htmlFor="email-address">Email address</label>
        <input
          id="email-address"
          autoComplete="email"
          type="email"
          name="email"
          placeholder="Enter your email"
          value={form.email}
          onChange={handleChange}
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          autoComplete="new-password"
          type="password"
          name="password"
          placeholder="Create a password (8+ characters)"
          value={form.password}
          onChange={handleChange}
          minLength="8"
          required
        />

        <label htmlFor="confirm-password">Confirm password</label>
        <input
          id="confirm-password"
          autoComplete="new-password"
          type="password"
          name="confirmPassword"
          placeholder="Confirm your password"
          value={form.confirmPassword}
          onChange={handleChange}
          minLength="8"
          required
        />

        <button
        type="submit"
        className="auth-button"
        disabled={loading}
        >
        {loading ? "Creating Account..." : "Create Account"}
        </button>

        {message && (
          <p className={`auth-message ${isError ? "auth-error" : ""}`} role="alert">
            {message}
          </p>
        )}

        <p className="auth-switch">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </form>
    </main>
  );
}
