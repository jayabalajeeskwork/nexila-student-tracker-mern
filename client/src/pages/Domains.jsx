
import { useAuth } from "../context/AuthContext.jsx";
import AdminDomains from "./admin/AdminDomains.jsx";
import TutorDomains from "./tutor/TutorDomains.jsx";
import StudentDomains from "./student/StudentDomains.jsx";

export default function Batches() {
  const { user } = useAuth();

  switch (user?.role) {
    case "superadmin":
    case "admin":
      return <AdminDomains />;

    case "tutor":
      return <TutorDomains />;

    case "student":
      return <StudentDomains />;

    default:
      return <p>Access denied</p>;
  }
}
