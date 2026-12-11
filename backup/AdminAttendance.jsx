import { useEffect, useMemo, useState } from "react";
import api from "../../api/http";
import { today } from "../../utils/helpers";
import "./AdminAttendance.css";

function yesterday() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return date.toISOString().slice(0, 10);
}

function formatDate(date) {
  if (!date) return "";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
}

function getBatchId(value) {
  return String(value?._id || value || "");
}

export default function AdminAttendance() {
  const [batches, setBatches] = useState([]);
  const [students, setStudents] = useState([]);
  const [history, setHistory] = useState([]);

  const [date, setDate] = useState(today());
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [marks, setMarks] = useState({});

  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [message, setMessage] = useState("");
  const [batchFilter, setBatchFilter] = useState("active");

  async function loadData() {
    try {
      const [batchRes, studentRes, attendanceRes] = await Promise.all([
        api.get("/batches"),
        api.get("/students"),
        api.get("/attendance"),
      ]);

      setBatches(batchRes.data);
      setStudents(studentRes.data);
      setHistory(attendanceRes.data);
    } catch (error) {
      setMessage(error.response?.data?.message || "Unable to load attendance");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function getRecord(batchId, selectedDate) {
    return history.find(
      (item) =>
        getBatchId(item.batch) === String(batchId) &&
        item.date === selectedDate,
    );
  }

  function getMarks(batchId, selectedDate) {
    const record = getRecord(batchId, selectedDate);
    const result = {};

    record?.records?.forEach((item) => {
      const studentId = getBatchId(item.student);

      result[studentId] = item.present ? "present" : "absent";
    });

    return result;
  }

  const batchStudents = useMemo(() => {
    if (!selectedBatch) return [];

    return students.filter(
      (student) => getBatchId(student.batch) === String(selectedBatch._id),
    );
  }, [students, selectedBatch]);

  function changeDate(newDate) {
    setDate(newDate);
    setMessage("");

    if (selectedBatch) {
      setMarks(getMarks(selectedBatch._id, newDate));
    }
  }

  function openBatch(batch) {
    setSelectedBatch(batch);
    setMarks(getMarks(batch._id, date));
    setMessage("");
  }

  function backToBatches() {
    setSelectedBatch(null);
    setMarks({});
    setMessage("");
  }

  async function markAttendance(studentId, value) {
    if (!selectedBatch || savingId) return;

    const previousMarks = { ...marks };

    const updatedMarks = {
      ...marks,
      [studentId]: value,
    };

    setMarks(updatedMarks);
    setSavingId(studentId);
    setMessage("");

    try {
      await api.post("/attendance", {
        date,
        batch: selectedBatch._id,
        student: studentId,
        present: value === "present",
      });

      await loadData();
      setMessage("Attendance updated successfully");
    } catch (error) {
      console.error("Attendance Error:", error);
      console.error("Backend Response:", error.response?.data);

      setMarks(previousMarks);

      setMessage(
        error.response?.data?.message ||
          error.message ||
          "Unable to update attendance",
      );
    } finally {
      setSavingId("");
    }
  }

  const batchSummary = useMemo(() => {
    return batches.map((batch) => {
      const record = getRecord(batch._id, date);
      const records = record?.records || [];

      const present = records.filter((item) => item.present === true).length;

      const absent = records.filter((item) => item.present === false).length;

      const total = students.filter(
        (student) => getBatchId(student.batch) === String(batch._id),
      ).length;

      return {
        ...batch,
        present,
        absent,
        notMarked: Math.max(0, total - present - absent),
        total,
      };
    });
  }, [batches, students, history, date]);

  const visibleBatchSummary = useMemo(() => {
    if (batchFilter === "active") {
      return batchSummary.filter((batch) => batch.status === "active");
    }

    if (batchFilter === "completed") {
      return batchSummary.filter((batch) => batch.status === "completed");
    }

    return batchSummary;
  }, [batchSummary, batchFilter]);

  const historyDates = [...new Set(history.map((item) => item.date))].sort(
    (a, b) => b.localeCompare(a),
  );

  if (loading) {
    return (
      <section className="attendance-page">
        <p>Loading attendance...</p>
      </section>
    );
  }

  return (
    <section className="attendance-page">
      {!selectedBatch ? (
        <>
          <div className="attendance-heading">
            <div>
              <h2>Attendance</h2>
              <p>Manage daily student attendance</p>
            </div>

            <button
              className="attendance-history-btn"
              onClick={() =>
                document
                  .getElementById("attendance-history")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              History
            </button>
          </div>

          <div className="attendance-date-card">
            <div className="attendance-date-options">
              <button
                className={date === today() ? "selected" : ""}
                onClick={() => changeDate(today())}
              >
                Today · {formatDate(today())}
              </button>

              <button
                className={date === yesterday() ? "selected" : ""}
                onClick={() => changeDate(yesterday())}
              >
                Yesterday · {formatDate(yesterday())}
              </button>
            </div>

            <label>
              Choose another date
              <input
                type="date"
                value={date}
                max={today()}
                onChange={(e) => changeDate(e.target.value)}
              />
            </label>
          </div>

          <div className="attendance-section-title">
            <h3>Batches</h3>
            <span>{visibleBatchSummary.length} batches</span>
          </div>

          {/* BATCH FILTER TABS */}
          <div className="attendance-batch-tabs">
            <button
              type="button"
              className={batchFilter === "active" ? "selected" : ""}
              onClick={() => setBatchFilter("active")}
            >
              Active
              <span>
                {
                  batchSummary.filter((batch) => batch.status === "active")
                    .length
                }
              </span>
            </button>

            <button
              type="button"
              className={batchFilter === "completed" ? "selected" : ""}
              onClick={() => setBatchFilter("completed")}
            >
              Completed
              <span>
                {
                  batchSummary.filter((batch) => batch.status === "completed")
                    .length
                }
              </span>
            </button>

            <button
              type="button"
              className={batchFilter === "all" ? "selected" : ""}
              onClick={() => setBatchFilter("all")}
            >
              All
              <span>{batchSummary.length}</span>
            </button>
          </div>

          {visibleBatchSummary.length ? (
            <div className="attendance-batch-list">
              {visibleBatchSummary.map((batch) => (
                <button
                  type="button"
                  className="attendance-batch-card"
                  key={batch._id}
                  onClick={() => openBatch(batch)}
                >
                  <div className="attendance-batch-top">
                    <strong>{batch.name}</strong>
                    <span>{batch.total} students →</span>
                  </div>

                  <div className="attendance-counts">
                    <span className="attendance-count present">
                      {batch.present} Present
                    </span>

                    <span className="attendance-count absent">
                      {batch.absent} Absent
                    </span>

                    <span className="attendance-count unmarked">
                      {batch.notMarked} Not marked
                    </span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="attendance-empty">
              No {batchFilter === "all" ? "" : batchFilter + " "}batches
              available.
            </div>
          )}

          <div className="attendance-history-card" id="attendance-history">
            <h3>Attendance History</h3>

            {historyDates.length ? (
              historyDates.map((historyDate) => {
                const dayRecords = history.filter(
                  (item) => item.date === historyDate,
                );

                return (
                  <div className="attendance-history-day" key={historyDate}>
                    <strong>{historyDate}</strong>

                    {dayRecords.map((item) => (
                      <div className="attendance-history-row" key={item._id}>
                        <span>{item.batch?.name || "Batch"}</span>
                        <span>
                          {item.records.filter((r) => r.present).length}
                          {" present · "}
                          {item.records.filter((r) => !r.present).length}
                          {" absent"}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })
            ) : (
              <p className="attendance-muted">No attendance history yet.</p>
            )}
          </div>
        </>
      ) : (
        <>
          <button className="attendance-back-btn" onClick={backToBatches}>
            ← All batches
          </button>

          <div className="attendance-heading attendance-detail-heading">
            <div>
              <h2>{selectedBatch.name}</h2>
              <p>{batchStudents.length} students</p>
            </div>
          </div>

          <div className="attendance-date-card">
            <div className="attendance-date-options">
              <button
                className={date === today() ? "selected" : ""}
                onClick={() => changeDate(today())}
              >
                Today · {formatDate(today())}
              </button>

              <button
                className={date === yesterday() ? "selected" : ""}
                onClick={() => changeDate(yesterday())}
              >
                Yesterday · {formatDate(yesterday())}
              </button>
            </div>

            <label>
              Attendance date
              <input
                type="date"
                value={date}
                max={today()}
                onChange={(e) => changeDate(e.target.value)}
              />
            </label>
          </div>

          <div className="attendance-section-title">
            <h3>Students</h3>
            <span>{formatDate(date)}</span>
          </div>

          {batchStudents.length ? (
            <div className="attendance-student-list">
              {batchStudents.map((student) => {
                const value = marks[student._id] || "";
                const isSaving = savingId === student._id;

                return (
                  <div className="attendance-student-card" key={student._id}>
                    <div className="attendance-student-info">
                      <div>
                        <strong>{student.name}</strong>
                        <p>{student.phone}</p>
                      </div>

                      <span
                        className={`attendance-status ${value || "unmarked"}`}
                      >
                        {isSaving
                          ? "Saving..."
                          : value === "present"
                            ? "Present"
                            : value === "absent"
                              ? "Absent"
                              : "Not marked"}
                      </span>
                    </div>

                    <div className="attendance-mark-buttons">
                      <button
                        type="button"
                        className={`mark-present ${
                          value === "present" ? "active" : ""
                        }`}
                        disabled={!!savingId}
                        onClick={() => markAttendance(student._id, "present")}
                      >
                        ✓ Present
                      </button>

                      <button
                        type="button"
                        className={`mark-absent ${
                          value === "absent" ? "active" : ""
                        }`}
                        disabled={!!savingId}
                        onClick={() => markAttendance(student._id, "absent")}
                      >
                        ✕ Absent
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="attendance-empty">No students in this batch.</div>
          )}

          {message && <p className="attendance-message">{message}</p>}
        </>
      )}
    </section>
  );
}
