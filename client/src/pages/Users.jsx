
import { useEffect, useState } from "react";
import api from "../api/http";
import "./Users.css";

export default function Users() {
  const [users, setUsers] = useState([]);

  const [form, setForm] = useState({
    username: "",
    password: "admin@123",
    displayName: "",
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    const { data } = await api.get("/users");
    setUsers(data);
  }

  useEffect(() => {
    load().catch((e) =>
      setError(e.response?.data?.message || "Unable to load accounts")
    );
  }, []);

  function resetForm() {
    setForm({
      username: "",
      password: "admin@123",
      displayName: "",
    });
    setEditing(null);
    setShowPassword(false);
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (editing) {
        const updateData = {
          username: form.username,
          displayName: form.displayName,
        };

        if (form.password.trim()) {
          updateData.password = form.password;
        }

        await api.put(`/users/${editing._id}`, updateData);
        setSuccess("Admin account updated successfully");
      } else {
        await api.post("/users", {
          ...form,
          role: "admin",
        });
        setSuccess("Admin account created successfully");
      }

      resetForm();
      await load();
    } catch (e) {
      setError(
        e.response?.data?.message ||
        (editing ? "Unable to update account" : "Unable to create account")
      );
    } finally {
      setLoading(false);
    }
  }

  function startEdit(user) {
    setEditing(user);

    setForm({
      username: user.username,
      displayName: user.displayName || "",
      password: "",
    });

    setShowPassword(false);
    setError("");
    setSuccess("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggle(user) {
    if (user.role === "superadmin") return;

    if (
      !window.confirm(
        `${user.isActive ? "Disable" : "Enable"} this account?`
      )
    ) return;

    try {
      setError("");

      await api.put(`/users/${user._id}`, {
        isActive: !user.isActive,
      });

      await load();
      setSuccess("Account status updated successfully");
    } catch (e) {
      setError(e.response?.data?.message || "Unable to update status");
    }
  }

  async function remove(user) {
    if (user.role === "superadmin") return;

    if (
      !window.confirm(
        `Are you sure you want to delete ${user.username}?`
      )
    ) return;

    try {
      setError("");

      await api.delete(`/users/${user._id}`);

      setSuccess("Account deleted successfully");
      await load();

      if (editing?._id === user._id) {
        resetForm();
      }
    } catch (e) {
      setError(e.response?.data?.message || "Unable to delete account");
    }
  }

  return (
    <section className="users-page">

      <h2>Login accounts</h2>

      {/* CREATE / EDIT FORM */}
      <form className="card users-form" onSubmit={save}>

        <h3>
          {editing ? "Edit admin account" : "Create admin account"}
        </h3>

        {/* TWO COLUMN FORM */}
        <div className="users-form-grid">

          {/* USERNAME */}
          <label className="field">
            Username

            <input
              type="text"
              value={form.username}
              onChange={(e) =>
                setForm((v) => ({
                  ...v,
                  username: e.target.value,
                }))
              }
              placeholder="Enter username"
              required
            />
          </label>

          {/* DISPLAY NAME */}
          <label className="field">
            Display name

            <input
              type="text"
              value={form.displayName}
              onChange={(e) =>
                setForm((v) => ({
                  ...v,
                  displayName: e.target.value,
                }))
              }
              placeholder="Enter display name"
            />
          </label>

          {/* PASSWORD */}
          <label className="field">
            Password

            <div className="users-password">
              <input
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={(e) =>
                  setForm((v) => ({
                    ...v,
                    password: e.target.value,
                  }))
                }
                placeholder={
                  editing
                    ? "Leave blank to keep existing password"
                    : "Enter password"
                }
                required={!editing}
                minLength={6}
              />

              <button
                type="button"
                className="users-eye"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                {showPassword ? "🙈" : "👁"}
              </button>
            </div>

            {!editing && (
              <small>Default password: admin@123</small>
            )}
          </label>

          {/* ROLE */}
          <label className="field">
            Role

            <input
              type="text"
              value="Admin"
              disabled
            />
          </label>

        </div>

        {/* FORM BUTTONS */}
        <div className="users-form-actions">

          <button type="submit" disabled={loading}>
            {loading
              ? "Please wait..."
              : editing
                ? "Update account"
                : "Create account"}
          </button>

          {editing && (
            <button
              type="button"
              className="secondary"
              onClick={resetForm}
            >
              Cancel
            </button>
          )}

        </div>

        {error && (
          <p className="error">{error}</p>
        )}

        {success && (
          <p className="users-success">{success}</p>
        )}

      </form>

      {/* ACCOUNT LIST */}
      <div className="card table-scroll users-table-card">

        <table>
          <thead>
            <tr>
              <th>Username</th>
              <th>Name</th>
              <th>Role</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>

            {users.map((user) => (
              <tr key={user._id}>

                <td>{user.username}</td>

                <td>{user.displayName || "-"}</td>

                <td>{user.role}</td>

                <td>
                  <span
                    className={
                      user.isActive
                        ? "users-active"
                        : "users-disabled"
                    }
                  >
                    {user.isActive ? "Active" : "Disabled"}
                  </span>
                </td>

                <td>
                  <div className="users-actions">

                    {/* EDIT */}
                    <button
                      type="button"
                      className="users-icon edit"
                      title="Edit account"
                      onClick={() => startEdit(user)}
                    >
                      ✏️
                    </button>

                    {/* SUPERADMIN: EDIT ONLY */}
                    {user.role !== "superadmin" && (
                      <>

                        {/* ENABLE / DISABLE */}
                        <button
                          type="button"
                          className="users-icon toggle"
                          title={
                            user.isActive
                              ? "Disable account"
                              : "Enable account"
                          }
                          onClick={() => toggle(user)}
                        >
                          {user.isActive ? "🚫" : "✅"}
                        </button>

                        {/* DELETE */}
                        <button
                          type="button"
                          className="users-icon delete"
                          title="Delete account"
                          onClick={() => remove(user)}
                        >
                          🗑️
                        </button>

                      </>
                    )}

                  </div>
                </td>

              </tr>
            ))}

            {users.length === 0 && (
              <tr>
                <td colSpan="5" className="users-empty">
                  No login accounts found
                </td>
              </tr>
            )}

          </tbody>
        </table>

      </div>

    </section>
  );
}
