
import { useEffect, useState } from "react";
import api from "../../api/http";
import { today } from "../../utils/helpers";
import "./StudentAttendance.css";

function formatDate(date) {
  if (!date) return "";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function StudentAttendance() {
  const [student, setStudent] = useState(null);
  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState(null);

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function loadAttendance() {
    try {
      setLoading(true);
      setMessage("");

      const res = await api.get("/student-attendance");

      setStudent(res.data.student || null);
      setBatches(res.data.batches || []);
    } catch (error) {
      console.error("Student Attendance Error:", error);
      console.error("Backend Response:", error.response?.data);

      setMessage(
        error.response?.data?.message ||
          "Unable to load your attendance"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAttendance();
  }, []);

  function openBatch(batch) {
    setSelectedBatch(batch);
  }

  function backToBatches() {
    setSelectedBatch(null);
  }

  if (loading) {
    return (
      <section className="attendance-page">
        <p>Loading your attendance...</p>
      </section>
    );
  }

  return (
    <section className="attendance-page">
      {!selectedBatch ? (
        <>
          <div className="attendance-heading">
            <div>
              <h2>My Attendance</h2>
              <p>
                {student?.name
                  ? `Welcome, ${student.name}`
                  : "View your batch attendance"}
              </p>
            </div>
          </div>

          <div className="attendance-section-title">
            <h3>My Batches</h3>
            <span>{batches.length} batches</span>
          </div>

          {batches.length ? (
            <div className="attendance-batch-list">
              {batches.map((batch) => (
                <button
                  type="button"
                  className="attendance-batch-card"
                  key={batch._id}
                  onClick={() => openBatch(batch)}
                >
                  <div className="attendance-batch-top">
                    <strong>{batch.name}</strong>
                    <span>View attendance →</span>
                  </div>

                  <div className="attendance-counts">
                    <span className="attendance-count present">
                      {batch.presentCount} Present
                    </span>

                    <span className="attendance-count absent">
                      {batch.absentCount} Absent
                    </span>
                  </div>

                  {batch.domain?.name && (
                    <p className="attendance-muted">
                      {batch.domain.name}
                    </p>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div className="attendance-empty">
              No batches are linked to your student profile.
            </div>
          )}

          {message && (
            <p className="attendance-message">{message}</p>
          )}
        </>
      ) : (
        <>
          <button
            type="button"
            className="attendance-back-btn"
            onClick={backToBatches}
          >
            ← My Batches
          </button>

          <div className="attendance-heading attendance-detail-heading">
            <div>
              <h2>{selectedBatch.name}</h2>
              <p>My Attendance</p>
            </div>
          </div>

          <div className="attendance-date-card">
            <div className="attendance-counts">
              <span className="attendance-count present">
                {selectedBatch.presentCount} Present
              </span>

              <span className="attendance-count absent">
                {selectedBatch.absentCount} Absent
              </span>
            </div>

            {student?.joinedDate && (
              <p className="attendance-muted">
                Joined: {formatDate(student.joinedDate)}
              </p>
            )}
          </div>

          <div className="attendance-section-title">
            <h3>Attendance History</h3>
            <span>
              {selectedBatch.attendance?.length || 0} days
            </span>
          </div>

          {selectedBatch.attendance?.length ? (
            <div className="attendance-student-list">
              {selectedBatch.attendance.map((record) => (
                <div
                  className="attendance-student-card"
                  key={record._id}
                >
                  <div className="attendance-student-info">
                    <div>
                      <strong>{student?.name || "My Attendance"}</strong>
                      <p>{formatDate(record.date)}</p>
                    </div>

                    <span
                      className={`attendance-status ${
                        record.present ? "present" : "absent"
                      }`}
                    >
                      {record.present ? "Present" : "Absent"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="attendance-empty">
              No attendance has been marked for this batch yet.
            </div>
          )}
        </>
      )}
    </section>
  );
}
