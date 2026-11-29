
import { useAuth } from "../context/AuthContext.jsx";
import AdminStudents from "./admin/AdminStudents.jsx";
import TutorStudents from "./tutor/TutorStudents.jsx";
// import StudentStudents from "./StudentStudents";

export default function Students() {
  const { user } = useAuth();

  switch (user?.role) {
    case "superadmin":
    case "admin":
      return <AdminStudents />;

    case "tutor":
      return <TutorStudents />;

    // case "student":
    //   return <StudentStudents />;

    default:
      return <p>Access denied</p>;
  }
}
