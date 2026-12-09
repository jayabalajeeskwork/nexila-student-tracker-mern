import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Protected from "./components/Protected";
import Layout from "./layout/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Overview from "./pages/Overview";
import Students from "./pages/Students";
import Batches from "./pages/Batches";
import Attendance from "./pages/Attendance";
import Domains from "./pages/Domains";
import Tutors from "./pages/Tutors";
import Fees from "./pages/Fees";
import Programs from "./pages/Programs";
import Users from "./pages/Users";
import Account from "./pages/Account";
import Exports from "./pages/Exports";
const admin = ["superadmin", "admin"],
  tutors = ["superadmin", "admin", "tutor"];
export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        {/* <Route index element={<Dashboard />} /> */}
        <Route index element={<Overview />} />
        <Route
          path="nexiladashboard"
          element={
            <Protected roles={["superadmin", "admin", "tutor", "student"]}>
              <Dashboard />
            </Protected>
          }
        />

        <Route
          path="overview"
          element={
            <Protected roles={["superadmin", "admin", "tutor", "student"]}>
              <Overview />
            </Protected>
          }
        />
        <Route
          path="students"
          element={
            <Protected roles={tutors}>
              <Students />
            </Protected>
          }
        />
        <Route
          path="batches"
          element={
            <Protected roles={tutors}>
              <Batches />
            </Protected>
          }
        />
        <Route path="attendance" element={<Attendance />} />
        <Route path="domains" element={<Domains />} />
        <Route
          path="tutors"
          element={
            <Protected roles={admin}>
              <Tutors />
            </Protected>
          }
        />
        <Route
          path="fees"
          element={
            <Protected roles={["superadmin", "admin", "student"]}>
              <Fees />
            </Protected>
          }
        />
        <Route
          path="programs"
          element={
            <Protected roles={admin}>
              <Programs />
            </Protected>
          }
        />
        <Route
          path="users"
          element={
            <Protected roles={["superadmin"]}>
              <Users />
            </Protected>
          }
        />
        <Route
          path="exports"
          element={
            <Protected roles={admin}>
              <Exports />
            </Protected>
          }
        />
        <Route path="account" element={<Account />} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
