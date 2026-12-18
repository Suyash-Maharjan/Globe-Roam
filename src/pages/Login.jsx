
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";

const LOGIN_REASONS = {
  story: "Please log in to share your travel story.",
  profile: "Please log in to view your profile.",
  save: "Please log in to save places.",
  review: "Please log in to write a review.",
  report: "Please log in to report content.",
};

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || "/";
  const { login } = useAuth();
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

async function handleSubmit(e) {
  e.preventDefault();
  setLoading(true);
  setMessage("");

  const result = await login({ email, password });

  if (!result.ok) {
    setIsError(true);
    setMessage(result.error);
    setLoading(false);
    return;
  }

  setIsError(false);
  setMessage("Welcome back! Redirecting...");
  timer.current = setTimeout(() => navigate(from), 800);
}

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <p className="auth-eyebrow">WELCOME BACK</p>
        <h1>Login</h1>
        <p className="auth-subtitle">
          {LOGIN_REASONS[location.state?.reason] || "Continue your journey with Globe Roam."}
        </p>

        <label htmlFor="email-address">Email address</label>
        <input
          id="email-address"
          autoComplete="email"
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          autoComplete="current-password"
          type="password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button
            type="submit"
            className="auth-button"
            disabled={loading}
            >
            {loading ? "Logging in..." : "Login"}
        </button>

        {message && (
          <p className={`auth-message ${isError ? "auth-error" : ""}`} role="alert">
            {message}
          </p>
        )}

        <p className="auth-switch">
          Don't have an account? <Link to="/signup">Sign up</Link>
        </p>
      </form>
    </main>
  );
}
