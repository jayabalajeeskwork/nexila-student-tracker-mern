
import { useAuth } from "../context/AuthContext.jsx";
import AdminOverview from "./admin/AdminOverview.jsx";
import TutorOverview from "./tutor/TutorOverview.jsx";
import StudentOverview from "./student/StudentOverview.jsx";

export default function Overview() {
  const { user } = useAuth();

  return (
    <div>
      {user?.role === "student" ? (
        <StudentOverview />
      ) : user?.role === "tutor" ? (
        <TutorOverview />
      ) : user?.role === "admin" ||
        user?.role === "superadmin" ? (
        <AdminOverview />
      ) : (
        <p>Access denied</p>
      )}
    </div>
  );
}
