import { useAuth } from "../context/AuthContext.jsx";

import AdminFees from "./admin/AdminFees.jsx";
import StudentFees from "./student/StudentFees.jsx";

export default function Fees() {
  const { user } = useAuth();

  switch (user?.role) {
    case "superadmin":
    case "admin":
      return <AdminFees />;

    case "student":
      return <StudentFees />;

    default:
      return <p>Access denied</p>;
  }
}