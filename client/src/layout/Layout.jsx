import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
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
  const { user, logout } = useAuth(),
    nav = useNavigate();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <b>NEXILA</b>
          <small>Student Tracker</small>
        </div>
        <nav>
          {links
            .filter((x) => x[2].includes(user.role))
            .map(([to, l]) => (
              <NavLink end={to === "/"} key={to} to={to}>
                {l}
              </NavLink>
            ))}
        </nav>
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
      <nav className="mobile">
        {links
          .filter((x) => x[2].includes(user.role))
          .slice(0, 5)
          .map(([to, l]) => (
            <NavLink end={to === "/"} key={to} to={to}>
              {l}
            </NavLink>
          ))}
      </nav>
    </div>
  );
}
