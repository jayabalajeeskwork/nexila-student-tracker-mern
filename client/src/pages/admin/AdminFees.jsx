
import { useEffect, useMemo, useState } from "react";
import api from "../../api/http";
import { money, today, wa } from "../../utils/helpers";
import "./AdminFees.css";

const PAYMENT_MODES = ["Cash", "UPI", "Card", "Bank transfer"];

const PERIODS = [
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

function getId(value) {
  return String(value?._id || value || "");
}

function dateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function shiftDate(value, days) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + days);
  return dateString(date);
}

function getWeekStart(value) {
  const date = new Date(`${value}T00:00:00`);
  const day = date.getDay();
  date.setDate(date.getDate() - (day === 0 ? 6 : day - 1));
  return dateString(date);
}

function getPeriodRange(period, from, to) {
  const current = today();
  const date = new Date(`${current}T00:00:00`);
  const year = date.getFullYear();
  const month = date.getMonth();

  switch (period) {
    case "today":
      return { from: current, to: current };

    case "yesterday": {
      const yesterday = shiftDate(current, -1);
      return { from: yesterday, to: yesterday };
    }

    case "thisWeek": {
      const start = getWeekStart(current);
      return { from: start, to: current };
    }

    case "lastWeek": {
      const thisWeek = getWeekStart(current);
      const start = shiftDate(thisWeek, -7);
      const end = shiftDate(thisWeek, -1);
      return { from: start, to: end };
    }

    case "thisMonth":
      return {
        from: dateString(new Date(year, month, 1)),
        to: current,
      };

    case "lastMonth":
      return {
        from: dateString(new Date(year, month - 1, 1)),
        to: dateString(new Date(year, month, 0)),
      };

    case "thisYear":
      return {
        from: `${year}-01-01`,
        to: current,
      };

    case "lastYear":
      return {
        from: `${year - 1}-01-01`,
        to: `${year - 1}-12-31`,
      };

    case "custom":
      return { from, to };

    default:
      return { from: current, to: current };
  }
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function Fees() {
  const [students, setStudents] = useState([]);
  const [payments, setPayments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [tab, setTab] = useState("pending");
  const [expandedStudent, setExpandedStudent] = useState("");

  const [form, setForm] = useState({
    student: "",
    amount: "",
    mode: "Cash",
    date: today(),
  });

  const [feeModal, setFeeModal] = useState(false);
  const [feeStudent, setFeeStudent] = useState(null);
  const [newFee, setNewFee] = useState("");

  const [period, setPeriod] = useState("today");
  const [customFrom, setCustomFrom] = useState(today());
  const [customTo, setCustomTo] = useState(today());

  async function load() {
    try {
      const [studentRes, paymentRes] = await Promise.all([
        api.get("/students"),
        api.get("/payments"),
      ]);

      setStudents(studentRes.data);
      setPayments(paymentRes.data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load fee details"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  // Calculate each student's paid amount
  const paidAmounts = useMemo(() => {
    const result = {};

    payments.forEach((payment) => {
      const studentId = getId(payment.student);

      if (!studentId) return;

      result[studentId] =
        (result[studentId] || 0) + Number(payment.amount || 0);
    });

    return result;
  }, [payments]);

  function getPaid(studentId) {
    return paidAmounts[studentId] || 0;
  }

  function getDue(student) {
    return Math.max(
      0,
      Number(student.totalFee || 0) - getPaid(student._id)
    );
  }

  const selectedStudent = students.find(
    (student) => student._id === form.student
  );

  const selectedPaid = selectedStudent
    ? getPaid(selectedStudent._id)
    : 0;

  const selectedDue = selectedStudent
    ? getDue(selectedStudent)
    : 0;

  const totalFee = students.reduce(
    (sum, student) => sum + Number(student.totalFee || 0),
    0
  );

  const totalCollected = payments.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  );

  const totalPending = Math.max(0, totalFee - totalCollected);

  // Payment form
  async function savePayment(e) {
    e.preventDefault();

    if (!selectedStudent) {
      setError("Please choose a student");
      return;
    }

    const amount = Number(form.amount);

    if (!amount || amount <= 0) {
      setError("Enter a valid payment amount");
      return;
    }

    if (amount > selectedDue) {
      setError(
        `Payment cannot exceed the pending balance of ${money(selectedDue)}`
      );
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api.post("/payments", {
        student: form.student,
        amount,
        mode: form.mode,
        date: form.date,
      });

      setForm((previous) => ({
        ...previous,
        amount: "",
      }));

      await load();

      setSuccess("Payment recorded successfully");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to save payment"
      );
    } finally {
      setSaving(false);
    }
  }

  // Open fee editing popup
  function openFeeEditor(student) {
    setFeeStudent(student);
    setNewFee(String(student.totalFee || 0));
    setFeeModal(true);
    setError("");
  }

  // Update student's course fee
  async function saveFee(e) {
    e.preventDefault();

    const amount = Number(newFee);

    if (!feeStudent || !Number.isFinite(amount) || amount < 0) {
      setError("Enter a valid course fee");
      return;
    }

    try {
      await api.put(`/students/${feeStudent._id}`, {
        totalFee: amount,
      });

      setFeeModal(false);
      setFeeStudent(null);

      await load();
      setSuccess("Course fee updated successfully");
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update course fee"
      );
    }
  }

  // Delete payment
  async function deletePayment(payment) {
    const confirmed = window.confirm(
      `Delete this payment of ${money(payment.amount)}?`
    );

    if (!confirmed) return;

    try {
      await api.delete(`/payments/${payment._id}`);
      await load();
      setSuccess("Payment deleted successfully");
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to delete payment"
      );
    }
  }

  function getStudentPayments(studentId) {
    return payments
      .filter((payment) => getId(payment.student) === String(studentId))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function getBatchName(student) {
    return student.batch?.name || "No batch";
  }

  function getWhatsAppLink(student) {
    const due = getDue(student);
    const phone = student.parentPhone || student.phone;

    const message =
      `Reminder: fee of ${money(due)} is pending for ${student.name} ` +
      `(${getBatchName(student)}). Please pay at the earliest.`;

    return wa(phone, message);
  }

  // Student lists
  const visibleStudents = students
    .filter((student) => {
      if (tab === "pending") return getDue(student) > 0;
      return true;
    })
    .sort((a, b) => getDue(b) - getDue(a));

  // Collections date filtering
  const range = getPeriodRange(period, customFrom, customTo);

  const filteredPayments = payments
    .filter((payment) => {
      if (!payment.date) return false;

      if (period === "custom" && (!range.from || !range.to)) {
        return false;
      }

      return payment.date >= range.from && payment.date <= range.to;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const collectionTotal = filteredPayments.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  );

  if (loading) {
    return (
      <section className="fees-page">
        <p>Loading fees...</p>
      </section>
    );
  }

  return (
    <section className="fees-page">
      <div className="fees-heading">
        <div>
          <h2>Fees</h2>
          <p>Manage student fees and payment collections</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="fees-tabs">
        <button
          className={tab === "pending" ? "active" : ""}
          onClick={() => {
            setTab("pending");
            setError("");
          }}
        >
          Pending list
        </button>

        <button
          className={tab === "all" ? "active" : ""}
          onClick={() => {
            setTab("all");
            setError("");
          }}
        >
          All students
        </button>

        <button
          className={tab === "collections" ? "active" : ""}
          onClick={() => {
            setTab("collections");
            setError("");
          }}
        >
          Collections
        </button>
      </div>

      {error && <div className="fees-alert error">{error}</div>}
      {success && <div className="fees-alert success">{success}</div>}

      {/* Collections tab */}
      {tab === "collections" ? (
        <div className="fees-collections">
          <div className="fees-collection-heading">
            <h3>Payments collected</h3>

            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              {PERIODS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {period === "custom" && (
            <div className="fees-custom-range">
              <label>
                From
                <input
                  type="date"
                  value={customFrom}
                  max={customTo || today()}
                  onChange={(e) => setCustomFrom(e.target.value)}
                />
              </label>

              <label>
                To
                <input
                  type="date"
                  value={customTo}
                  min={customFrom}
                  max={today()}
                  onChange={(e) => setCustomTo(e.target.value)}
                />
              </label>
            </div>
          )}

          <div className="fees-stats">
            <article className="fees-stat-card">
              <span>Collected</span>
              <strong>{money(collectionTotal)}</strong>
            </article>

            <article className="fees-stat-card">
              <span>Payments</span>
              <strong>{filteredPayments.length}</strong>
            </article>
          </div>

          {filteredPayments.length ? (
            <div className="fees-payment-history">
              {filteredPayments.map((payment) => (
                <div className="fees-payment-row" key={payment._id}>
                  <div>
                    <strong>{payment.student?.name || "Student"}</strong>
                    <p>
                      {formatDate(payment.date)} · {payment.mode}
                    </p>
                    <small>{payment.student?.batch?.name || ""}</small>
                  </div>

                  <div className="fees-payment-actions">
                    <strong>{money(payment.amount)}</strong>
                    <button
                      type="button"
                      className="fees-delete-btn"
                      onClick={() => deletePayment(payment)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="fees-no-collections">
              No payments collected in this period.
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Overall fee summary */}
          <div className="fees-stats">
            <article className="fees-stat-card">
              <span>Collected</span>
              <strong>{money(totalCollected)}</strong>
            </article>

            <article className="fees-stat-card">
              <span>Pending</span>
              <strong>{money(totalPending)}</strong>
            </article>
          </div>

          {/* Record payment */}
          <form className="fees-payment-form" onSubmit={savePayment}>
            <h3>Record a payment</h3>

            <div className="fees-form-grid">
              <label>
                Choose student
                <select
                  required
                  value={form.student}
                  onChange={(e) => {
                    setForm((previous) => ({
                      ...previous,
                      student: e.target.value,
                      amount: "",
                    }));
                    setError("");
                    setSuccess("");
                  }}
                >
                  <option value="">Choose student</option>

                  {students.map((student) => (
                    <option key={student._id} value={student._id}>
                      {student.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Course fee
                <div className="fees-readonly-field">
                  <input
                    type="text"
                    disabled
                    value={
                      selectedStudent
                        ? money(selectedStudent.totalFee || 0)
                        : "Select a student"
                    }
                  />

                  {selectedStudent && (
                    <button
                      type="button"
                      onClick={() => openFeeEditor(selectedStudent)}
                    >
                      Edit fee
                    </button>
                  )}
                </div>
              </label>

              <label>
                Already paid
                <input
                  type="text"
                  disabled
                  value={selectedStudent ? money(selectedPaid) : "—"}
                />
              </label>

              <label>
                Pending balance
                <input
                  type="text"
                  disabled
                  className="fees-pending-input"
                  value={selectedStudent ? money(selectedDue) : "—"}
                />
              </label>

              <label>
                Payment amount (₹)
                <input
                  type="number"
                  min="1"
                  max={selectedDue}
                  step="1"
                  required
                  disabled={!selectedStudent || selectedDue <= 0}
                  placeholder="Enter amount"
                  value={form.amount}
                  onChange={(e) =>
                    setForm((previous) => ({
                      ...previous,
                      amount: e.target.value,
                    }))
                  }
                />
              </label>

              <label>
                Payment mode
                <select
                  value={form.mode}
                  onChange={(e) =>
                    setForm((previous) => ({
                      ...previous,
                      mode: e.target.value,
                    }))
                  }
                >
                  {PAYMENT_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Payment date
                <input
                  type="date"
                  max={today()}
                  value={form.date}
                  onChange={(e) =>
                    setForm((previous) => ({
                      ...previous,
                      date: e.target.value,
                    }))
                  }
                />
              </label>
            </div>

            {selectedStudent && selectedDue <= 0 && (
              <p className="fees-cleared-message">
                This student's fees are fully paid.
              </p>
            )}

            <button
              type="submit"
              className="fees-primary-btn"
              disabled={
                saving ||
                !form.student ||
                !Number(form.amount) ||
                Number(form.amount) <= 0 ||
                Number(form.amount) > selectedDue
              }
            >
              {saving ? "Saving..." : "Save payment"}
            </button>
          </form>

          {/* Student list */}
          <div className="fees-list-heading">
            <h3>
              {tab === "pending" ? "Pending list" : "All students"}
            </h3>
            <span>{visibleStudents.length} students</span>
          </div>

          {visibleStudents.length ? (
            <div className="fees-student-list">
              {visibleStudents.map((student) => {
                const paid = getPaid(student._id);
                const due = getDue(student);
                const history = getStudentPayments(student._id);
                const isOpen = expandedStudent === student._id;

                return (
                  <article className="fees-student-card" key={student._id}>
                    <button
                      type="button"
                      className="fees-student-summary"
                      onClick={() =>
                        setExpandedStudent(
                          isOpen ? "" : student._id
                        )
                      }
                    >
                      <div className="fees-student-main">
                        <strong>{student.name}</strong>

                        <span>
                          {getBatchName(student)} · {money(paid)} of{" "}
                          {money(student.totalFee)}
                        </span>

                        {due > 0 && (
                          <small>
                            Next due: {student.nextDueDate || "not set"}
                          </small>
                        )}
                      </div>

                      <div className="fees-student-balance">
                        <strong className={due > 0 ? "due" : "cleared"}>
                          {due > 0 ? `${money(due)} due` : "Cleared"}
                        </strong>
                        <span>{isOpen ? "▲" : "▼"}</span>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="fees-student-details">
                        <div className="fees-detail-stats">
                          <div>
                            <span>Course fee</span>
                            <strong>{money(student.totalFee)}</strong>
                          </div>

                          <div>
                            <span>Paid</span>
                            <strong>{money(paid)}</strong>
                          </div>

                          <div>
                            <span>Balance</span>
                            <strong className={due > 0 ? "due" : "cleared"}>
                              {money(due)}
                            </strong>
                          </div>
                        </div>

                        {due > 0 && (
                          <div className="fees-reminder-section">
                            <p>
                              Next due date:{" "}
                              <strong>
                                {student.nextDueDate || "Not set"}
                              </strong>
                            </p>

                            <a
                              href={getWhatsAppLink(student)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Send WhatsApp reminder
                            </a>
                          </div>
                        )}

                        <div className="fees-history-heading">
                          <strong>Payment history</strong>
                          <span>{history.length} payments</span>
                        </div>

                        {history.length ? (
                          history.map((payment) => (
                            <div
                              className="fees-history-item"
                              key={payment._id}
                            >
                              <div>
                                <strong>{money(payment.amount)}</strong>
                                <span>
                                  {formatDate(payment.date)} · {payment.mode}
                                </span>
                              </div>

                              <button
                                type="button"
                                className="fees-delete-btn"
                                onClick={() => deletePayment(payment)}
                              >
                                Delete
                              </button>
                            </div>
                          ))
                        ) : (
                          <p className="fees-empty-history">
                            No payments yet.
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="fees-empty">
              {tab === "pending"
                ? "No pending fees. All students have cleared their fees."
                : "No students available."}
            </div>
          )}
        </>
      )}

      {/* Edit course fee popup */}
      {feeModal && feeStudent && (
        <div
          className="fees-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setFeeModal(false);
          }}
        >
          <form className="fees-modal" onSubmit={saveFee}>
            <div className="fees-modal-heading">
              <div>
                <h3>Edit course fee</h3>
                <p>{feeStudent.name}</p>
              </div>

              <button
                type="button"
                onClick={() => setFeeModal(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <label>
              New course fee (₹)
              <input
                type="number"
                min="0"
                step="1"
                required
                autoFocus
                value={newFee}
                onChange={(e) => setNewFee(e.target.value)}
              />
            </label>

            <div className="fees-modal-actions">
              <button
                type="button"
                className="fees-cancel-btn"
                onClick={() => setFeeModal(false)}
              >
                Cancel
              </button>

              <button type="submit" className="fees-primary-btn">
                Update fee
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
