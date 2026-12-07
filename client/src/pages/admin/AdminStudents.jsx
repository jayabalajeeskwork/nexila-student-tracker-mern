import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import api from "../../api/http.js";
import Modal from "../../components/Modal.jsx";
import "./AdminStudents.css";
import { downloadFeeReceipt } from "../../utils/feeReceipt";
import FutureJoiners from "./FutureJoiners.jsx";

const today = () => new Date().toISOString().slice(0, 10);

const PROGRAM_NOT_ASSIGNED = "PROGRAM_NOT_ASSIGNED";
const BATCH_NOT_ASSIGNED = "BATCH_NOT_ASSIGNED";

const EMPTY_FORM = {
  name: "",
  phone: "",
  parentPhone: "",
  program: PROGRAM_NOT_ASSIGNED,
  batch: BATCH_NOT_ASSIGNED,
  totalFee: "",
  paid: "",
  mode: "Cash",
  nextDueDate: "",
};

const EMPTY_PAYMENT = {
  amount: "",
  date: today(),
  mode: "Cash",
  receiptNumber: "",
  note: "",
};

const getId = (value) =>
  typeof value === "object" && value !== null ? value._id : value;

const getProgramCode = (program) =>
  typeof program === "object" && program !== null
    ? program.code || program.value || program.name || ""
    : program || "";

const money = (value) => Number(value || 0).toLocaleString("en-IN");

function isFutureJoiner(student) {
  const program = getProgramCode(student?.program);
  const batch = getId(student?.batch);

  return program === PROGRAM_NOT_ASSIGNED && !batch;
}

function getBatchSchedule(batch) {
  if (!batch) return "Schedule not available";

  const days = batch.scheduleType === "weekend" ? "Sat–Sun" : "Mon–Fri";

  return `${days} · ${batch.timing || "Timing not set"}`;
}

function formatStartDate(date) {
  if (!date) return "Not available";

  const parsedDate = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) {
    return date;
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AdminStudents() {
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [domains, setDomains] = useState([]);
  const [payments, setPayments] = useState([]);
  const [attendance, setAttendance] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [programFilter, setProgramFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [createdCredentials, setCreatedCredentials] = useState(null);

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedModule, setSelectedModule] = useState(null);

  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentForm, setPaymentForm] = useState(EMPTY_PAYMENT);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const requestedStudentId = searchParams.get("student");
  const fromBatchId = searchParams.get("fromBatch");

  const [nexilaID, setNexilaID] = useState("");
  const [fetchingCRM, setFetchingCRM] = useState(false);

  const fetchCRMStudent = async () => {
    if (!nexilaID.trim()) {
      alert("Please enter Nexila ID");
      return;
    }

    try {
      setFetchingCRM(true);

      const { data } = await axios.get(
        "https://crm.nexilatechnologies.com/api/students/crmallstudents",
      );

      const student = data.students.find(
        (item) =>
          item.nexilaID?.toLowerCase() === nexilaID.trim().toLowerCase(),
      );

      if (!student) {
        alert("Nexila ID not found");
        return;
      }

      updateForm("name", student.name || "");
      updateForm("phone", student.phone || "");
      updateForm("totalFee", String(student.fees ?? 0));
      updateForm("paid", String(student.feepaid ?? 0));

      alert("Student details fetched successfully!");
    } catch (error) {
      console.error("CRM fetch error:", error);
      alert("Unable to connect to CRM API");
    } finally {
      setFetchingCRM(false);
    }
  };

  // --------------------------------------------------
  // LOAD DATA
  // --------------------------------------------------

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [
        studentRes,
        batchRes,
        programRes,
        domainRes,
        paymentRes,
        attendanceRes,
      ] = await Promise.all([
        api.get("/students"),
        api.get("/batches"),
        api.get("/programs"),
        api.get("/domains"),
        api.get("/payments"),
        api.get("/attendance"),
      ]);

      setStudents(Array.isArray(studentRes.data) ? studentRes.data : []);
      setBatches(Array.isArray(batchRes.data) ? batchRes.data : []);
      setPrograms(Array.isArray(programRes.data) ? programRes.data : []);
      setDomains(Array.isArray(domainRes.data) ? domainRes.data : []);
      setPayments(Array.isArray(paymentRes.data) ? paymentRes.data : []);
      setAttendance(
        Array.isArray(attendanceRes.data) ? attendanceRes.data : [],
      );
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load student data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!requestedStudentId || students.length === 0) return;

    const student = students.find(
      (s) => String(s._id) === String(requestedStudentId),
    );

    if (student) {
      setSelectedStudent(student);
      setSelectedModule(null);
    }
  }, [requestedStudentId, students]);

  // --------------------------------------------------
  // STUDENT, BATCH AND DOMAIN HELPERS
  // --------------------------------------------------

  function getStudentBatch(student) {
    const batchId = getId(student?.batch);

    return (
      batches.find((batch) => String(batch._id) === String(batchId)) ||
      (typeof student?.batch === "object" ? student.batch : null)
    );
  }

  function getStudentDomain(student) {
    const batch = getStudentBatch(student);
    const domainId = getId(batch?.domain);

    return (
      domains.find((domain) => String(domain._id) === String(domainId)) ||
      (typeof batch?.domain === "object" ? batch.domain : null)
    );
  }

  function getStudentTutor(student) {
    const batch = getStudentBatch(student);

    if (!batch?.tutor) return null;

    if (typeof batch.tutor === "object") {
      return batch.tutor;
    }

    return null;
  }

  function getStudentModules(student) {
    return getStudentDomain(student)?.modules || [];
  }

  function getTotalRequiredClasses(student) {
    return getStudentModules(student).reduce(
      (total, module) =>
        total +
        (module.syllabus || []).reduce(
          (sum, topic) => sum + Number(topic.classesRequired || 0),
          0,
        ),
      0,
    );
  }

  function getCompletedModuleCount(student) {
    return (student.completedModules || []).length;
  }

  function isModuleCompleted(student, moduleId) {
    return (student.completedModules || []).some(
      (id) => String(getId(id)) === String(moduleId),
    );
  }

  function getModuleTotalClasses(module) {
    return (module.syllabus || []).reduce(
      (total, topic) => total + Number(topic.classesRequired || 0),
      0,
    );
  }

  // --------------------------------------------------
  // FILTERS
  // --------------------------------------------------

  const activeBatches = useMemo(
    () => batches.filter((batch) => batch.status === "active"),
    [batches],
  );

  const availableBatches = useMemo(
    () =>
      form.program === PROGRAM_NOT_ASSIGNED
        ? []
        : activeBatches.filter(
            (batch) => getProgramCode(batch.program) === form.program,
          ),
    [activeBatches, form.program],
  );

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        (student.name || "").toLowerCase().includes(searchText) ||
        (student.phone || "").includes(searchText);

      const futureJoiner = isFutureJoiner(student);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "future"
          ? futureJoiner
          : statusFilter === "completed"
            ? student.isCompleted
            : !student.isCompleted && !futureJoiner);

      // Future Joiners have no assigned program, so the program filter
      // should not hide them when their tab is selected.
      const matchesProgram =
        statusFilter === "future" ||
        programFilter === "all" ||
        getProgramCode(student.program) === programFilter;

      return matchesSearch && matchesStatus && matchesProgram;
    });
  }, [students, search, statusFilter, programFilter]);

  // --------------------------------------------------
  // PAYMENT HELPERS
  // --------------------------------------------------

  function getStudentPayments(studentId) {
    return payments.filter(
      (payment) => String(getId(payment.student)) === String(studentId),
    );
  }

  function getPaidAmount(studentId) {
    return getStudentPayments(studentId).reduce(
      (total, payment) => total + Number(payment.amount || 0),
      0,
    );
  }

  function getBalance(student) {
    return Math.max(
      0,
      Number(student?.totalFee || 0) - getPaidAmount(student?._id),
    );
  }

  // --------------------------------------------------
  // ATTENDANCE HELPERS
  // --------------------------------------------------

  function getStudentAttendance(studentId) {
    const result = [];

    attendance.forEach((entry) => {
      (entry.records || []).forEach((record) => {
        if (String(getId(record.student)) === String(studentId)) {
          result.push({
            date: entry.date,
            batch: entry.batch,
            present: record.present,
          });
        }
      });
    });

    return result.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }

  function getAttendedCount(studentId) {
    return getStudentAttendance(studentId).filter(
      (item) => item.present === true,
    ).length;
  }

  // --------------------------------------------------
  // FORM HELPERS
  // --------------------------------------------------

  function updateForm(name, value) {
    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function openAddForm() {
    setEditingStudent(null);
    setForm({ ...EMPTY_FORM });
    setNexilaID("");
    setError("");
    setShowForm(true);
  }

  function openEditForm(student) {
    setEditingStudent(student);

    setForm({
      name: student.name || "",
      phone: student.phone || "",
      parentPhone: student.parentPhone || "",
      program: getProgramCode(student.program) || PROGRAM_NOT_ASSIGNED,
      batch: getId(student.batch) || BATCH_NOT_ASSIGNED,
      totalFee: student.totalFee ?? "",
      paid: "",
      mode: "Cash",
      nextDueDate: student.nextDueDate || "",
    });

    setError("");
    setShowForm(true);
  }

  // --------------------------------------------------
  // SAVE STUDENT
  // --------------------------------------------------

  async function saveStudent(e) {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) {
      setError("Enter student name");
      return;
    }

    if (!/^\d{10}$/.test(form.phone)) {
      setError("Enter a valid 10-digit student phone number");
      return;
    }

    if (form.parentPhone && !/^\d{10}$/.test(form.parentPhone)) {
      setError("Enter a valid 10-digit parent phone number");
      return;
    }

    const hasUnassignedProgram = form.program === PROGRAM_NOT_ASSIGNED;

    const hasUnassignedBatch = !form.batch || form.batch === BATCH_NOT_ASSIGNED;

    if (hasUnassignedProgram !== hasUnassignedBatch) {
      setError(
        "Please assign both program and batch, or leave both unassigned.",
      );
      return;
    }

    const futureJoiner = hasUnassignedProgram && hasUnassignedBatch;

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
      program: futureJoiner ? PROGRAM_NOT_ASSIGNED : form.program,
      // batch is an ObjectId reference in MongoDB.
      // Send null instead of the frontend sentinel string.
      batch: futureJoiner ? null : form.batch,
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

        const refreshed = await api.get("/students");
        const updated = refreshed.data.find(
          (item) => item._id === editingStudent._id,
        );

        setSelectedStudent(updated || null);
      } else {
        const { data } = await api.post("/students", {
          ...payload,
          joinedDate: today(),
        });

        const studentId = data.student?._id;

        if (!studentId) {
          throw new Error(
            "Student was created, but the server did not return the student ID.",
          );
        }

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

        if (data.credentials) {
          setCreatedCredentials(data.credentials);
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Unable to save student",
      );
    } finally {
      setSaving(false);
    }
  }



async function bulkAssignStudents(studentIds, program, batch) {
  setError("");

  if (!studentIds.length || !program || !batch) {
    setError("Select students, program and batch.");
    return {
      successIds: [],
      failedCount: studentIds.length,
    };
  }

  setBulkSaving(true);

  try {
    const results = await Promise.allSettled(
      studentIds.map((studentId) =>
        api.put(`/students/${studentId}`, {
          program,
          batch,
        }),
      ),
    );

    const successIds = [];
    let failedCount = 0;

    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        successIds.push(studentIds[index]);
      } else {
        failedCount++;
        console.error(
          `Unable to assign student ${studentIds[index]}:`,
          result.reason,
        );
      }
    });

    // Refresh the student list after updating.
    const { data } = await api.get("/students");

    setStudents(Array.isArray(data) ? data : []);

    if (failedCount > 0) {
      setError(
        `${successIds.length} students assigned successfully. ${failedCount} students could not be assigned.`,
      );
    } else {
      setError("");
    }

    return {
      successIds,
      failedCount,
    };
  } catch (err) {
    setError(
      err.response?.data?.message ||
        "Unable to refresh students after bulk assignment.",
    );

    return {
      successIds: [],
      failedCount: studentIds.length,
    };
  } finally {
    setBulkSaving(false);
  }
}


  // --------------------------------------------------
  // COPY LOGIN DETAILS
  // --------------------------------------------------

  async function copyCredentials() {
    if (!createdCredentials) return;

    const text =
      `Username: ${createdCredentials.username}\n` +
      `Password: ${createdCredentials.password}`;

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setError("Unable to copy credentials. Please copy them manually.");
    }
  }

  // --------------------------------------------------
  // DELETE STUDENT
  // --------------------------------------------------

  async function deleteStudent(student) {
    const confirmed = window.confirm(
      `Remove ${student.name}? Their payment and attendance records may remain.`,
    );

    if (!confirmed) return;

    try {
      await api.delete(`/students/${student._id}`);

      setSelectedStudent(null);
      setSelectedModule(null);

      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to remove student");
    }
  }

  // --------------------------------------------------
  // COURSE COMPLETION
  // --------------------------------------------------

  async function updateStudentStatus(student, field) {
    try {
      setError("");

      await api.put(`/students/${student._id}`, {
        [field]: !student[field],
      });

      await loadData();

      const refreshed = await api.get("/students");
      const updated = refreshed.data.find((item) => item._id === student._id);

      setSelectedStudent(updated || null);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update student");
    }
  }

  async function toggleModuleCompleted(student, module) {
    const currentCompleted = student.completedModules || [];
    const alreadyCompleted = isModuleCompleted(student, module._id);

    const updatedModules = alreadyCompleted
      ? currentCompleted.filter(
          (id) => String(getId(id)) !== String(module._id),
        )
      : [...currentCompleted, module._id];

    try {
      setError("");

      await api.put(`/students/${student._id}`, {
        completedModules: updatedModules,
      });

      await loadData();

      const refreshed = await api.get("/students");
      const updated = refreshed.data.find((item) => item._id === student._id);

      setSelectedStudent(updated || null);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update module completion",
      );
    }
  }

  // --------------------------------------------------
  // PAYMENT FORM
  // --------------------------------------------------

  function openPaymentForm() {
    setPaymentForm(EMPTY_PAYMENT);
    setError("");
    setShowPaymentForm(true);
  }

  async function savePayment(e) {
    e.preventDefault();
    setError("");

    if (!selectedStudent) return;

    const amount = Number(paymentForm.amount);
    const balance = getBalance(selectedStudent);

    if (!amount || amount <= 0) {
      setError("Enter a valid payment amount");
      return;
    }

    if (amount > balance) {
      setError(
        `Payment cannot exceed the pending balance of ₹${money(balance)}`,
      );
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

  // --------------------------------------------------
  // SELECTED STUDENT DATA
  // --------------------------------------------------

  const currentStudent = selectedStudent
    ? students.find((item) => item._id === selectedStudent._id) ||
      selectedStudent
    : null;

  const selectedPayments = currentStudent
    ? getStudentPayments(currentStudent._id)
    : [];

  const selectedAttendance = currentStudent
    ? getStudentAttendance(currentStudent._id)
    : [];

  // --------------------------------------------------
  // MODULE DETAIL PAGE
  // --------------------------------------------------

  if (currentStudent && selectedModule) {
    const domain = getStudentDomain(currentStudent);
    const modules = getStudentModules(currentStudent);
    const completedCount = getCompletedModuleCount(currentStudent);

    return (
      <section className="students-page">
        <button
          className="secondary student-back-button"
          onClick={() => setSelectedModule(false)}
        >
          ‹ {currentStudent.name}
        </button>

        <div className="pagehead student-module-header">
          <div>
            <h2>{domain?.name || "Course modules"}</h2>
            <p className="muted">
              {completedCount} of {modules.length} modules completed
            </p>
          </div>
        </div>

        {error && <p className="error">{error}</p>}

        {modules.length === 0 ? (
          <div className="card empty">
            No modules have been added to this domain.
          </div>
        ) : (
          <div className="student-module-list">
            {modules.map((module) => {
              const completed = isModuleCompleted(currentStudent, module._id);
              const topics = module.syllabus || [];
              const totalClasses = getModuleTotalClasses(module);

              return (
                <div className="card student-module-card" key={module._id}>
                  <div className="student-section-heading">
                    <div>
                      <h3>{module.name}</h3>
                      <p className="muted">
                        {topics.length}{" "}
                        {topics.length === 1 ? "topic" : "topics"} ·{" "}
                        {totalClasses} classes
                      </p>
                    </div>

                    <span className={completed ? "completed" : "not-completed"}>
                      {completed ? "Completed" : "Not completed"}
                    </span>
                  </div>

                  <div className="module-topics">
                    {topics.length === 0 ? (
                      <p className="muted">No topics added.</p>
                    ) : (
                      topics.map((topic) => (
                        <div className="module-topic" key={topic._id}>
                          {topic.topic} ({Number(topic.classesRequired || 0)})
                        </div>
                      ))
                    )}
                  </div>

                  <button
                    className={completed ? "secondary" : ""}
                    onClick={() =>
                      toggleModuleCompleted(currentStudent, module)
                    }
                  >
                    {completed ? "Mark not completed" : "Mark completed"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // --------------------------------------------------
  // STUDENT PROFILE PAGE
  // --------------------------------------------------

  if (currentStudent) {
    const batch = getStudentBatch(currentStudent);
    const domain = getStudentDomain(currentStudent);
    const tutor = getStudentTutor(currentStudent);

    const modules = getStudentModules(currentStudent);
    const completedModules = getCompletedModuleCount(currentStudent);
    const totalRequiredClasses = getTotalRequiredClasses(currentStudent);
    const attendedClasses = getAttendedCount(currentStudent._id);
    const totalMarkedClasses = selectedAttendance.length;

    const paid = getPaidAmount(currentStudent._id);
    const balance = getBalance(currentStudent);

    const modulePercentage = modules.length
      ? Math.round((completedModules / modules.length) * 100)
      : 0;

    const parentWhatsApp = currentStudent.parentPhone
      ? `https://wa.me/91${currentStudent.parentPhone}?text=${encodeURIComponent(
          `Hello, this is an update about ${currentStudent.name}.`,
        )}`
      : "";

    const scheduleText = getBatchSchedule(batch);
    const batchStartDate = formatStartDate(batch?.startDate);

    return (
      <section className="students-page">
        <div className="student-profile-header">
          <button
            className="secondary"
            onClick={() => {
              if (fromBatchId) {
                navigate(`/batches?batch=${fromBatchId}`);
              } else {
                setSelectedStudent(null);
                setSelectedModule(null);
                setError("");
              }
            }}
          >
            ‹ Back
          </button>

          <div className="student-profile-actions">
            <button
              className="secondary"
              onClick={() => openEditForm(currentStudent)}
            >
              Edit student
            </button>

            <button
              className="danger"
              onClick={() => deleteStudent(currentStudent)}
            >
              Remove student
            </button>
          </div>
        </div>

        <div className="card student-profile-card">
          <div>
            <h2>{currentStudent.name}</h2>

            <p className="muted">
              {getProgramCode(currentStudent.program) || "Program not assigned"}{" "}
              · {domain?.name || "No domain"} · {batch?.name || "No batch"}
            </p>

            <p>
              <strong>Tutor:</strong> {tutor?.name || "Not assigned"}
            </p>

            <p>
              <strong>Schedule:</strong> {scheduleText}
            </p>

            <p>
              <strong>Batch started:</strong> {batchStartDate}
            </p>

            <p>
              <strong>Phone:</strong> {currentStudent.phone || "Not provided"}
              {" · "}
              <strong>Parent:</strong>{" "}
              {currentStudent.parentPhone || "Not provided"}
            </p>

            <div className="student-contact-actions">
              {currentStudent.phone && (
                <a
                  className="student-contact-link"
                  href={`tel:${currentStudent.phone}`}
                >
                  Call student
                </a>
              )}

              {currentStudent.parentPhone && (
                <a
                  className="student-contact-link"
                  href={`tel:${currentStudent.parentPhone}`}
                >
                  Call parent
                </a>
              )}

              {parentWhatsApp && (
                <a
                  className="student-contact-link whatsapp-link"
                  href={parentWhatsApp}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp parent
                </a>
              )}
            </div>
          </div>

          <div className="student-profile-status">
            <span
              className={currentStudent.isCompleted ? "completed" : "active"}
            >
              {currentStudent.isCompleted ? "Course completed" : "Active"}
            </span>

            {currentStudent.isPlaced && <span className="placed">Placed</span>}
          </div>
        </div>

        {error && <p className="error">{error}</p>}

        <div
          className="card student-course-progress"
          onClick={() => setSelectedModule(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              setSelectedModule(true);
            }
          }}
        >
          <div className="student-section-heading">
            <div>
              <h3>Course progress</h3>
              <p className="muted">
                Modules {completedModules} of {modules.length}
              </p>
            </div>

            <strong className="student-arrow">›</strong>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${modulePercentage}%` }}
            />
          </div>

          <p className="muted">
            {attendedClasses} of {totalRequiredClasses} classes attended ·{" "}
            {modulePercentage}%
          </p>
        </div>

        <div className="card student-attendance-card">
          <div className="student-section-heading">
            <h3>Attendance</h3>
            <span className="muted">
              {attendedClasses} of {totalMarkedClasses} marked classes attended
            </span>
          </div>

          <p className="attendance-summary">
            {attendedClasses} of {totalMarkedClasses} marked classes attended
          </p>

          {selectedAttendance.length === 0 ? (
            <p className="empty">No attendance records found.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {selectedAttendance.map((item, index) => (
                    <tr key={`${item.date}-${index}`}>
                      <td>{item.date}</td>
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

        <div className="student-profile-actions status-actions">
          <button
            className="secondary"
            onClick={() => updateStudentStatus(currentStudent, "isCompleted")}
          >
            {currentStudent.isCompleted
              ? "Mark course active"
              : "Mark course completed"}
          </button>

          <button
            className="secondary"
            onClick={() => openEditForm(currentStudent)}
          >
            Edit student
          </button>
        </div>

        <div className="card student-fees-card">
          <div className="student-section-heading">
            <h3>Fees</h3>
            <button onClick={openPaymentForm}>+ Add</button>
          </div>

          <p className="fee-summary">
            ₹{money(paid)} paid of ₹{money(currentStudent.totalFee)} · ₹
            {money(balance)} due
          </p>

          <div className="student-fee-summary">
            <div>
              <span>Total fee</span>
              <strong>₹{money(currentStudent.totalFee)}</strong>
            </div>

            <div>
              <span>Paid</span>
              <strong className="paid-text">₹{money(paid)}</strong>
            </div>

            <div>
              <span>Due</span>
              <strong className="pending-text">₹{money(balance)}</strong>
            </div>
          </div>

          <h3 className="payment-history-title">Payment history</h3>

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
                      <td>₹{money(payment.amount)}</td>
                      <td>{payment.mode}</td>
                      <td>
                        <div className="student-receipt-actions">
                          <button
                            type="button"
                            className="secondary small"
                            onClick={() =>
                              downloadFeeReceipt(
                                {
                                  ...currentStudent,
                                  batch,
                                  program: getProgramCode(
                                    currentStudent.program,
                                  ),
                                },
                                payment,
                                selectedPayments,
                              )
                            }
                          >
                            Download Receipt
                          </button>
                        </div>
                      </td>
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

        {/* ADD PAYMENT MODAL */}

        {showPaymentForm && (
          <Modal title="Add Payment" onClose={() => setShowPaymentForm(false)}>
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
                Payment date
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
                Payment mode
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
                Receipt number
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
                <button type="submit">Save payment</button>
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

        {/* EDIT STUDENT MODAL */}

        {showForm && (
          <Modal title="Edit Student" onClose={() => setShowForm(false)}>
            <form className="formgrid" onSubmit={saveStudent}>
              <StudentFields
                form={form}
                updateForm={updateForm}
                programs={programs}
                availableBatches={availableBatches}
                editing
              />

              <label className="field">
                Next payment date
                <input
                  type="date"
                  value={form.nextDueDate}
                  onChange={(e) => updateForm("nextDueDate", e.target.value)}
                />
              </label>

              <div className="row">
                <button type="submit" disabled={saving}>
                  {saving ? "Updating..." : "Update student"}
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

  // --------------------------------------------------
  // STUDENTS LIST PAGE
  // --------------------------------------------------

  return (
    <section className="students-page">
      <div className="pagehead">
        <div>
          <h2>Students ({filteredStudents.length})</h2>
        </div>

        <button onClick={openAddForm}>+ Add</button>
      </div>

      {error && <p className="error">{error}</p>}

      <input
        className="student-search"
        type="search"
        placeholder="Search by student name or phone..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="student-filter-row">
        <div className="student-segment">
          {[
            ["future", "Future Joiners"],
            ["active", "Active"],
            ["completed", "Completed"],
            ["all", "All"],
          ].map(([value, label]) => (
            <button
              key={value}
              className={statusFilter === value ? "selected" : "secondary"}
              onClick={() => setStatusFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          value={programFilter}
          onChange={(e) => setProgramFilter(e.target.value)}
        >
          <option value="all">All program types</option>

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
        <p className="empty">Loading students...</p>
      ) : filteredStudents.length === 0 ? (
        <div className="card empty">No students to show.</div>
      ) : statusFilter === "future" ? (
        <FutureJoiners
  students={filteredStudents}
  programs={programs}
  batches={activeBatches}
  saving={bulkSaving}
  onBulkAssign={bulkAssignStudents}
  onSelectStudent={(student) => {
    setSelectedStudent(student);
    setSelectedModule(null);
    setError("");
  }}
/>
      ) : (
        <div className="student-list">
          {filteredStudents.map((student) => {
            const batch = getStudentBatch(student);
            const domain = getStudentDomain(student);
            const tutor = getStudentTutor(student);

            const totalClasses = getTotalRequiredClasses(student);
            const attended = getAttendedCount(student._id);

            return (
              <button
                type="button"
                className="card student-row"
                key={student._id}
                onClick={() => {
                  setSelectedStudent(student);
                  setSelectedModule(false);
                  setError("");
                }}
              >
                <div className="student-row-info">
                  <h3>{student.name}</h3>

                  <p>
                    {getProgramCode(student.program)} ·{" "}
                    {domain?.name || "No domain"} · {batch?.name || "No batch"}
                  </p>

                  <p>
                    <strong>Tutor:</strong> {tutor?.name || "Not assigned"}
                  </p>

                  <p>
                    <strong>Schedule:</strong> {getBatchSchedule(batch)}
                  </p>

                  <p>
                    <strong>Batch started:</strong>{" "}
                    {formatStartDate(batch?.startDate)}
                  </p>

                  <p className="muted">
                    {attended} of {totalClasses} classes attended
                  </p>
                </div>

                <span className="student-arrow">›</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ADD / EDIT STUDENT MODAL */}

      {showForm && (
        <Modal
          title={editingStudent ? "Edit Student" : "Register Student"}
          onClose={() => setShowForm(false)}
        >
          {!editingStudent && (
            <div className="crm-fetch-section">
              <label className="field">
                Nexila ID
                <input
                  type="text"
                  placeholder="Example: NT26127"
                  value={nexilaID}
                  onChange={(e) => setNexilaID(e.target.value)}
                />
              </label>

              <button
                type="button"
                onClick={fetchCRMStudent}
                disabled={fetchingCRM}
              >
                {fetchingCRM ? "Fetching..." : "Fetch CRM Student"}
              </button>
            </div>
          )}

          <form className="formgrid" onSubmit={saveStudent}>
            <StudentFields
              form={form}
              updateForm={updateForm}
              programs={programs}
              availableBatches={availableBatches}
              editing={!!editingStudent}
            />

            {!editingStudent && (
              <>
                <label className="field">
                  Amount paid now
                  <input
                    type="number"
                    min="0"
                    value={form.paid}
                    onChange={(e) => updateForm("paid", e.target.value)}
                  />
                </label>

                {Number(form.paid) > 0 && (
                  <label className="field">
                    Payment mode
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

                <div className="student-form-balance">
                  <span>Remaining after initial payment</span>
                  <strong>
                    ₹
                    {money(
                      Math.max(
                        0,
                        Number(form.totalFee || 0) - Number(form.paid || 0),
                      ),
                    )}
                  </strong>
                </div>
              </>
            )}

            <label className="field">
              Next payment date
              <input
                type="date"
                value={form.nextDueDate}
                onChange={(e) => updateForm("nextDueDate", e.target.value)}
              />
            </label>

            <div className="row">
              <button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingStudent
                    ? "Update student"
                    : "Register student"}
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

      {/* NEW STUDENT LOGIN DETAILS */}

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
              Initial password
              <input readOnly value={createdCredentials.password} />
            </label>

            <p className="muted">
              Share these login details with the student. They will be asked to
              change their password after their first login.
            </p>

            <button type="button" onClick={copyCredentials}>
              Copy login details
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

// --------------------------------------------------
// REUSABLE STUDENT FORM FIELDS
// --------------------------------------------------

function StudentFields({
  form,
  updateForm,
  programs,
  availableBatches,
  editing,
}) {
  const programNotAssigned = form.program === PROGRAM_NOT_ASSIGNED;

  return (
    <>
      <label className="field">
        Student name
        <input
          required
          value={form.name}
          onChange={(e) => updateForm("name", e.target.value)}
          placeholder="Enter student name"
        />
      </label>

      <label className="field">
        Student phone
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
        Parent phone
        <input
          maxLength="10"
          inputMode="numeric"
          value={form.parentPhone}
          onChange={(e) =>
            updateForm("parentPhone", e.target.value.replace(/\D/g, ""))
          }
          placeholder="Optional"
        />
      </label>

      <label className="field">
        Program
        <select
          value={form.program || PROGRAM_NOT_ASSIGNED}
          onChange={(e) => {
            const selectedProgram = e.target.value;

            updateForm("program", selectedProgram);
            updateForm(
              "batch",
              selectedProgram === PROGRAM_NOT_ASSIGNED
                ? BATCH_NOT_ASSIGNED
                : "",
            );
          }}
        >
          <option value={PROGRAM_NOT_ASSIGNED}>Select program</option>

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
          required={!programNotAssigned}
          disabled={programNotAssigned}
          value={form.batch || ""}
          onChange={(e) => updateForm("batch", e.target.value)}
        >
          {programNotAssigned ? (
            <option value={BATCH_NOT_ASSIGNED}>Batch not assigned</option>
          ) : (
            <option value="">Select active batch</option>
          )}

          {availableBatches.map((batch) => (
            <option key={batch._id} value={batch._id}>
              {batch.name}
            </option>
          ))}
        </select>
        {!programNotAssigned && availableBatches.length === 0 && (
          <small>No active batches available for this program.</small>
        )}
      </label>

      <label className="field">
        Total course fee
        <input
          type="number"
          min="0"
          required
          value={form.totalFee}
          onChange={(e) => updateForm("totalFee", e.target.value)}
        />
      </label>

      {editing && (
        <p className="muted">
          Existing payment records are not changed when editing a student.
        </p>
      )}
    </>
  );
}
