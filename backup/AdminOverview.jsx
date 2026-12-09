import { useEffect, useMemo, useState } from "react";
import api from "../../api/http";
import { money } from "../../utils/helpers";
import "./AdminOverview.css";

const today = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const addDays = (date, amount) => {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + amount);

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getRange = (period, customFrom, customTo) => {
  const current = today();
  const d = new Date(`${current}T00:00:00`);

  const year = d.getFullYear();
  const month = d.getMonth();
  const day = d.getDay();

  switch (period) {
    case "today":
      return [current, current];

    case "yesterday": {
      const yesterday = addDays(current, -1);
      return [yesterday, yesterday];
    }

    case "week": {
      const monday = addDays(current, -(day === 0 ? 6 : day - 1));
      return [monday, current];
    }

    case "lastWeek": {
      const monday = addDays(current, -(day === 0 ? 6 : day - 1));
      return [addDays(monday, -7), addDays(monday, -1)];
    }

    case "month":
      return [`${year}-${String(month + 1).padStart(2, "0")}-01`, current];

    case "lastMonth": {
      const first = new Date(year, month - 1, 1);
      const last = new Date(year, month, 0);

      const from = `${first.getFullYear()}-${String(
        first.getMonth() + 1,
      ).padStart(2, "0")}-01`;

      const to = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(
        2,
        "0",
      )}-${String(last.getDate()).padStart(2, "0")}`;

      return [from, to];
    }

    case "year":
      return [`${year}-01-01`, current];

    case "lastYear":
      return [`${year - 1}-01-01`, `${year - 1}-12-31`];

    case "custom":
      return customFrom && customTo ? [customFrom, customTo] : null;

    default:
      return null;
  }
};

const getId = (value) => {
  if (!value) return "";
  return String(value._id || value);
};

const getStudentBatchId = (student) => getId(student.batch);

const getLongAbsentees = (students, attendance) => {
  const sessionsByBatch = {};

  attendance.forEach((session) => {
    const batchId = getId(session.batch);

    if (!batchId) return;

    if (!sessionsByBatch[batchId]) {
      sessionsByBatch[batchId] = [];
    }

    sessionsByBatch[batchId].push(session);
  });

  const result = [];

  Object.entries(sessionsByBatch).forEach(([batchId, sessions]) => {
    const batchStudents = students.filter(
      (student) =>
        getStudentBatchId(student) === batchId && !student.isCompleted,
    );

    sessions.sort((a, b) => b.date.localeCompare(a.date));

    batchStudents.forEach((student) => {
      let streak = 0;

      for (const session of sessions) {
        const record = session.records?.find(
          (item) => getId(item.student) === String(student._id),
        );

        // A missing attendance entry breaks the consecutive-class streak.
        if (!record) break;

        if (record.present === false) {
          streak++;
        } else {
          break;
        }
      }

      if (streak >= 3) {
        result.push({
          ...student,
          streak,
          batchName:
            typeof student.batch === "object" ? student.batch.name : "—",
        });
      }
    });
  });

  return result.sort((a, b) => b.streak - a.streak);
};

export default function AdminOverview() {
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [payments, setPayments] = useState([]);
  const [tutors, setTutors] = useState([]);
  const [domains, setDomains] = useState([]);

  const [period, setPeriod] = useState("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadOverview() {
      try {
        setLoading(true);
        setError("");

        const [
          studentsRes,
          batchesRes,
          attendanceRes,
          paymentsRes,
          tutorsRes,
          domainsRes,
        ] = await Promise.all([
          api.get("/students"),
          api.get("/batches"),
          api.get("/attendance"),
          api.get("/payments"),
          api.get("/tutors"),
          api.get("/domains"),
        ]);

        setStudents(studentsRes.data);
        setBatches(batchesRes.data);
        setAttendance(attendanceRes.data);
        setPayments(paymentsRes.data);
        setTutors(tutorsRes.data);
        setDomains(domainsRes.data);
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load overview");
      } finally {
        setLoading(false);
      }
    }

    loadOverview();
  }, []);

  const range = getRange(period, customFrom, customTo);

  const dashboard = useMemo(() => {
    const inRange = (date) => {
      if (!range) return true;
      if (!date) return false;

      return date >= range[0] && date <= range[1];
    };

    // EXISTING LOGIC: Students who joined during selected period.
    const periodStudents = students.filter((student) =>
      inRange(student.joinedDate),
    );

    // EXISTING LOGIC: Active batches started during selected period.
    const activeBatches = batches.filter(
      (batch) => batch.status === "active" && inRange(batch.startDate),
    );

    // Active batches up to selected period end.
    const activeBatchIds = new Set(
      batches
        .filter(
          (batch) =>
            batch.status === "active" &&
            (!range || batch.startDate <= range[1]),
        )
        .map((batch) => String(batch._id)),
    );

    // EXISTING LOGIC: Active students for the selected period.
    const activeStudents = students.filter(
      (student) =>
        !student.isCompleted &&
        (!student.joinedDate ||
          student.joinedDate <= (range ? range[1] : today())) &&
        activeBatchIds.has(getStudentBatchId(student)),
    );

    // NEW LOGIC: Overall current active students.
    const overallActiveBatchIds = new Set(
      batches
        .filter((batch) => batch.status === "active")
        .map((batch) => String(batch._id)),
    );

    const currentActiveStudents = students.filter(
      (student) =>
        !student.isCompleted &&
        overallActiveBatchIds.has(getStudentBatchId(student)),
    );

    // EXISTING LOGIC: Calculate all-time payments for each student.
    const paidByStudent = {};

    payments.forEach((payment) => {
      const studentId = getId(payment.student);

      if (!studentId) return;

      paidByStudent[studentId] =
        (paidByStudent[studentId] || 0) + Number(payment.amount || 0);
    });

    // EXISTING LOGIC: Revenue and pending for period students.
    const revenue = periodStudents.reduce(
      (total, student) => total + Number(student.totalFee || 0),
      0,
    );

    const pending = periodStudents.reduce((total, student) => {
      const paid = paidByStudent[String(student._id)] || 0;

      return total + Math.max(0, Number(student.totalFee || 0) - paid);
    }, 0);

    // EXISTING LOGIC: Money received during selected period.
    const collected = payments
      .filter((payment) => inRange(payment.date))
      .reduce((total, payment) => total + Number(payment.amount || 0), 0);

    // EXISTING LOGIC: Attendance for selected period.
    let present = 0;
    let absent = 0;

    // NEW LOGIC: Not Marked attendance count.
    let notMarked = 0;

    // NEW LOGIC: Count unique active students who attended.
    const activePresentStudentIds = new Set();

    // NEW LOGIC: Track students with a valid attendance mark.
    const markedStudentIds = new Set();

    attendance.forEach((session) => {
      if (!inRange(session.date)) return;

      const batchId = getId(session.batch);

      // Find active students in this session's batch.
      const sessionStudentIds = new Set(
        activeStudents
          .filter(
            (student) =>
              getStudentBatchId(student) === batchId &&
              (!student.joinedDate || student.joinedDate <= session.date),
          )
          .map((student) => String(student._id)),
      );

      // Existing Present and Absent calculation - unchanged.
      session.records?.forEach((record) => {
        if (record.present === true) present++;
        if (record.present === false) absent++;

        const studentId = getId(record.student);

        // Count students with a valid Present or Absent mark.
        if (
          sessionStudentIds.has(studentId) &&
          (record.present === true || record.present === false)
        ) {
          markedStudentIds.add(studentId);
        }
      });

      // Count each present student only once.
      session.records?.forEach((record) => {
        const studentId = getId(record.student);

        if (sessionStudentIds.has(studentId) && record.present === true) {
          activePresentStudentIds.add(studentId);
        }
      });
    });

    // All active students start as Not Marked.
    // Students marked Present or Absent are removed from this count.
    notMarked = Math.max(0, activeStudents.length - markedStudentIds.size);

    // Unique active students present in selected date range.
    const activePresent = activePresentStudentIds.size;

    // Expected students = total active students.
    const activeExpectedPresent = activeStudents.length;

    // Absent = Expected students - Present students.
    const activeAbsent = Math.max(0, activeExpectedPresent - activePresent);

    // Expected absent is always zero as requested.
    const activeExpectedAbsent = 0;

    // Attendance percentage.
    const activeAttendancePercentage =
      activeExpectedPresent > 0
        ? Math.round((activePresent / activeExpectedPresent) * 100)
        : 0;

    // EXISTING LOGIC: Active internship batches.
    const internshipBatches = activeBatches.filter(
      (batch) => batch.program === "INT",
    );

    return {
      periodStudents,
      activeBatches,
      internshipBatches,

      activeStudents,
      currentActiveStudents,
      activePresent,
      activeAbsent,
      activeExpectedPresent,
      activeExpectedAbsent,
      activeAttendancePercentage,

      revenue,
      collected,
      pending,
      present,
      absent,
      notMarked,
    };
  }, [students, batches, payments, attendance, range?.[0], range?.[1]]);

  const longAbsentees = useMemo(
    () => getLongAbsentees(students, attendance),
    [students, attendance],
  );

  if (loading) {
    return (
      <section>
        <h2>Overview</h2>
        <p className="overview-muted">Loading overview...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section>
        <h2>Overview</h2>
        <p className="overview-error">{error}</p>
      </section>
    );
  }

  return (
    <section className="overview-page">
      {/* OVERVIEW HEADING */}
      <div className="overview-header">
        <h2>Overview</h2>
      </div>

      {/* TWO STUDENT CARDS */}
      <div className="overview-grid">
        <article className="card stat student-count-card">
          <small>Total Students of Nexila</small>
          <strong>{students.length}</strong>
          <small className="overall-label">Overall Students</small>
        </article>

        <article className="card stat student-count-card">
          <small>Current Active Students of Nexila</small>
          <strong>{dashboard.currentActiveStudents.length}</strong>
          <small className="overall-label">Students in Ongoing Batches</small>
        </article>
      </div>

      {/* DATE DROPDOWN - AFTER TWO STUDENT CARDS */}
      <div className="overview-header">
        <select
          className="overview-period"
          aria-label="Date filter"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="week">This week</option>
          <option value="lastWeek">Last week</option>
          <option value="month">This month</option>
          <option value="lastMonth">Last month</option>
          <option value="year">This year</option>
          <option value="lastYear">Last year</option>
          <option value="all">All dates</option>
          <option value="custom">Custom range</option>
        </select>
      </div>

      {/* CUSTOM DATE RANGE */}
      {period === "custom" && (
        <div className="overview-custom-range">
          <label>
            From
            <input
              type="date"
              value={customFrom}
              max={customTo || undefined}
              onChange={(e) => setCustomFrom(e.target.value)}
            />
          </label>

          <label>
            To
            <input
              type="date"
              value={customTo}
              min={customFrom || undefined}
              onChange={(e) => setCustomTo(e.target.value)}
            />
          </label>
        </div>
      )}

      {/*
      <div className="overview-grid">
        <article className="card stat">
          <small>Total Active Students</small>
          <strong>{dashboard.activeStudents.length}</strong>
        </article>

        <article className="card stat">
          <small>Active Present</small>
          <strong className="overview-present">
            {dashboard.activePresent} / {dashboard.activeExpectedPresent}
          </strong>
          <small>Attendance: {dashboard.activeAttendancePercentage}%</small>
          <small>Expected: {dashboard.activeExpectedPresent}</small>
        </article>

        <article className="card stat">
          <small>Active Absent</small>
          <strong className="overview-absent">{dashboard.activeAbsent}</strong>
          <small>Expected Absent: {dashboard.activeExpectedAbsent}</small>
        </article>
      </div>
      */}

      {/* EXISTING STATISTICS CARDS - PRESERVED */}
      <div className="overview-grid">
        <article className="card stat">
          <small>Present</small>
          <strong className="overview-present">{dashboard.present}</strong>
        </article>

        <article className="card stat">
          <small>Absent</small>
          <strong className="overview-absent">{dashboard.absent}</strong>
        </article>

        {/* Not Marked appears only for Today and Yesterday. */}
        {(period === "today" || period === "yesterday") && (
          <article className="card stat">
            <small>Not Marked</small>
            <strong>{dashboard.notMarked}</strong>
          </article>
        )}

        {/* Not Marked appears only for Today and Yesterday. */}
        {(period === "today" || period === "yesterday") && (
          <article className="card stat">
            <small>Total Students for Attendance - {period}</small>
            <strong>
              {dashboard.present + dashboard.absent + dashboard.notMarked}
            </strong>
          </article>
        )}

        <article className="card stat">
          <small>Students</small>
          <strong>{dashboard.periodStudents.length}</strong>
        </article>

        <article className="card stat">
          <small>Active batches</small>
          <strong>{dashboard.activeBatches.length}</strong>
        </article>

        <article className="card stat">
          <small>Active internship batches</small>
          <strong>{dashboard.internshipBatches.length}</strong>
        </article>

        <article className="card stat">
          <small>Tutors</small>
          <strong>{tutors.length}</strong>
        </article>

        <article className="card stat">
          <small>Domains</small>
          <strong>{domains.length}</strong>
        </article>
      </div>

      {/* EXISTING FINANCE CARDS - PRESERVED */}
      <div className="overview-finance-grid">
        <article className="card">
          <small>Total revenue</small>
          <strong>{money(dashboard.revenue)}</strong>
        </article>

        <article className="card">
          <small>Collected</small>
          <strong className="overview-present">
            {money(dashboard.collected)}
          </strong>
        </article>

        <article className="card">
          <small>Pending</small>
          <strong className="overview-absent">
            {money(dashboard.pending)}
          </strong>
        </article>
      </div>

      <p className="overview-note">
        Revenue and pending are for students who joined in this period.
        Collected is money received in this period.
      </p>

      {/* EXISTING LONG ABSENTEES SECTION - PRESERVED */}
      <article className="card overview-absentee-card">
        <div className="overview-absentee-header">
          <h3>Long absentees</h3>

          <span
            className={`overview-count ${
              longAbsentees.length ? "is-warning" : "is-success"
            }`}
          >
            {longAbsentees.length}
          </span>
        </div>

        {longAbsentees.length === 0 ? (
          <p className="overview-muted">
            No student has missed 3 classes in a row.
          </p>
        ) : (
          <div className="overview-absentee-list">
            {longAbsentees.map((student) => (
              <div className="overview-absentee-item" key={student._id}>
                <div>
                  <strong>{student.name}</strong>
                  <p>
                    {student.batchName || "—"} · {student.phone}
                  </p>
                </div>

                <span className="overview-streak">
                  {student.streak} absent in a row
                </span>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
