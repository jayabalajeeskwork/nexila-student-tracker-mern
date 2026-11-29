
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Layout.css"
const links = [
  ["/", "Dashboard", ["superadmin", "admin", "tutor", "student"]],
  ["/overview", "Overview", ["superadmin", "admin", "tutor"]],
  ["/students", "Students (5)", ["superadmin", "admin", "tutor"]],
  ["/batches", "Batches (4)", ["superadmin", "admin", "tutor"]],
  ["/attendance", "Attendance (6)", ["superadmin", "admin", "tutor", "student"]],
  ["/domains", "Domains (2)", ["superadmin", "admin", "tutor", "student"]],
  ["/tutors", "Tutors (3)", ["superadmin", "admin"]],
  ["/fees", "Fees (7)", ["superadmin", "admin", "student"]],
  ["/programs", "Program types (1)", ["superadmin", "admin"]],
  ["/exports", "Export data (8)", ["superadmin", "admin"]],
  ["/users", "Login accounts (9)", ["superadmin"]],
  ["/account", "My profile (10)", ["superadmin", "admin", "tutor", "student"]],
];

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  const allowedLinks = links.filter(x => x[2].includes(user.role));

  return (
    <div className="shell">

      {/* DESKTOP SIDEBAR */}
      <aside className="sidebar">

        <div className="brand">
          <b>NEXILA</b>
          <small>Student Tracker</small>
        </div>

        {/* Only this menu section scrolls */}
        <nav className="sidebar-menu">
          {allowedLinks.map(([to, label]) => (
            <NavLink end={to === "/"} key={to} to={to}>
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Fixed user information and logout */}
        <div className="sidefoot">
          <b>{user.displayName || user.username}</b>
          <small>{user.role}</small>

          <button
            className="secondary full"
            onClick={() => {
              logout();
              nav("/login");
            }}
          >
            Log out
          </button>
        </div>

      </aside>

      {/* MAIN CONTENT */}
      <main className="main">

        <header className="top">
          <div>
            <small>Nexila Technologies</small>
            <h1>Student Tracker</h1>
          </div>

          <span>
            {user.displayName || user.username} · {user.role}
          </span>
        </header>

        <Outlet />

      </main>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="mobile">
        {allowedLinks.map(([to, label]) => (
          <NavLink end={to === "/"} key={to} to={to}>
            {label}
          </NavLink>
        ))}
      </nav>

    </div>
  );
}
