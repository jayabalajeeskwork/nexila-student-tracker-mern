
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Login.css"

export default function Login() {
  const [u, U] = useState("");
  const [p, P] = useState("");
  const [err, E] = useState("");
  const [busy, B] = useState(false);

  const { login } = useAuth();
  const nav = useNavigate();

  async function go(e) {
    e.preventDefault();
    B(true);
    E("");

    try {
      await login({ username: u, password: p });
      nav("/");
    } catch (x) {
      E(x.response?.data?.message || "Sign in failed");
    } finally {
      B(false);
    }
  }

  return (
    <div className="login">
      <div className="login-content">

        {/* LOGIN FORM */}
        <form className="loginbox" onSubmit={go}>
          <div className="brand">
            <b>NEXILA</b>
            <small>Student Tracker</small>
          </div>

          <h1>Welcome back</h1>
          <p className="muted">Sign in to continue</p>

          <label className="field">
            Username
            <input
              value={u}
              onChange={(e) => U(e.target.value)}
              autoComplete="username"
              required
            />
          </label>

          <label className="field">
            Password
            <input
              type="password"
              value={p}
              onChange={(e) => P(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          {err && <p className="error">{err}</p>}

          <button className="full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        {/* SEPARATE LOGIN INSTRUCTIONS DROPDOWN */}
        <div className="login-instructions">
          <details>
            <summary>How to login? – View instructions</summary>

            <div className="instruction-content">

              <details>
                <summary>Admin / Super Admin</summary>
                <p>
                  Use the username and password provided by the
                  system administrator.
                </p>
              </details>

              <details>
                <summary>Tutor Login</summary>
                <p><b>Username:</b> tutor@YourMobileNumber</p>
                <p><b>Password:</b> tutorpass@Last4Digits</p>
                <small>
                  Example:
                  <br />
                  Username: tutor@9876500201
                  <br />
                  Password: tutorpass@0201
                </small>
              </details>

              <details>
                <summary>Student Login</summary>
                <p><b>Username:</b> Your registered mobile number</p>
                <p><b>Password:</b> studentpass@Last4Digits</p>
                <small>
                  Example:
                  <br />
                  Username: 9876500001
                  <br />
                  Password: studentpass@0001
                </small>
              </details>

              <p className="login-note">
                Student and tutor accounts are automatically created
                when an admin registers their profiles.
                Change your initial password after your first login.
              </p>

            </div>
          </details>
        </div>

      </div>
    </div>
  );
}
