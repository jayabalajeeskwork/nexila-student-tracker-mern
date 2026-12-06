
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/http';
import { useAuth } from '../context/AuthContext';
import './Account.css';

export default function Account() {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [msg, setMsg] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function save(e) {
    e.preventDefault();
    setMsg('');
    setSuccess(false);
    setLoading(true);

    try {
      const { data } = await api.put('/auth/change-password', {
        newPassword: password
      });

      setMsg(data.message || 'Password updated successfully');
      setSuccess(true);
      setPassword('');
      setShowPassword(false);

    } catch (x) {
      setMsg(
        x.response?.data?.message || 'Could not update password'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    logout();
    nav('/login');
  }

  return (
    <section className="account-page">

      <h2>My profile</h2>

      {/* Profile details */}
      <article className="card account-profile">
        <h3>{user.displayName || user.username}</h3>
        <p>{user.username} · {user.role}</p>
      </article>

      {/* Change password */}
      <form
        className="card account-password-form"
        onSubmit={save}
      >
        <h3>Change password</h3>

        <label className="field">
          New password

          <div className="password-input">
            <input
              type={showPassword ? 'text' : 'password'}
              minLength={6}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter new password"
              required
            />

            <button
              type="button"
              className="password-eye"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={
                showPassword ? 'Hide password' : 'Show password'
              }
            >
              {showPassword ? '🙈' : '👁'}
            </button>
          </div>
        </label>

        <button type="submit" disabled={loading}>
          {loading ? 'Updating...' : 'Update password'}
        </button>

        {msg && (
          <p className={success ? 'account-success' : 'account-error'}>
            {msg}
          </p>
        )}
      </form>

      {/* Logout */}
      <div className="card account-logout">
        <button type="button" onClick={handleLogout}>
          Log out
        </button>
      </div>

    </section>
  );
}
