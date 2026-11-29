
import { useAuth } from "../context/AuthContext.jsx";
import AdminBatches from "./admin/AdminBatches.jsx";
import TutorBatches from "./tutor/TutorBatches.jsx";
// import StudentStudents from "./StudentStudents";

export default function Batches() {
  const { user } = useAuth();

  switch (user?.role) {
    case "superadmin":
    case "admin":
      return <AdminBatches />;

    case "tutor":
      return <TutorBatches />;

    // case "student":
    //   return <StudentStudents />;

    default:
      return <p>Access denied</p>;
  }
}
