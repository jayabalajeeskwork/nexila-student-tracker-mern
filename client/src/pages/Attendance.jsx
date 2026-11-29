
import { useAuth } from "../context/AuthContext.jsx";
import AdminAttendance from "./admin/AdminAttendance.jsx";
import TutorAttendance from "./tutor/TutorAttendance.jsx";
import StudentAttendance from "./student/StudentAttendance";

export default function Attendance() {
  const { user } = useAuth();

  switch (user?.role) {
    case "superadmin":
    case "admin":
      return <AdminAttendance />;

    case "tutor":
      return <TutorAttendance />;

    case "student":
      return <StudentAttendance />;

    default:
      return <p>Access denied</p>;
  }
}
