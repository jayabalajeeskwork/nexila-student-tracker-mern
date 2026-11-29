
import Attendance from "../models/Attendance.js";
import Student from "../models/Student.js";
import { httpError } from "../utils/asyncHandler.js";

// GET ATTENDANCE
export async function listAttendance(req, res) {
  const filter = {};

  if (req.query.batch) {
    filter.batch = req.query.batch;
  }

  if (req.query.from || req.query.to) {
    filter.date = {
      ...(req.query.from ? { $gte: req.query.from } : {}),
      ...(req.query.to ? { $lte: req.query.to } : {}),
    };
  }

  const attendance = await Attendance.find(filter)
    .populate("batch")
    .populate("records.student")
    .sort({ date: -1 });

  res.json(attendance);
}

// AUTO SAVE SINGLE STUDENT ATTENDANCE
export async function saveAttendance(req, res) {
  const { date, batch, student, present } = req.body;

  // Validate request
  if (!date || !batch || !student || typeof present !== "boolean") {
    throw httpError(
      400,
      "Date, batch, student and present are required"
    );
  }

  // Check student belongs to selected batch
  const validStudent = await Student.findOne({
    _id: student,
    batch: batch,
  });

  if (!validStudent) {
    throw httpError(400, "Student does not belong to this batch");
  }

  // Find attendance document
  let attendance = await Attendance.findOne({
    date,
    batch,
  });

  // Create document if first attendance
  if (!attendance) {
    attendance = new Attendance({
      date,
      batch,
      records: [],
    });
  }

  // Find existing student record
  const existingRecord = attendance.records.find(
    (record) => String(record.student) === String(student)
  );

  if (existingRecord) {
    // Update existing attendance
    existingRecord.present = present;
  } else {
    // Add new attendance
    attendance.records.push({
      student,
      present,
    });
  }

  await attendance.save();

  await attendance.populate("batch");
  await attendance.populate("records.student");

  res.json({
    success: true,
    message: "Attendance updated successfully",
    attendance,
  });
}
