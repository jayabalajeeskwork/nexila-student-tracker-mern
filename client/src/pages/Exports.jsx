
import { useEffect, useMemo, useState } from "react";
import api from "../api/http";
import * as XLSX from "xlsx";
import "./Exports.css";
const TABLES = [
  {
    name: "domains",
    columns: [
      ["id", "String", "Primary key"],
      ["name", "String", "Domain name"],
      ["code", "String", "Domain code"],
    ],
  },
  {
    name: "modules",
    columns: [
      ["id", "String", "Primary key"],
      ["domain_id", "String", "Foreign key → domains.id"],
      ["name", "String", "Module name"],
    ],
  },
  {
    name: "syllabus",
    columns: [
      ["id", "String", "Primary key"],
      ["module_id", "String", "Foreign key → modules.id"],
      ["topic", "String", "Syllabus topic"],
      ["classes_required", "Number", "Required classes"],
    ],
  },
  {
    name: "tutors",
    columns: [
      ["id", "String", "Primary key"],
      ["name", "String", "Tutor name"],
      ["phone", "String", "Phone number"],
    ],
  },
  {
    name: "tutor_domains",
    columns: [
      ["tutor_id", "String", "Foreign key → tutors.id"],
      ["domain_id", "String", "Foreign key → domains.id"],
    ],
  },
  {
    name: "batches",
    columns: [
      ["id", "String", "Primary key"],
      ["name", "String", "Batch name"],
      ["program", "String", "Program code"],
      ["domain_id", "String", "Foreign key → domains.id"],
      ["tutor_id", "String", "Foreign key → tutors.id"],
      ["schedule_type", "String", "weekday / weekend"],
      ["timing", "String", "Class timing"],
      ["start_date", "String", "Start date"],
      ["duration_days", "Number", "Duration in days"],
      ["status", "String", "Batch status"],
    ],
  },
  {
    name: "students",
    columns: [
      ["id", "String", "Primary key"],
      ["name", "String", "Student name"],
      ["phone", "String", "Phone number"],
      ["parent_phone", "String", "Parent phone"],
      ["batch_id", "String", "Foreign key → batches.id"],
      ["program", "String", "Program code"],
      ["total_fee", "Number", "Course fee"],
      ["joined_date", "String", "Joined date"],
      ["is_completed", "Boolean", "Completion status"],
      ["is_placed", "Boolean", "Placement status"],
    ],
  },
  {
    name: "attendance",
    columns: [
      ["id", "String", "Attendance record ID"],
      ["date", "String", "Attendance date"],
      ["batch_id", "String", "Foreign key → batches.id"],
      ["student_id", "String", "Foreign key → students.id"],
      ["present", "Boolean", "Present / absent"],
    ],
  },
  {
    name: "payments",
    columns: [
      ["id", "String", "Primary key"],
      ["student_id", "String", "Foreign key → students.id"],
      ["amount", "Number", "Payment amount"],
      ["date", "String", "Payment date"],
      ["mode", "String", "Payment mode"],
      ["receipt_number", "String", "Receipt number"],
      ["note", "String", "Payment note"],
    ],
  },
];

const CSV_TABLES = ["students", "attendance", "payments", "batches", "domains"];

const getId = (value) => {
  if (!value) return "";
  return String(value._id || value.id || value);
};

const getName = (value) => {
  if (!value) return "";
  if (typeof value === "object") return value.name || "";
  return String(value);
};

const escapeCsv = (value) =>
  `"${String(value ?? "").replace(/"/g, '""')}"`;

export default function Exports({ reset, role }) {
  const [sets, setSets] = useState({
    students: [],
    batches: [],
    tutors: [],
    domains: [],
    attendance: [],
    payments: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [which, setWhich] = useState("students");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        const names = [
          "students",
          "batches",
          "tutors",
          "domains",
          "attendance",
          "payments",
        ];

        const results = await Promise.all(
          names.map(async (name) => {
            const response = await api.get("/" + name);
            return [name, response.data];
          })
        );

        if (active) {
          setSets(Object.fromEntries(results));
          setError("");
        }
      } catch (err) {
        console.error("Export loading error:", err.response?.data || err);
        if (active) {
          setError(
            err.response?.data?.message || "Unable to load export data."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();

    return () => {
      active = false;
    };
  }, []);

  const data = useMemo(() => {
    const domains = sets.domains || [];
    const tutors = sets.tutors || [];
    const batches = sets.batches || [];
    const students = sets.students || [];
    const attendance = sets.attendance || [];
    const payments = sets.payments || [];

    const domainMap = new Map(
      domains.map((item) => [getId(item), item.name])
    );

    const tutorMap = new Map(
      tutors.map((item) => [getId(item), item.name])
    );

    const studentMap = new Map(
      students.map((item) => [getId(item), item.name])
    );

    const batchMap = new Map(
      batches.map((item) => [getId(item), item.name])
    );

    const moduleRows = [];
    const syllabusRows = [];

    domains.forEach((domain) => {
      (domain.modules || []).forEach((module) => {
        moduleRows.push({
          id: getId(module),
          domain_id: getId(domain),
          name: module.name || "",
        });

        (module.syllabus || []).forEach((topic) => {
          syllabusRows.push({
            id: getId(topic),
            module_id: getId(module),
            topic: topic.topic || "",
            classes_required: topic.classesRequired ?? 1,
          });
        });
      });
    });

    const tutorDomainRows = tutors.flatMap((tutor) =>
      (tutor.domains || []).map((domain) => ({
        tutor_id: getId(tutor),
        domain_id: getId(domain),
      }))
    );

    const batchRows = batches.map((batch) => ({
      id: getId(batch),
      name: batch.name || "",
      program: batch.program || "",
      domain_id: getId(batch.domain),
      tutor_id: getId(batch.tutor),
      schedule_type: batch.scheduleType || "",
      timing: batch.timing || "",
      start_date: batch.startDate || "",
      duration_days: batch.durationDays ?? "",
      status: batch.status || "",
    }));

    const studentRows = students.map((student) => ({
      id: getId(student),
      name: student.name || "",
      phone: student.phone || "",
      parent_phone: student.parentPhone || "",
      batch_id: getId(student.batch),
      program: student.program || "",
      total_fee: student.totalFee ?? 0,
      joined_date: student.joinedDate || "",
      is_completed: Boolean(student.isCompleted),
      is_placed: Boolean(student.isPlaced),
    }));

    const attendanceRows = attendance.flatMap((item) =>
      (item.records || []).map((record) => ({
        id: `${getId(item)}-${getId(record.student)}`,
        date: item.date || "",
        batch_id: getId(item.batch),
        student_id: getId(record.student),
        present: Boolean(record.present),
      }))
    );

    const paymentRows = payments.map((payment) => ({
      id: getId(payment),
      student_id: getId(payment.student),
      amount: payment.amount ?? 0,
      date: payment.date || "",
      mode: payment.mode || "",
      receipt_number: payment.receiptNumber || "",
      note: payment.note || "",
    }));

    return {
      domains: domains.map((domain) => ({
        id: getId(domain),
        name: domain.name || "",
        code: domain.code || "",
      })),
      modules: moduleRows,
      syllabus: syllabusRows,
      tutors: tutors.map((tutor) => ({
        id: getId(tutor),
        name: tutor.name || "",
        phone: tutor.phone || "",
      })),
      tutor_domains: tutorDomainRows,
      batches: batchRows,
      students: studentRows,
      attendance: attendanceRows,
      payments: paymentRows,
    };
  }, [sets]);

  const csvData = useMemo(() => {
    const students = sets.students || [];
    const batches = sets.batches || [];
    const domains = sets.domains || [];
    const tutors = sets.tutors || [];
    const attendance = sets.attendance || [];
    const payments = sets.payments || [];

    const studentName = (id) =>
      students.find((item) => getId(item) === getId(id))?.name || "";

    const batchName = (id) =>
      batches.find((item) => getId(item) === getId(id))?.name || "";

    const domainName = (id) =>
      domains.find((item) => getId(item) === getId(id))?.name || "";

    const tutorName = (id) =>
      tutors.find((item) => getId(item) === getId(id))?.name || "";

    const paidByStudent = {};
    payments.forEach((payment) => {
      const id = getId(payment.student);
      paidByStudent[id] = (paidByStudent[id] || 0) + Number(payment.amount || 0);
    });

    return {
      students: [
        [
          "Name",
          "Phone",
          "Parent phone",
          "Batch",
          "Total fee",
          "Paid",
          "Due",
        ],
        ...students.map((student) => {
          const paid = paidByStudent[getId(student)] || 0;
          const fee = Number(student.totalFee || 0);

          return [
            student.name,
            student.phone,
            student.parentPhone,
            getName(student.batch) || batchName(student.batch),
            fee,
            paid,
            fee - paid,
          ];
        }),
      ],

      attendance: [
        ["Date", "Batch", "Student", "Status"],
        ...attendance.flatMap((item) =>
          (item.records || []).map((record) => [
            item.date,
            getName(item.batch) || batchName(item.batch),
            getName(record.student) || studentName(record.student),
            record.present ? "Present" : "Absent",
          ])
        ),
      ],

      payments: [
        ["Date", "Student", "Amount", "Mode", "Receipt"],
        ...payments.map((payment) => [
          payment.date,
          getName(payment.student) || studentName(payment.student),
          payment.amount,
          payment.mode,
          payment.receiptNumber,
        ]),
      ],

      batches: [
        [
          "Name",
          "Program",
          "Domain",
          "Tutor",
          "Days",
          "Timing",
          "Start date",
          "Duration days",
          "Status",
        ],
        ...batches.map((batch) => [
          batch.name,
          batch.program,
          getName(batch.domain) || domainName(batch.domain),
          getName(batch.tutor) || tutorName(batch.tutor),
          batch.scheduleType === "weekday" ? "Mon-Fri" : "Sat-Sun",
          batch.timing,
          batch.startDate,
          batch.durationDays,
          batch.status,
        ]),
      ],

      domains: [
        ["Domain", "Module", "Syllabus topic", "Classes required"],
        ...domains.flatMap((domain) =>
          (domain.modules || []).flatMap((module) =>
            (module.syllabus || []).map((topic) => [
              domain.name,
              module.name,
              topic.topic,
              topic.classesRequired,
            ])
          )
        ),
      ],
    };
  }, [sets]);

  function downloadExcel() {
    try {
      const workbook = XLSX.utils.book_new();

      const schemaRows = [
        ["Table", "Column", "Type", "Key / notes"],
        ...TABLES.flatMap((table) =>
          table.columns.map((column) => [table.name, ...column])
        ),
      ];

      const schemaSheet = XLSX.utils.aoa_to_sheet(schemaRows);
      schemaSheet["!cols"] = [
        { wch: 18 },
        { wch: 22 },
        { wch: 15 },
        { wch: 35 },
      ];

      XLSX.utils.book_append_sheet(workbook, schemaSheet, "Schema");

      TABLES.forEach((table) => {
        const rows = data[table.name] || [];
        const headers = table.columns.map((column) => column[0]);

        const sheet = XLSX.utils.json_to_sheet(rows, {
          header: headers,
        });

        XLSX.utils.book_append_sheet(
          workbook,
          sheet,
          table.name.slice(0, 31)
        );
      });

      XLSX.writeFile(
        workbook,
        "student-tracker-database.xlsx"
      );
    } catch (err) {
      console.error("Excel export error:", err);
      setError("Could not create the Excel file.");
    }
  }

  const csvText = useMemo(() => {
    const rows = csvData[which] || [];
    return rows
      .map((row) => row.map(escapeCsv).join(","))
      .join("\n");
  }, [csvData, which]);

  async function copyCsv() {
    try {
      await navigator.clipboard.writeText(csvText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("CSV copy error:", err);
      setError("Clipboard access failed. Select the CSV text and copy it manually.");
    }
  }

  function resetData() {
    if (!reset) return;

    const confirmed = window.confirm(
      "Are you sure you want to reset the data to sample data?"
    );

    if (confirmed) reset();
  }

  if (loading) {
    return (
      <section>
        <h2>Export data</h2>
        <div className="card empty">Loading export data...</div>
      </section>
    );
  }

  return (
    <section className="export-page">
      <div className="pagehead">
        <div>
          <h2>Export data</h2>
          <p className="muted">
            Download and copy your Student Tracker database.
          </p>
        </div>
      </div>

      {error && <div className="export-error">{error}</div>}

      <div className="card export-card">
        <h3>Excel export</h3>

        <p className="muted">
          One workbook with a Schema sheet (tables, columns, types, keys)
          and a data sheet for each table. Login accounts are not included.
        </p>

        <button onClick={downloadExcel}>
          Download Excel (.xlsx)
        </button>

        <div className="export-counts">
          {TABLES.map((table, index) => (
            <span key={table.name}>
              <strong>{table.name}</strong> ({data[table.name]?.length || 0})
              {index !== TABLES.length - 1 && <span> · </span>}
            </span>
          ))}
        </div>
      </div>

      <div className="card export-card">
        <h3>Quick copy as CSV</h3>

        <p className="muted">
          Copy the CSV text and paste it into Excel or Google Sheets.
        </p>

        <div className="export-tabs">
          {CSV_TABLES.map((table) => (
            <button
              key={table}
              type="button"
              className={which === table ? "" : "secondary"}
              onClick={() => {
                setWhich(table);
                setCopied(false);
              }}
            >
              {table[0].toUpperCase() + table.slice(1)}
            </button>
          ))}
        </div>

        <textarea
          className="export-csv-text"
          value={csvText}
          readOnly
          onFocus={(event) => event.target.select()}
          rows={12}
        />

        <div className="row between export-actions">
          <button onClick={copyCsv}>
            {copied ? "Copied!" : "Copy CSV"}
          </button>

          {role === "superadmin" && reset && (
            <button
              className="danger"
              type="button"
              onClick={resetData}
            >
              Reset to sample data
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
