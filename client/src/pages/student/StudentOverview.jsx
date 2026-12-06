
import { useEffect, useState } from "react";
import api from "../../api/http";
import "./StudentOverview.css";

export default function StudentOverview() {
  const [student, setStudent] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadOverview() {
      try {
        setLoading(true);
        setError("");

        const res = await api.get("/student-attendance");

        const myStudent = res.data?.student || null;
        const batches = res.data?.batches || [];

        if (!myStudent) {
          setStudent(null);
          setAttendance([]);
          return;
        }

        const batch = batches[0] || null;

        setStudent({
          ...myStudent,
          batch,
        });

        const myAttendance = batches.flatMap((batchItem) =>
          (batchItem.attendance || []).map((record) => ({
            ...record,
            batchName: batchItem.name,
          }))
        );

        setAttendance(myAttendance);
      } catch (err) {
        console.error("Student Overview Error:", err);

        setError(
          err.response?.data?.message ||
            "Unable to load your overview"
        );
      } finally {
        setLoading(false);
      }
    }

    loadOverview();
  }, []);

  if (loading) {
    return (
      <section className="student-overview">
        <h2>Overview</h2>
        <p className="student-overview-muted">
          Loading your overview...
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="student-overview">
        <h2>Overview</h2>
        <p className="student-overview-error">{error}</p>
      </section>
    );
  }

  if (!student) {
    return (
      <section className="student-overview">
        <h2>Overview</h2>
        <p className="student-overview-muted">
          Student profile not found.
        </p>
      </section>
    );
  }

  const batch = student.batch || {};
  const domain = batch.domain || {};

  const totalClasses = Number(batch.totalSyllabusClasses || 0);

  const attendedClasses = attendance.filter(
    (record) => record.present === true
  ).length;

  const pendingClasses = Math.max(
    0,
    totalClasses - attendedClasses
  );

  const progress =
    totalClasses > 0
      ? Math.min(
          100,
          Math.round((attendedClasses / totalClasses) * 100)
        )
      : 0;

  const programType =
    batch.program === "INT" || student.program === "INT"
      ? "Internship"
      : "Course";

  return (
    <section className="student-overview">
      <h2>Overview</h2>

      <article className="card student-overview-profile">
        <div className="student-overview-name">
          <strong>{student.name}</strong>

          <span className="student-overview-status">
            {student.isCompleted ? "Completed" : "Active"}
          </span>
        </div>

        <p className="student-overview-course">
          {domain.name || "—"} · {batch.name || "—"}
        </p>

        <div className="student-overview-details">
          <div>
            <small>Program type</small>
            <strong>{programType}</strong>
          </div>

          <div>
            <small>Number of classes</small>
            <strong>{totalClasses}</strong>
          </div>

          <div>
            <small>Classes attended</small>
            <strong className="student-overview-green">
              {attendedClasses}
            </strong>
          </div>

          <div>
            <small>Pending classes</small>
            <strong className="student-overview-orange">
              {pendingClasses}
            </strong>
          </div>
        </div>
      </article>

      <article className="card student-overview-progress">
        <div className="student-overview-progress-heading">
          <strong>Course progress</strong>
          <strong>{progress}%</strong>
        </div>

        <div className="student-overview-progress-track">
          <div
            className="student-overview-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="student-overview-muted">
          {attendedClasses} out of {totalClasses} classes attended
        </p>
      </article>
    </section>
  );
}
