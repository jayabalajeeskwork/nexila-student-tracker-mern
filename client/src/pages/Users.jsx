
import { useEffect, useMemo, useState } from "react";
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

  // NEW: Search and pagination states
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const itemsPerPage = 10;

  async function load() {
    const { data } = await api.get("/users");
    setUsers(data);
  }

  useEffect(() => {
    load().catch((e) =>
      setError(e.response?.data?.message || "Unable to load accounts")
    );
  }, []);

  // NEW: Search and sort accounts
  const filteredUsers = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return [...users]
      .sort((a, b) => {
        // Oldest accounts first
        return (
          new Date(a.createdAt || 0) -
          new Date(b.createdAt || 0)
        );
      })
      .filter((user) => {
        return (
          user.username?.toLowerCase().includes(searchText) ||
          user.displayName?.toLowerCase().includes(searchText) ||
          user.phone?.toLowerCase().includes(searchText) ||
          user.phoneNumber?.toLowerCase().includes(searchText)
        );
      });
  }, [users, search]);

  // NEW: Pagination calculation
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);

  const startIndex = (currentPage - 1) * itemsPerPage;

  const paginatedUsers = filteredUsers.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  // NEW: Reset page when searching
  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  // NEW: Keep current page valid after account changes
  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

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

      {/* NEW: SEARCH SECTION */}
      <div className="users-search-section">

        <input
          type="text"
          placeholder="Search by name, username or phone number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <span>
          {filteredUsers.length} accounts found
        </span>

      </div>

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

            {paginatedUsers.map((user) => (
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
                        {/* <button
                          type="button"
                          className="users-icon delete"
                          title="Delete account"
                          onClick={() => remove(user)}
                        >
                          🗑️
                        </button> */}

                      </>
                    )}

                  </div>
                </td>

              </tr>
            ))}

            {paginatedUsers.length === 0 && (
              <tr>
                <td colSpan="5" className="users-empty">
                  {search
                    ? "No matching accounts found"
                    : "No login accounts found"}
                </td>
              </tr>
            )}

          </tbody>
        </table>

      </div>

      {/* NEW: PAGINATION */}
      {totalPages > 0 && (
        <div className="users-pagination">

          <span>
            Showing {startIndex + 1}–
            {Math.min(
              startIndex + itemsPerPage,
              filteredUsers.length
            )}
            {" "}of {filteredUsers.length}
          </span>

          <div className="users-pagination-buttons">

            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((page) => page - 1)}
            >
              Previous
            </button>

            <span>
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((page) => page + 1)}
            >
              Next
            </button>

          </div>

        </div>
      )}

    </section>
  );
}
