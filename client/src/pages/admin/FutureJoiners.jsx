export default function FutureJoiners({ students = [], onSelectStudent }) {
  if (students.length === 0) {
    return <div className="card empty">No future joiners found.</div>;
  }

  return (
    <div className="student-list">
      {students.map((student) => (
        <button
          type="button"
          className="card student-row"
          key={student._id}
          onClick={() => onSelectStudent(student)}
        >
          <div className="student-row-info">
            <h3>{student.name}</h3>

            <p>Program: Not assigned · Batch: Not assigned</p>

            <p>
              <strong>Phone:</strong> {student.phone || "Not provided"}
            </p>

            <p>
              <strong>Parent:</strong> {student.parentPhone || "Not provided"}
            </p>

            <span className="not-completed">Future Joiner</span>
          </div>

          <span className="student-arrow">›</span>
        </button>
      ))}
    </div>
  );
}
