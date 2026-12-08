
import { useEffect, useMemo, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../context/AuthContext";
import "./TutorOverview.css";

const today = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

function formatDate(date) {
  const d = new Date(date);
  return `${String(d.getDate()).padStart(2, "0")}/${String(
    d.getMonth() + 1
  ).padStart(2, "0")}/${d.getFullYear()}`;
}

function getDateRange(type, customFrom, customTo) {
  const now = new Date();

  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDay();

  const dateString = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  let start;
  let end;

  switch (type) {
    case "today":
      return { from: today(), to: today() };

    case "yesterday": {
      const yesterday = new Date(year, month, now.getDate() - 1);
      return {
        from: dateString(yesterday),
        to: dateString(yesterday),
      };
    }

    case "thisWeek":
      start = new Date(year, month, now.getDate() - ((day + 6) % 7));
      end = new Date(year, month, now.getDate());
      break;

    case "lastWeek":
      start = new Date(year, month, now.getDate() - ((day + 6) % 7) - 7);
      end = new Date(year, month, now.getDate() - ((day + 6) % 7) - 1);
      break;

    case "thisMonth":
      start = new Date(year, month, 1);
      end = now;
      break;

    case "lastMonth":
      start = new Date(year, month - 1, 1);
      end = new Date(year, month, 0);
      break;

    case "thisYear":
      start = new Date(year, 0, 1);
      end = now;
      break;

    case "lastYear":
      start = new Date(year - 1, 0, 1);
      end = new Date(year - 1, 11, 31);
      break;

    case "custom":
      return {
        from: customFrom,
        to: customTo,
      };

    default:
      return { from: "", to: "" };
  }

  return {
    from: dateString(start),
    to: dateString(end),
  };
}

function getId(value) {
  return String(value?._id || value || "");
}

function getLongAbsentees(students, attendance) {
  const result = [];

  students.forEach((student) => {
    const studentBatchId = getId(student.batch);

    if (!studentBatchId) return;

    const sessions = attendance
      .filter((item) => getId(item.batch) === studentBatchId)
      .sort((a, b) => b.date.localeCompare(a.date));

    let consecutiveAbsences = 0;

    for (const session of sessions) {
      const record = (session.records || []).find(
        (item) => getId(item.student) === String(student._id)
      );

      // A missing record breaks the consecutive streak.
      if (!record) break;

      if (record.present === false) {
        consecutiveAbsences++;
      } else {
        break;
      }
    }

    if (consecutiveAbsences >= 3) {
      result.push({
        ...student,
        consecutiveAbsences,
      });
    }
  });

  return result;
}

export default function TutorOverview() {
  const { user } = useAuth();

  const [rangeType, setRangeType] = useState("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [attendance, setAttendance] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showAbsentees, setShowAbsentees] = useState(false);

  useEffect(() => {
    async function loadOverview() {
      try {
        setLoading(true);
        setError("");

        const [studentRes, batchRes, attendanceRes] =
          await Promise.all([
            api.get("/students"),
            api.get("/batches"),
            api.get("/attendance"),
          ]);

        setStudents(
          Array.isArray(studentRes.data)
            ? studentRes.data
            : studentRes.data?.students || []
        );

        setBatches(
          Array.isArray(batchRes.data)
            ? batchRes.data
            : batchRes.data?.batches || []
        );

        setAttendance(
          Array.isArray(attendanceRes.data)
            ? attendanceRes.data
            : attendanceRes.data?.attendance || []
        );
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Unable to load tutor overview"
        );
      } finally {
        setLoading(false);
      }
    }

    loadOverview();
  }, []);

  // Logged-in tutor ID
  const tutorId = getId(user?.refId);

  // Only batches assigned to this tutor
  const myBatches = useMemo(() => {
    if (!tutorId) return [];

    return batches.filter(
      (batch) => getId(batch.tutor) === tutorId
    );
  }, [batches, tutorId]);

  // IDs of this tutor's batches
  const myBatchIds = useMemo(() => {
    return new Set(myBatches.map((batch) => getId(batch._id)));
  }, [myBatches]);

  // Only students belonging to this tutor's batches
  const myStudents = useMemo(() => {
    return students.filter((student) =>
      myBatchIds.has(getId(student.batch))
    );
  }, [students, myBatchIds]);

  const range = getDateRange(
    rangeType,
    customFrom,
    customTo
  );

  const dateIsValid =
    rangeType !== "custom" ||
    (!customFrom || !customTo || customFrom <= customTo);

  // Date-filtered students belonging to this tutor
  const filteredStudents = useMemo(() => {
    return myStudents.filter((student) => {
      if (!range.from && !range.to) return true;

      const joinedDate = student.joinedDate;

      if (!joinedDate) return false;

      if (range.from && joinedDate < range.from) return false;
      if (range.to && joinedDate > range.to) return false;

      return true;
    });
  }, [myStudents, range.from, range.to]);

  // Date-filtered active batches belonging to this tutor
  const filteredBatches = useMemo(() => {
    return myBatches.filter((batch) => {
      if (!range.from && !range.to) {
        return batch.status === "active";
      }

      const startDate = batch.startDate;

      if (!startDate) return false;

      if (range.from && startDate < range.from) return false;
      if (range.to && startDate > range.to) return false;

      return batch.status === "active";
    });
  }, [myBatches, range.from, range.to]);

  // Attendance belonging only to this tutor's batches
  const filteredAttendance = useMemo(() => {
    return attendance.filter((item) => {
      if (!myBatchIds.has(getId(item.batch))) return false;

      if (range.from && item.date < range.from) return false;
      if (range.to && item.date > range.to) return false;

      return true;
    });
  }, [attendance, myBatchIds, range.from, range.to]);

  const present = filteredAttendance.reduce(
    (total, session) =>
      total +
      (session.records || []).filter(
        (record) => record.present === true
      ).length,
    0
  );

  const absent = filteredAttendance.reduce(
    (total, session) =>
      total +
      (session.records || []).filter(
        (record) => record.present === false
      ).length,
    0
  );

  // NOT MARKED: Count active students without a valid
  // attendance record in each tutor's session.
  const notMarked = filteredAttendance.reduce((total, session) => {
    const sessionBatchId = getId(session.batch);

    const sessionStudents = myStudents.filter(
      (student) =>
        !student.isCompleted &&
        getId(student.batch) === sessionBatchId &&
        (!student.joinedDate || student.joinedDate <= session.date)
    );

    const records = session.records || [];

    const sessionNotMarked = sessionStudents.filter((student) => {
      const record = records.find(
        (item) => getId(item.student) === String(student._id)
      );

      return (
        !record ||
        (record.present !== true && record.present !== false)
      );
    }).length;

    return total + sessionNotMarked;
  }, 0);

  const internshipBatches = filteredBatches.filter(
    (batch) => batch.program === "INT"
  );

  const domainIds = new Set(
    filteredBatches
      .map((batch) => getId(batch.domain))
      .filter(Boolean)
  );

  // Check all attendance history for this tutor's students,
  // not only the selected date range.
  const longAbsentees = useMemo(
    () =>
      getLongAbsentees(
        myStudents,
        attendance.filter((item) =>
          myBatchIds.has(getId(item.batch))
        )
      ),
    [myStudents, attendance, myBatchIds]
  );

  if (loading) {
    return (
      <section className="tutor-overview">
        <h2>Overview</h2>
        <p>Loading your overview...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="tutor-overview">
        <h2>Overview</h2>
        <p className="tutor-overview-error">{error}</p>
      </section>
    );
  }

  const stats = [
    { label: "Present", value: present, color: "green" },
    { label: "Absent", value: absent, color: "orange" },

    // Show Not Marked only for Today and Yesterday.
    ...(rangeType === "today" || rangeType === "yesterday"
      ? [{ label: "Not Marked", value: notMarked }]
      : []),
    { label: "Students", value: filteredStudents.length },
    { label: "Active batches", value: filteredBatches.length },
    {
      label: "Active internship batches",
      value: internshipBatches.length,
    },
    { label: "Domains", value: domainIds.size },
    
  ];

  return (
    <section className="tutor-overview">
      <h2>Overview</h2>

      {/* TUTOR OVERALL STUDENT COUNTS */}
      <div className="tutor-overview-grid">

        <article className="card tutor-overview-stat student-count-card">
          <small>
            Total Students of{" "}
            {user?.displayName || user?.username || "Tutor"}
          </small>

          <strong>{myStudents.length}</strong>

          <small className="overall-label">
            Overall Students
          </small>
        </article>

        <article className="card tutor-overview-stat student-count-card">
          <small>Current Active Students</small>

          <strong>
            {
              myStudents.filter(
                (student) => !student.isCompleted
              ).length
            }
          </strong>

          <small className="overall-label">
            Overall Students
          </small>
        </article>

      </div>

      {/* DATE FILTER */}
      <div className="tutor-overview-filter">
        <select
          value={rangeType}
          onChange={(e) => setRangeType(e.target.value)}
        >
          
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="thisWeek">This week</option>
          <option value="lastWeek">Last week</option>
          <option value="thisMonth">This month</option>
          <option value="lastMonth">Last month</option>
          <option value="thisYear">This year</option>
          <option value="lastYear">Last year</option>
          <option value="all">All dates</option>
          <option value="custom">Custom range</option>
        </select>

        {rangeType === "custom" && (
          <>
            <input
              type="date"
              value={customFrom}
              max={customTo || today()}
              onChange={(e) => setCustomFrom(e.target.value)}
            />

            <input
              type="date"
              value={customTo}
              min={customFrom || undefined}
              max={today()}
              onChange={(e) => setCustomTo(e.target.value)}
            />
          </>
        )}
      </div>

      {!dateIsValid && (
        <p className="tutor-overview-error">
          End date must be after start date.
        </p>
      )}

      {/* DATE-BASED STATISTICS */}
      <div className="tutor-overview-grid">
        {stats.map((item) => (
          <article
            className="card tutor-overview-stat"
            key={item.label}
          >
            <small>{item.label}</small>
            <strong className={item.color || ""}>
              {item.value}
            </strong>
          </article>
        ))}
      </div>

      {/* LONG ABSENTEES */}
      <article className="card tutor-overview-absentees">
        <div className="tutor-overview-absentee-heading">
          <div>
            <strong>Long absentees</strong>
            <p>Students who missed 3 classes in a row</p>
          </div>

          <span>{longAbsentees.length}</span>
        </div>

        {longAbsentees.length === 0 ? (
          <p className="tutor-overview-muted">
            No student has missed 3 classes in a row.
          </p>
        ) : (
          <>
            <button
              type="button"
              className="tutor-overview-view-btn"
              onClick={() =>
                setShowAbsentees((previous) => !previous)
              }
            >
              {showAbsentees ? "Hide students" : "View students"}
            </button>

            {showAbsentees && (
              <div className="tutor-overview-absentee-list">
                {longAbsentees.map((student) => {
                  const studentBatch =
                    typeof student.batch === "object"
                      ? student.batch
                      : batches.find(
                          (batch) =>
                            String(batch._id) ===
                            String(student.batch)
                        );

                  return (
                    <div
                      className="tutor-overview-student"
                      key={student._id}
                    >
                      <div>
                        <strong>{student.name}</strong>

                        <small>
                          {studentBatch?.name || "Batch not available"}
                        </small>

                        <small>
                          {student.phone || "No phone number"}
                        </small>
                      </div>

                      <span>
                        {student.consecutiveAbsences} absences
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </article>
    </section>
  );
}
