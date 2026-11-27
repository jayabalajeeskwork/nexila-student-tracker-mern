
import { useEffect, useMemo, useState } from "react";
import api from "../api/http";
import Modal from "../components/Modal";
import "./Students.css";

const today = () => new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  name: "",
  phone: "",
  parentPhone: "",
  program: "COR",
  batch: "",
  totalFee: "",
  paid: "",
  mode: "Cash",
  nextDueDate: "",
};

const getProgramCode = (program) =>
  typeof program === "object"
    ? program.code || program.value || program.name || ""
    : program || "";

const getBatchName = (batch) =>
  typeof batch === "object" ? batch?.name || "Unknown batch" : "Unknown batch";

export default function Students() {
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [payments, setPayments] = useState([]);
  const [attendance, setAttendance] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [programFilter, setProgramFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  // Newly generated student login credentials
  const [createdCredentials, setCreatedCredentials] = useState(null);

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showPaymentForm, setShowPaymentForm] = useState(false);

  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    date: today(),
    mode: "Cash",
    receiptNumber: "",
    note: "",
  });

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [studentRes, batchRes, programRes, paymentRes, attendanceRes] =
        await Promise.all([
          api.get("/students"),
          api.get("/batches"),
          api.get("/programs"),
          api.get("/payments"),
          api.get("/attendance"),
        ]);

      setStudents(studentRes.data);
      setBatches(batchRes.data);
      setPrograms(programRes.data);
      setPayments(paymentRes.data);
      setAttendance(attendanceRes.data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load student data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const activeBatches = useMemo(
    () => batches.filter((batch) => batch.status === "active"),
    [batches]
  );

  const availableBatches = useMemo(
    () =>
      activeBatches.filter(
        (batch) => getProgramCode(batch.program) === form.program
      ),
    [activeBatches, form.program]
  );

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const matchesSearch =
        student.name.toLowerCase().includes(search.toLowerCase()) ||
        student.phone.includes(search);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "completed"
          ? student.isCompleted
          : !student.isCompleted);

      const studentProgram = getProgramCode(student.program);

      const matchesProgram =
        programFilter === "all" || studentProgram === programFilter;

      return matchesSearch && matchesStatus && matchesProgram;
    });
  }, [students, search, statusFilter, programFilter]);

  function getStudentPayments(studentId) {
    return payments.filter((payment) => {
      const paymentStudent =
        typeof payment.student === "object"
          ? payment.student?._id
          : payment.student;

      return String(paymentStudent) === String(studentId);
    });
  }

  function getPaidAmount(studentId) {
    return getStudentPayments(studentId).reduce(
      (total, payment) => total + Number(payment.amount || 0),
      0
    );
  }

  function getBalance(student) {
    return Math.max(
      0,
      Number(student.totalFee || 0) - getPaidAmount(student._id)
    );
  }

  function openAddForm() {
    setEditingStudent(null);
    setForm(EMPTY_FORM);
    setError("");
    setShowForm(true);
  }

  function openEditForm(student) {
    setEditingStudent(student);

    setForm({
      name: student.name || "",
      phone: student.phone || "",
      parentPhone: student.parentPhone || "",
      program: getProgramCode(student.program) || "COR",
      batch:
        typeof student.batch === "object"
          ? student.batch?._id || ""
          : student.batch || "",
      totalFee: student.totalFee ?? "",
      paid: "",
      mode: "Cash",
      nextDueDate: student.nextDueDate || "",
    });

    setError("");
    setShowForm(true);
  }

  function updateForm(name, value) {
    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function saveStudent(e) {
    e.preventDefault();
    setError("");

    if (!/^\d{10}$/.test(form.phone)) {
      setError("Enter a valid 10-digit student phone number");
      return;
    }

    if (form.parentPhone && !/^\d{10}$/.test(form.parentPhone)) {
      setError("Enter a valid 10-digit parent phone number");
      return;
    }

    if (!form.batch) {
      setError("Please select a batch");
      return;
    }

    const fee = Number(form.totalFee || 0);
    const paid = Number(form.paid || 0);

    if (fee < 0 || paid < 0) {
      setError("Fee and payment cannot be negative");
      return;
    }

    if (!editingStudent && paid > fee) {
      setError("Initial payment cannot be greater than the course fee");
      return;
    }

    const payload = {
      name: form.name.trim(),
      phone: form.phone,
      parentPhone: form.parentPhone,
      program: form.program,
      batch: form.batch,
      totalFee: fee,
      nextDueDate: form.nextDueDate,
    };

    setSaving(true);

    try {
      if (editingStudent) {
        await api.put(`/students/${editingStudent._id}`, payload);

        setShowForm(false);
        setForm(EMPTY_FORM);

        await loadData();

        setSelectedStudent(null);
      } else {
        // Create student and automatically create login account
        const { data } = await api.post("/students", {
          ...payload,
          joinedDate: today(),
        });

        // Backend returns { student, credentials }
        const studentId = data.student._id;

        // Save initial payment if entered
        if (paid > 0) {
          await api.post("/payments", {
            student: studentId,
            amount: paid,
            date: today(),
            mode: form.mode,
          });
        }

        setShowForm(false);
        setForm(EMPTY_FORM);

        await loadData();

        // Display credentials after registration
        setCreatedCredentials(data.credentials);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to save student. Please check the details."
      );
    } finally {
      setSaving(false);
    }
  }

  async function copyCredentials() {
    if (!createdCredentials) return;

    const text = `Username: ${createdCredentials.username}\nPassword: ${createdCredentials.password}`;

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setError("Unable to copy credentials. Please copy them manually.");
    }
  }

  async function deleteStudent(student) {
    if (
      !window.confirm(
        `Delete ${student.name}? This will not automatically delete their payment or attendance records.`
      )
    ) {
      return;
    }

    try {
      await api.delete(`/students/${student._id}`);
      setSelectedStudent(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete student");
    }
  }

  async function updateStudentStatus(student, field) {
    try {
      await api.put(`/students/${student._id}`, {
        [field]: !student[field],
      });

      await loadData();

      if (selectedStudent?._id === student._id) {
        const { data } = await api.get("/students");
        setSelectedStudent(data.find((x) => x._id === student._id));
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update student");
    }
  }

  function openPaymentForm() {
    setPaymentForm({
      amount: "",
      date: today(),
      mode: "Cash",
      receiptNumber: "",
      note: "",
    });

    setShowPaymentForm(true);
  }

  async function savePayment(e) {
    e.preventDefault();
    setError("");

    const amount = Number(paymentForm.amount);
    const balance = getBalance(selectedStudent);

    if (!amount || amount <= 0) {
      setError("Enter a valid payment amount");
      return;
    }

    if (amount > balance) {
      setError(`Payment cannot exceed the pending balance of ₹${balance}`);
      return;
    }

    try {
      await api.post("/payments", {
        student: selectedStudent._id,
        amount,
        date: paymentForm.date,
        mode: paymentForm.mode,
        receiptNumber: paymentForm.receiptNumber,
        note: paymentForm.note,
      });

      setShowPaymentForm(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save payment");
    }
  }

  async function deletePayment(payment) {
    if (!window.confirm("Delete this payment record?")) return;

    try {
      await api.delete(`/payments/${payment._id}`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete payment");
    }
  }

  function getStudentAttendance(studentId) {
    const result = [];

    attendance.forEach((entry) => {
      (entry.records || []).forEach((record) => {
        const recordStudent =
          typeof record.student === "object"
            ? record.student?._id
            : record.student;

        if (String(recordStudent) === String(studentId)) {
          result.push({
            date: entry.date,
            batch: entry.batch,
            present: record.present,
          });
        }
      });
    });

    return result.sort((a, b) => b.date.localeCompare(a.date));
  }

  const selectedPayments = selectedStudent
    ? getStudentPayments(selectedStudent._id)
    : [];

  const selectedAttendance = selectedStudent
    ? getStudentAttendance(selectedStudent._id)
    : [];

  // Student profile page
  if (selectedStudent) {
    const currentStudent =
      students.find((x) => x._id === selectedStudent._id) || selectedStudent;

    const paid = getPaidAmount(currentStudent._id);
    const balance = getBalance(currentStudent);

    return (
      <section className="students-page">
        <div className="student-profile-header">
          <button
            className="secondary"
            onClick={() => setSelectedStudent(null)}
          >
            ← Back to Students
          </button>

          <div className="student-profile-actions">
            <button
              className="secondary"
              onClick={() => openEditForm(currentStudent)}
            >
              Edit Student
            </button>

            <button
              className="danger"
              onClick={() => deleteStudent(currentStudent)}
            >
              Delete
            </button>
          </div>
        </div>

        <div className="student-profile-card">
          <div>
            <h2>{currentStudent.name}</h2>
            <p>{currentStudent.phone}</p>
            <p>Parent: {currentStudent.parentPhone || "Not provided"}</p>
            <p>Batch: {getBatchName(currentStudent.batch)}</p>
            <p>Joined: {currentStudent.joinedDate || "—"}</p>
          </div>

          <div className="student-profile-status">
            <span className={currentStudent.isCompleted ? "completed" : "active"}>
              {currentStudent.isCompleted ? "Completed" : "Active"}
            </span>

            <span className={currentStudent.isPlaced ? "placed" : "not-placed"}>
              {currentStudent.isPlaced ? "Placed" : "Not placed"}
            </span>
          </div>
        </div>

        <div className="student-fee-summary">
          <div>
            <span>Total Fee</span>
            <strong>
              ₹{Number(currentStudent.totalFee || 0).toLocaleString("en-IN")}
            </strong>
          </div>

          <div>
            <span>Paid</span>
            <strong className="paid-text">
              ₹{paid.toLocaleString("en-IN")}
            </strong>
          </div>

          <div>
            <span>Pending</span>
            <strong className="pending-text">
              ₹{balance.toLocaleString("en-IN")}
            </strong>
          </div>
        </div>

        <div className="student-profile-actions status-actions">
          <button
            className="secondary"
            onClick={() => updateStudentStatus(currentStudent, "isCompleted")}
          >
            {currentStudent.isCompleted ? "Mark Active" : "Mark Completed"}
          </button>

          <button
            className="secondary"
            onClick={() => updateStudentStatus(currentStudent, "isPlaced")}
          >
            {currentStudent.isPlaced ? "Mark Not Placed" : "Mark Placed"}
          </button>
        </div>

        <div className="student-detail-grid">
          <div className="card student-detail-card">
            <div className="student-section-heading">
              <h3>Payment History</h3>
              <button onClick={openPaymentForm}>+ Add Payment</button>
            </div>

            {selectedPayments.length === 0 ? (
              <p className="empty">No payments recorded.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Mode</th>
                      <th>Receipt</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedPayments.map((payment) => (
                      <tr key={payment._id}>
                        <td>{payment.date}</td>
                        <td>
                          ₹{Number(payment.amount).toLocaleString("en-IN")}
                        </td>
                        <td>{payment.mode}</td>
                        <td>{payment.receiptNumber || "—"}</td>
                        <td>
                          <button
                            className="danger small"
                            onClick={() => deletePayment(payment)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card student-detail-card">
            <h3>Attendance History</h3>

            {selectedAttendance.length === 0 ? (
              <p className="empty">No attendance records found.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Batch</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedAttendance.map((item, index) => (
                      <tr key={`${item.date}-${index}`}>
                        <td>{item.date}</td>
                        <td>{getBatchName(item.batch)}</td>
                        <td>
                          <span className={item.present ? "present" : "absent"}>
                            {item.present ? "Present" : "Absent"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {error && <p className="error">{error}</p>}

        {showPaymentForm && (
          <Modal
            title="Add Payment"
            onClose={() => setShowPaymentForm(false)}
          >
            <form className="formgrid" onSubmit={savePayment}>
              <label className="field">
                Amount
                <input
                  type="number"
                  min="1"
                  max={balance}
                  required
                  value={paymentForm.amount}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      amount: e.target.value,
                    })
                  }
                />
              </label>

              <label className="field">
                Payment Date
                <input
                  type="date"
                  required
                  value={paymentForm.date}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      date: e.target.value,
                    })
                  }
                />
              </label>

              <label className="field">
                Payment Mode
                <select
                  value={paymentForm.mode}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      mode: e.target.value,
                    })
                  }
                >
                  <option>Cash</option>
                  <option>UPI</option>
                  <option>Card</option>
                  <option>Bank transfer</option>
                </select>
              </label>

              <label className="field">
                Receipt Number
                <input
                  value={paymentForm.receiptNumber}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      receiptNumber: e.target.value,
                    })
                  }
                />
              </label>

              <label className="field">
                Note
                <textarea
                  value={paymentForm.note}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      note: e.target.value,
                    })
                  }
                />
              </label>

              <div className="row">
                <button type="submit">Save Payment</button>

                <button
                  type="button"
                  className="secondary"
                  onClick={() => setShowPaymentForm(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </Modal>
        )}

        {showForm && (
          <Modal title="Edit Student" onClose={() => setShowForm(false)}>
            <form className="formgrid" onSubmit={saveStudent}>
              <label className="field">
                Student Name
                <input
                  required
                  value={form.name}
                  onChange={(e) => updateForm("name", e.target.value)}
                />
              </label>

              <label className="field">
                Student Phone
                <input
                  required
                  maxLength="10"
                  value={form.phone}
                  onChange={(e) =>
                    updateForm("phone", e.target.value.replace(/\D/g, ""))
                  }
                />
              </label>

              <label className="field">
                Parent Phone
                <input
                  maxLength="10"
                  value={form.parentPhone}
                  onChange={(e) =>
                    updateForm("parentPhone", e.target.value.replace(/\D/g, ""))
                  }
                />
              </label>

              <label className="field">
                Program
                <select
                  required
                  value={form.program}
                  onChange={(e) => {
                    updateForm("program", e.target.value);
                    updateForm("batch", "");
                  }}
                >
                  {programs.map((program) => {
                    const code = getProgramCode(program);

                    return (
                      <option key={program._id || code} value={code}>
                        {program.name || program.label || code}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label className="field">
                Batch
                <select
                  required
                  value={form.batch}
                  onChange={(e) => updateForm("batch", e.target.value)}
                >
                  <option value="">Select batch</option>

                  {availableBatches.map((batch) => (
                    <option key={batch._id} value={batch._id}>
                      {batch.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                Total Course Fee
                <input
                  type="number"
                  min="0"
                  required
                  value={form.totalFee}
                  onChange={(e) => updateForm("totalFee", e.target.value)}
                />
              </label>

              <label className="field">
                Next Payment Date
                <input
                  type="date"
                  value={form.nextDueDate}
                  onChange={(e) => updateForm("nextDueDate", e.target.value)}
                />
              </label>

              <div className="row">
                <button type="submit" disabled={saving}>
                  {saving ? "Updating..." : "Update Student"}
                </button>

                <button
                  type="button"
                  className="secondary"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </Modal>
        )}
      </section>
    );
  }

  // Student list page
  return (
    <section className="students-page">
      <div className="pagehead">
        <div>
          <h2>Students</h2>
          <p className="muted">{filteredStudents.length} students</p>
        </div>

        <button onClick={openAddForm}>+ Add Student</button>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="student-filters">
        <input
          type="search"
          placeholder="Search student name or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="active">Active Students</option>
          <option value="completed">Completed Students</option>
          <option value="all">All Students</option>
        </select>

        <select
          value={programFilter}
          onChange={(e) => setProgramFilter(e.target.value)}
        >
          <option value="all">All Programs</option>

          {programs.map((program) => {
            const code = getProgramCode(program);

            return (
              <option key={program._id || code} value={code}>
                {program.name || program.label || code}
              </option>
            );
          })}
        </select>
      </div>

      {loading ? (
        <p>Loading students...</p>
      ) : filteredStudents.length === 0 ? (
        <div className="card empty">No students found.</div>
      ) : (
        <div className="student-list">
          {filteredStudents.map((student) => {
            const paid = getPaidAmount(student._id);
            const balance = getBalance(student);

            return (
              <div
                className="card student-row"
                key={student._id}
                onClick={() => setSelectedStudent(student)}
              >
                <div className="student-row-main">
                  <div className="student-avatar">
                    {student.name?.charAt(0)?.toUpperCase()}
                  </div>

                  <div className="student-row-info">
                    <h3>{student.name}</h3>
                    <p>{student.phone}</p>
                    <p>{getBatchName(student.batch)}</p>
                  </div>
                </div>

                <div className="student-row-fees">
                  <span>
                    Total: ₹
                    {Number(student.totalFee || 0).toLocaleString("en-IN")}
                  </span>

                  <span className="paid-text">
                    Paid: ₹{paid.toLocaleString("en-IN")}
                  </span>

                  <strong className={balance > 0 ? "pending-text" : "paid-text"}>
                    Balance: ₹{balance.toLocaleString("en-IN")}
                  </strong>
                </div>

                <div className="student-row-status">
                  <span className={student.isCompleted ? "completed" : "active"}>
                    {student.isCompleted ? "Completed" : "Active"}
                  </span>

                  <span>{student.isPlaced ? "Placed" : ""}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <Modal
          title={editingStudent ? "Edit Student" : "Register Student"}
          onClose={() => setShowForm(false)}
        >
          <form className="formgrid" onSubmit={saveStudent}>
            <label className="field">
              Student Name
              <input
                required
                value={form.name}
                onChange={(e) => updateForm("name", e.target.value)}
                placeholder="Enter student name"
              />
            </label>

            <label className="field">
              Student Phone (10 digits)
              <input
                required
                maxLength="10"
                inputMode="numeric"
                value={form.phone}
                onChange={(e) =>
                  updateForm("phone", e.target.value.replace(/\D/g, ""))
                }
                placeholder="9876543210"
              />
            </label>

            <label className="field">
              Parent Phone (optional)
              <input
                maxLength="10"
                inputMode="numeric"
                value={form.parentPhone}
                onChange={(e) =>
                  updateForm("parentPhone", e.target.value.replace(/\D/g, ""))
                }
                placeholder="9876543210"
              />
            </label>

            <label className="field">
              Program
              <select
                required
                value={form.program}
                onChange={(e) => {
                  updateForm("program", e.target.value);
                  updateForm("batch", "");
                }}
              >
                <option value="">Select program</option>

                {programs.map((program) => {
                  const code = getProgramCode(program);

                  return (
                    <option key={program._id || code} value={code}>
                      {program.name || program.label || code}
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="field">
              Batch
              <select
                required
                value={form.batch}
                onChange={(e) => updateForm("batch", e.target.value)}
              >
                <option value="">Select active batch</option>

                {availableBatches.map((batch) => (
                  <option key={batch._id} value={batch._id}>
                    {batch.name}
                  </option>
                ))}
              </select>

              {availableBatches.length === 0 && (
                <small>No active batches available for this program.</small>
              )}
            </label>

            <label className="field">
              Total Course Fee
              <input
                type="number"
                min="0"
                required
                value={form.totalFee}
                onChange={(e) => updateForm("totalFee", e.target.value)}
              />
            </label>

            {!editingStudent && (
              <>
                <label className="field">
                  Amount Paid Now
                  <input
                    type="number"
                    min="0"
                    value={form.paid}
                    onChange={(e) => updateForm("paid", e.target.value)}
                  />
                </label>

                {Number(form.paid) > 0 && (
                  <label className="field">
                    Payment Mode
                    <select
                      value={form.mode}
                      onChange={(e) => updateForm("mode", e.target.value)}
                    >
                      <option>Cash</option>
                      <option>UPI</option>
                      <option>Card</option>
                      <option>Bank transfer</option>
                    </select>
                  </label>
                )}
              </>
            )}

            <label className="field">
              Next Payment Date
              <input
                type="date"
                min={today()}
                value={form.nextDueDate}
                onChange={(e) => updateForm("nextDueDate", e.target.value)}
              />
            </label>

            {!editingStudent && (
              <div className="student-form-balance">
                <span>Remaining after initial payment</span>

                <strong>
                  ₹
                  {Math.max(
                    0,
                    Number(form.totalFee || 0) - Number(form.paid || 0)
                  ).toLocaleString("en-IN")}
                </strong>
              </div>
            )}

            <div className="row">
              <button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingStudent
                    ? "Update Student"
                    : "Register Student"}
              </button>

              <button
                type="button"
                className="secondary"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Newly created student login credentials */}
      {createdCredentials && (
        <Modal
          title="Student Login Created"
          onClose={() => setCreatedCredentials(null)}
        >
          <div className="formgrid">
            <p>Student account created successfully.</p>

            <label className="field">
              Username
              <input readOnly value={createdCredentials.username} />
            </label>

            <label className="field">
              Initial Password
              <input readOnly value={createdCredentials.password} />
            </label>

            <p className="muted">
              Share these login details with the student. They will be asked
              to change their password after their first login.
            </p>

            <button type="button" onClick={copyCredentials}>
              Copy Login Details
            </button>

            <button
              type="button"
              className="secondary"
              onClick={() => setCreatedCredentials(null)}
            >
              Close
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
