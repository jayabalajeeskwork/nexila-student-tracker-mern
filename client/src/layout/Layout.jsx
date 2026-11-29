
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { canAccessPage } from "../config/permissions";
import "./Layout.css";

const links = [
  ["/", "Dashboard", "dashboard"],
  ["/overview", "Overview", "overview"],
  ["/students", "Students (5)", "students"],
  ["/batches", "Batches (4)", "batches"],
  ["/attendance", "Attendance (6)", "attendance"],
  ["/domains", "Domains (2)", "domains"],
  ["/programs", "Program types (1)", "programs"],
  ["/tutors", "Tutors (3)", "tutors"],
  ["/fees", "Fees (7)", "fees"],
  ["/exports", "Export data (8)", "exports"],
  ["/users", "Login accounts (9)", "users"],
  ["/account", "My profile (10)", "account"],
];

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  // Show menus according to logged-in user's role
  const allowedLinks = links.filter(([to, label, page]) =>
    canAccessPage(user?.role, page)
  );

  function handleLogout() {
    logout();
    nav("/login");
  }

  return (
    <div className="shell">

      {/* DESKTOP SIDEBAR */}
      <aside className="sidebar">

        <div className="brand">
          <b>NEXILA</b>
          <small>Student Tracker</small>
        </div>

        <nav className="sidebar-menu">
          {allowedLinks.map(([to, label]) => (
            <NavLink end={to === "/"} key={to} to={to}>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidefoot">
          <b>{user?.displayName || user?.username}</b>
          <small>{user?.role}</small>

          <button
            className="secondary full"
            onClick={handleLogout}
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
            {user?.displayName || user?.username} · {user?.role}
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
