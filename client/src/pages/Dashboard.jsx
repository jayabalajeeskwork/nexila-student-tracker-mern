
import { useEffect, useState } from "react";
import api from "../api/http";
import { money } from "../utils/helpers";
import "./Dashboard.css";

function localDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getWeekStart(date) {
  const result = new Date(date);
  const day = result.getDay();
  result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
  return result;
}

function getRange(period, customFrom, customTo) {
  const today = new Date();
  const current = localDate(today);

  const startOfWeek = getWeekStart(today);
  const lastWeekStart = new Date(startOfWeek);
  lastWeekStart.setDate(lastWeekStart.getDate() - 7);

  const lastWeekEnd = new Date(startOfWeek);
  lastWeekEnd.setDate(lastWeekEnd.getDate() - 1);

  const year = today.getFullYear();
  const month = today.getMonth();

  switch (period) {
    case "today":
      return { from: current, to: current };

    case "yesterday": {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      return { from: localDate(yesterday), to: localDate(yesterday) };
    }

    case "thisWeek":
      return { from: localDate(startOfWeek), to: current };

    case "lastWeek":
      return {
        from: localDate(lastWeekStart),
        to: localDate(lastWeekEnd),
      };

    case "thisMonth":
      return {
        from: localDate(new Date(year, month, 1)),
        to: current,
      };

    case "lastMonth":
      return {
        from: localDate(new Date(year, month - 1, 1)),
        to: localDate(new Date(year, month, 0)),
      };

    case "thisYear":
      return { from: `${year}-01-01`, to: current };

    case "lastYear":
      return {
        from: `${year - 1}-01-01`,
        to: `${year - 1}-12-31`,
      };

    case "custom":
      return { from: customFrom, to: customTo };

    default:
      return {
        from: localDate(new Date(year, month, 1)),
        to: current,
      };
  }
}

function StatCard({ label, value, description }) {
  return (
    <article className="dash-stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {description && <small>{description}</small>}
    </article>
  );
}

function DataList({ items = [], formatValue = (value) => value }) {
  if (!items.length) {
    return <p className="dash-empty">No data available.</p>;
  }

  const maximum = Math.max(...items.map((item) => item.value), 1);

  return (
    <div className="dash-data-list">
      {items.map((item) => (
        <div className="dash-data-item" key={item.name}>
          <div className="dash-data-label">
            <span>{item.name}</span>
            <strong>{formatValue(item.value)}</strong>
          </div>

          <div className="dash-bar-track">
            <div
              className="dash-bar-fill"
              style={{
                width: `${Math.max(0, (item.value / maximum) * 100)}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function CompareTable({ title, current, previous }) {
  const rows = [
    ["Fees collected", "feesCollected", money],
    ["Revenue booked", "revenueBooked", money],
    ["New students", "newStudents", (value) => value],
    [
      "Attendance rate",
      "attendanceRate",
      (value) => value == null ? "—" : `${value}%`,
    ],
    ["Courses completed", "completed", (value) => value],
  ];

  return (
    <article className="dash-card">
      <h3>{title}</h3>

      <div className="dash-compare-head">
        <span>Metric</span>
        <span>Current</span>
        <span>Previous</span>
        <span>Change</span>
      </div>

      {rows.map(([label, key, formatter]) => {
        const a = current?.[key];
        const b = previous?.[key];

        let change = "—";

        if (a != null && b != null) {
          if (typeof a === "number" && typeof b === "number") {
            if (b === 0) {
              change = a === 0 ? "0%" : "New";
            } else {
              const difference = Math.round(((a - b) / Math.abs(b)) * 100);
              change = `${difference > 0 ? "+" : ""}${difference}%`;
            }
          }
        }

        return (
          <div className="dash-compare-row" key={key}>
            <span>{label}</span>
            <strong>{a == null ? "—" : formatter(a)}</strong>
            <span>{b == null ? "—" : formatter(b)}</span>
            <span>{change}</span>
          </div>
        );
      })}
    </article>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [period, setPeriod] = useState("thisMonth");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        setLoading(true);
        setError("");

        const range = getRange(period, customFrom, customTo);

        if (!range.from || !range.to) {
          setLoading(false);
          return;
        }

        const response = await api.get("/dashboard", {
          params: range,
        });

        setData(response.data);
      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load dashboard"
        );
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, [period, customFrom, customTo]);

  if (loading && !data) {
    return <section className="dashboard-page"><p>Loading dashboard...</p></section>;
  }

  if (error && !data) {
    return <p className="error">{error}</p>;
  }

  if (!data) return null;

  const { period: p, counts, fees, compare, collections, revenue, operations } = data;

  const periodOptions = [
    ["today", "Today"],
    ["yesterday", "Yesterday"],
    ["thisWeek", "This week"],
    ["lastWeek", "Last week"],
    ["thisMonth", "This month"],
    ["lastMonth", "Last month"],
    ["thisYear", "This year"],
    ["lastYear", "Last year"],
    ["custom", "Custom range"],
  ];

  const placedText = `${p.placed} of ${p.newStudents}`;

  return (
    <section className="dashboard-page">
      <div className="dashboard-heading">
        <div>
          <h2>Dashboard</h2>
          <p>Student administration, revenue and operations overview</p>
        </div>
        <div className="dash-filter">
  <select
    className="dash-period-select"
    value={period}
    onChange={(e) => setPeriod(e.target.value)}
  >
    {periodOptions.map(([value, label]) => (
      <option key={value} value={value}>
        {label}
      </option>
    ))}
  </select>

  {period === "custom" && (
    <div className="dash-custom-range">
      <label>
        From
        <input
          type="date"
          value={customFrom}
          onChange={(e) => setCustomFrom(e.target.value)}
        />
      </label>

      <label>
        To
        <input
          type="date"
          min={customFrom}
          value={customTo}
          onChange={(e) => setCustomTo(e.target.value)}
        />
      </label>
    </div>
  )}
</div>
      </div>

      {error && <div className="dash-error">{error}</div>}

      
   {/* Date filter */}


      {/* Main statistics */}
      <div className="dash-section-heading">
        <h3>Overview</h3>
        <span>{p.newStudents} new students in this period</span>
      </div>

      <div className="dash-stats-grid">
        <StatCard label="Revenue booked" value={money(p.revenueBooked)} />
        <StatCard label="Fees collected" value={money(p.feesCollected)} />
        <StatCard label="Pending (this period)" value={money(p.pending)} />
        <StatCard label="Collection rate" value={`${p.collectionRate}%`} />
        <StatCard label="New students" value={p.newStudents} />
        <StatCard label="Active students" value={counts.activeStudents} />
        <StatCard label="Courses completed" value={p.completed} />
        <StatCard label="Placed" value={placedText} />
      </div>

      {/* Focus areas */}
      <div className="dash-card">
        <h3>Focus areas</h3>

        {data.focusAreas.map((item, index) => (
          <div className="dash-focus-item" key={index}>
            <span>{index + 1}</span>
            <p>{item}</p>
          </div>
        ))}
      </div>

      {/* Compare periods */}
      <div className="dash-section-heading">
        <h3>Compare periods</h3>
      </div>

      <div className="dash-compare-grid">

  <CompareTable
    title="This week vs last week"
    current={compare.thisWeek}
    previous={compare.lastWeek}
  />

  <CompareTable
    title="This month vs last month"
    current={compare.thisMonth}
    previous={compare.lastMonth}
  />

  <CompareTable
    title="This quarter vs last quarter"
    current={compare.thisQuarter}
    previous={compare.lastQuarter}
  />

  <CompareTable
    title="This year vs last year"
    current={compare.thisYear}
    previous={compare.lastYear}
  />

</div>

      {/* Student administration */}
      <div className="dash-section-heading">
        <h3>Students administration</h3>
        <span>
          {counts.students} students · {counts.activeStudents} active ·{" "}
          {counts.completedStudents} completed
        </span>
      </div>

      <div className="dash-stats-grid dash-four-grid">
        <StatCard label="Total students" value={counts.students} />
        <StatCard label="Active batches" value={counts.activeBatches} />
        <StatCard label="Completed batches" value={counts.completedBatches} />
        <StatCard label="Past planned end date" value={counts.pastPlannedEndBatches} />
      </div>

      <div className="dash-two-columns">
        <article className="dash-card">
          <h3>Students by program type</h3>
          <DataList items={data.studentsByProgram} />
        </article>

        <article className="dash-card">
          <h3>Active students by domain</h3>
          <DataList items={data.activeStudentsByDomain} />
        </article>
      </div>

      {/* Fees collected */}
      <div className="dash-section-heading">
        <h3>Fees collected</h3>
        <span>Last 6 months</span>
      </div>

      <div className="dash-two-columns">
        <article className="dash-card">
          <h3>Monthly collections</h3>

          <div className="dash-month-chart">
            {collections.sixMonths.map((item) => {
              const maximum = Math.max(
                ...collections.sixMonths.map((month) => month.value),
                1
              );

              return (
                <div className="dash-month-column" key={item.month}>
                  <strong>{money(item.value)}</strong>
                  <div className="dash-month-track">
                    <div
                      className="dash-month-bar"
                      style={{
                        height: `${Math.max(2, (item.value / maximum) * 100)}%`,
                      }}
                    />
                  </div>
                  <span>{item.month}</span>
                </div>
              );
            })}
          </div>
        </article>

        <article className="dash-card">
          <h3>By payment mode (this period)</h3>
          <DataList
            items={collections.paymentModes}
            formatValue={money}
          />
        </article>
      </div>

      <div className="dash-stats-grid dash-four-grid">
        <StatCard
          label="Overdue"
          value={`${money(fees.overdueAmount)} (${fees.overdueCount})`}
        />
        <StatCard label="Due in 7 days" value={fees.dueInSevenDays} />
        <StatCard label="No due date" value={fees.noDueDate} />
        <StatCard label="Overdue students" value={fees.overdueCount} />
      </div>

      {/* Revenue */}
      <div className="dash-section-heading">
        <h3>Revenue</h3>
        <span>Based on students who joined in this period</span>
      </div>

      <div className="dash-card dash-average-card">
        <span>Average fee per new student</span>
        <strong>{money(revenue.averageFeePerNewStudent)}</strong>
      </div>

      <div className="dash-two-columns">
        <article className="dash-card">
          <h3>By domain</h3>
          <DataList items={revenue.byDomain} formatValue={money} />
        </article>

        <article className="dash-card">
          <h3>By program type</h3>
          <DataList items={revenue.byProgram} formatValue={money} />
        </article>
      </div>

      {/* Operations */}
      <div className="dash-section-heading">
        <h3>Operations</h3>
      </div>

      <div className="dash-two-columns">
        <article className="dash-card">
          <h3>Attendance by batch (lowest first)</h3>

          {operations.attendanceByBatch.length ? (
            operations.attendanceByBatch.map((batch) => (
              <div className="dash-operation-row" key={batch.name}>
                <span>{batch.name}</span>
                <strong>{batch.rate}%</strong>
              </div>
            ))
          ) : (
            <p className="dash-empty">No attendance records in this period.</p>
          )}
        </article>

        <article className="dash-card">
          <h3>Active students per tutor</h3>
          <DataList items={operations.studentsPerTutor} />
        </article>
      </div>

      <div className="dash-placement-note">
        Placement: {counts.completedPlaced} of {counts.completedForPlacement} completed students placed.
      </div>
    </section>
  );
}
