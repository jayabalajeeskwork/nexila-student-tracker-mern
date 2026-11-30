
import Student from "../models/Student.js";
import Batch from "../models/Batch.js";
import Tutor from "../models/Tutor.js";
import Domain from "../models/Domain.js";
import Program from "../models/Program.js";
import Payment from "../models/Payment.js";
import Attendance from "../models/Attendance.js";

function dateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getMonthRange(date, offset = 0) {
  const start = new Date(date.getFullYear(), date.getMonth() + offset, 1);
  const end = new Date(date.getFullYear(), date.getMonth() + offset + 1, 0);

  return {
    from: dateString(start),
    to: dateString(end),
  };
}

function getYearRange(date, offset = 0) {
  const year = date.getFullYear() + offset;

  return {
    from: `${year}-01-01`,
    to: `${year}-12-31`,
  };
}
function getWeekRange(date, offset = 0) {
  const start = new Date(date);
  const day = start.getDay();

  // Monday is the first day of the week
  start.setDate(
    start.getDate() - (day === 0 ? 6 : day - 1) + offset * 7
  );

  const end = new Date(start);
  end.setDate(end.getDate() + 6);

  return {
    from: dateString(start),
    to: dateString(end),
  };
}

function getQuarterRange(date, offset = 0) {
  const year = date.getFullYear();
  const month = date.getMonth();

  const quarterStartMonth = Math.floor(month / 3) * 3;

  const start = new Date(
    year,
    quarterStartMonth + offset * 3,
    1
  );

  const end = new Date(
    year,
    quarterStartMonth + (offset + 1) * 3,
    0
  );

  return {
    from: dateString(start),
    to: dateString(end),
  };
}

function inRange(value, from, to) {
  return Boolean(value && value >= from && value <= to);
}

function addDays(value, days) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + days);
  return dateString(date);
}

function sum(values) {
  return values.reduce((total, value) => total + Number(value || 0), 0);
}

function groupBy(items, getKey, getValue = () => 1) {
  const result = {};

  items.forEach((item) => {
    const key = getKey(item) || "Not recorded";
    result[key] = (result[key] || 0) + getValue(item);
  });

  return Object.entries(result).map(([name, value]) => ({
    name,
    value,
  }));
}

function periodMetrics(students, payments, attendance, from, to) {
  const periodStudents = students.filter((student) =>
    inRange(student.joinedDate, from, to)
  );

  const periodStudentIds = new Set(
    periodStudents.map((student) => String(student._id))
  );

  const periodPayments = payments.filter((payment) =>
    inRange(payment.date, from, to)
  );

  const cohortPayments = periodPayments.filter((payment) =>
    periodStudentIds.has(String(payment.student?._id || payment.student))
  );

  const revenueBooked = sum(
    periodStudents.map((student) => student.totalFee)
  );

  const cohortCollected = sum(
    cohortPayments.map((payment) => payment.amount)
  );

  const feesCollected = sum(
    periodPayments.map((payment) => payment.amount)
  );

  const pending = Math.max(0, revenueBooked - cohortCollected);

  const collectionRate =
    revenueBooked > 0
      ? Math.min(100, Math.round((cohortCollected / revenueBooked) * 100))
      : 0;

  const periodAttendance = attendance.filter((record) =>
    inRange(record.date, from, to)
  );

  const records = periodAttendance.flatMap((record) => record.records || []);
  const present = records.filter((record) => record.present === true).length;

  return {
    revenueBooked,
    feesCollected,
    pending,
    collectionRate,
    newStudents: periodStudents.length,
    attendanceRate:
      records.length > 0
        ? Math.round((present / records.length) * 100)
        : null,
    completed: periodStudents.filter((student) => student.isCompleted).length,
    placed: periodStudents.filter((student) => student.isPlaced).length,
  };
}

export async function dashboard(req, res) {
  const today = dateString(new Date());

  const from = req.query.from || getMonthRange(new Date()).from;
  const to = req.query.to || today;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(to) ||
      from > to) {
    return res.status(400).json({
      message: "Invalid dashboard date range",
    });
  }

  const [
    students,
    batches,
    tutors,
    domains,
    programs,
    payments,
    attendance,
  ] = await Promise.all([
    Student.find().lean(),
    Batch.find().populate("domain").populate("tutor").lean(),
    Tutor.find().lean(),
    Domain.find().lean(),
    Program.find().lean(),
    Payment.find().populate("student").lean(),
    Attendance.find().lean(),
  ]);

  const paidByStudent = {};

  payments.forEach((payment) => {
    const studentId = String(
      payment.student?._id || payment.student || ""
    );

    if (!studentId) return;

    paidByStudent[studentId] =
      (paidByStudent[studentId] || 0) + Number(payment.amount || 0);
  });

  const activeStudents = students.filter((student) => !student.isCompleted);
  const completedStudents = students.filter((student) => student.isCompleted);

  const activeBatches = batches.filter((batch) => batch.status === "active");
  const completedBatches = batches.filter(
    (batch) => batch.status === "completed"
  );

  const period = periodMetrics(
    students,
    payments,
    attendance,
    from,
    to
  );

  // Overall student administration
  const programMap = Object.fromEntries(
    programs.map((program) => [program.code, program.name])
  );

  const studentsByProgram = groupBy(
    students,
    (student) => programMap[student.program] || student.program || "Not recorded"
  );

  const activeStudentsByDomain = groupBy(
    activeStudents,
    (student) => {
      const batch = batches.find(
        (item) => String(item._id) === String(student.batch)
      );

      return batch?.domain?.name || "Not assigned";
    }
  );

  // Revenue by domain and program for selected period
  const periodStudents = students.filter((student) =>
    inRange(student.joinedDate, from, to)
  );

  const revenueByDomain = {};
  const revenueByProgram = {};

  periodStudents.forEach((student) => {
    const batch = batches.find(
      (item) => String(item._id) === String(student.batch)
    );

    const domainName = batch?.domain?.name || "Not assigned";
    const programName =
      programMap[student.program] || student.program || "Not recorded";

    revenueByDomain[domainName] =
      (revenueByDomain[domainName] || 0) + Number(student.totalFee || 0);

    revenueByProgram[programName] =
      (revenueByProgram[programName] || 0) + Number(student.totalFee || 0);
  });

  // Last six months' payment collection
  const sixMonths = [];

  for (let i = 5; i >= 0; i--) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - i);

    const range = getMonthRange(date);

    sixMonths.push({
      month: date.toLocaleDateString("en-IN", { month: "short" }).toUpperCase(),
      value: sum(
        payments
          .filter((payment) => inRange(payment.date, range.from, range.to))
          .map((payment) => payment.amount)
      ),
    });
  }

  // Payment modes
  const periodPayments = payments.filter((payment) =>
    inRange(payment.date, from, to)
  );

  const paymentModes = groupBy(
    periodPayments,
    (payment) => payment.mode || "Not recorded",
    (payment) => Number(payment.amount || 0)
  );

  // Fee follow-up information
  const pendingStudents = students.filter((student) => {
    const balance =
      Number(student.totalFee || 0) -
      (paidByStudent[String(student._id)] || 0);

    return !student.isCompleted && balance > 0;
  });

  const overdueStudents = pendingStudents.filter(
    (student) => student.nextDueDate && student.nextDueDate < today
  );

  const dueInSevenDays = pendingStudents.filter(
    (student) =>
      student.nextDueDate &&
      student.nextDueDate >= today &&
      student.nextDueDate <= addDays(today, 7)
  );

  const noDueDate = pendingStudents.filter(
    (student) => !student.nextDueDate
  );

  const overdueAmount = sum(
    overdueStudents.map((student) =>
      Math.max(
        0,
        Number(student.totalFee || 0) -
          (paidByStudent[String(student._id)] || 0)
      )
    )
  );

  // Batch planned end dates
  const batchAdministration = batches.map((batch) => {
    const plannedEndDate = batch.startDate
      ? addDays(batch.startDate, Number(batch.durationDays || 0))
      : "";

    return {
      ...batch,
      plannedEndDate,
      pastPlannedEndDate:
        batch.status === "active" &&
        Boolean(plannedEndDate) &&
        plannedEndDate < today,
    };
  });

  // Attendance by batch
  const attendanceByBatch = batches.map((batch) => {
    const batchRecords = attendance
      .filter(
        (record) => String(record.batch) === String(batch._id)
      )
      .filter((record) => inRange(record.date, from, to))
      .flatMap((record) => record.records || []);

    const present = batchRecords.filter(
      (record) => record.present === true
    ).length;

    return {
      name: batch.name,
      total: batchRecords.length,
      present,
      rate:
        batchRecords.length > 0
          ? Math.round((present / batchRecords.length) * 100)
          : null,
    };
  })
    .filter((batch) => batch.rate !== null)
    .sort((a, b) => a.rate - b.rate);

  // Active students per tutor
  const studentsPerTutor = tutors.map((tutor) => {
    const count = activeStudents.filter((student) => {
      const batch = batches.find(
        (item) => String(item._id) === String(student.batch)
      );

      return String(batch?.tutor?._id || batch?.tutor || "") === String(tutor._id);
    }).length;

    return {
      name: tutor.name,
      value: count,
    };
  });

  // Period comparisons// Period comparisons
const now = new Date();

// Weekly ranges
const thisWeek = getWeekRange(now);
const lastWeek = getWeekRange(now, -1);

// Monthly ranges
const thisMonth = getMonthRange(now);
const lastMonth = getMonthRange(now, -1);

// Quarterly ranges
const thisQuarter = getQuarterRange(now);
const lastQuarter = getQuarterRange(now, -1);

// Yearly ranges
const thisYear = getYearRange(now);
const lastYear = getYearRange(now, -1);

const compare = {
  // Weekly
  thisWeek: periodMetrics(
    students,
    payments,
    attendance,
    thisWeek.from,
    thisWeek.to
  ),

  lastWeek: periodMetrics(
    students,
    payments,
    attendance,
    lastWeek.from,
    lastWeek.to
  ),

  // Monthly
  thisMonth: periodMetrics(
    students,
    payments,
    attendance,
    thisMonth.from,
    thisMonth.to
  ),

  lastMonth: periodMetrics(
    students,
    payments,
    attendance,
    lastMonth.from,
    lastMonth.to
  ),

  // Quarterly
  thisQuarter: periodMetrics(
    students,
    payments,
    attendance,
    thisQuarter.from,
    thisQuarter.to
  ),

  lastQuarter: periodMetrics(
    students,
    payments,
    attendance,
    lastQuarter.from,
    lastQuarter.to
  ),

  // Yearly
  thisYear: periodMetrics(
    students,
    payments,
    attendance,
    thisYear.from,
    thisYear.to
  ),

  lastYear: periodMetrics(
    students,
    payments,
    attendance,
    lastYear.from,
    lastYear.to
  ),
};

  // Focus areas
  const focusAreas = [];

  const pendingWithoutDate = pendingStudents.filter(
    (student) => !student.nextDueDate
  );

  if (pendingWithoutDate.length) {
    focusAreas.push(
      `${pendingWithoutDate.length} students with pending fees have no next payment date, so nobody is following them up.`
    );
  }

  if (period.revenueBooked > 0 && period.collectionRate < 75) {
    focusAreas.push(
      `Only ${period.collectionRate}% of the fees billed in this period have been collected.`
    );
  }

  const domainRevenue = Object.entries(revenueByDomain).sort(
    (a, b) => b[1] - a[1]
  );

  if (domainRevenue.length && period.revenueBooked > 0) {
    const [name, amount] = domainRevenue[0];
    const percentage = Math.round(
      (amount / period.revenueBooked) * 100
    );

    focusAreas.push(
      `${name} brings the most revenue (${percentage}% of revenue in this period).`
    );
  }

  if (!focusAreas.length) {
    focusAreas.push("No major issues found for this period.");
  }

  // Placement
  const completedPlaced = completedStudents.filter(
    (student) => student.isPlaced
  ).length;

  const recentPayments = [...periodPayments]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  res.json({
    range: { from, to },

    period,

    counts: {
      students: students.length,
      activeStudents: activeStudents.length,
      completedStudents: completedStudents.length,
      placed: students.filter((student) => student.isPlaced).length,
      completedPlaced,
      completedForPlacement: completedStudents.length,
      activeBatches: activeBatches.length,
      completedBatches: completedBatches.length,
      pastPlannedEndBatches: batchAdministration.filter(
        (batch) => batch.pastPlannedEndDate
      ).length,
      tutors: tutors.length,
      domains: domains.length,
      longAbsentees: 0,
    },

    fees: {
      overdueCount: overdueStudents.length,
      overdueAmount,
      dueInSevenDays: dueInSevenDays.length,
      noDueDate: noDueDate.length,
    },

    studentsByProgram,
    activeStudentsByDomain,

    collections: {
      sixMonths,
      paymentModes,
      overdueAmount,
      overdueCount: overdueStudents.length,
      dueInSevenDays: dueInSevenDays.length,
      noDueDate: noDueDate.length,
    },

    revenue: {
      averageFeePerNewStudent:
        period.newStudents > 0
          ? Math.round(period.revenueBooked / period.newStudents)
          : 0,
      byDomain: Object.entries(revenueByDomain).map(([name, value]) => ({
        name,
        value,
      })),
      byProgram: Object.entries(revenueByProgram).map(([name, value]) => ({
        name,
        value,
      })),
    },

    operations: {
      attendanceByBatch,
      studentsPerTutor,
    },

    compare,
    focusAreas,
    recentPayments,
  });
}
