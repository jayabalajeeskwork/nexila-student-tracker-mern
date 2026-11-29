
import Student from "../models/Student.js";
import Attendance from "../models/Attendance.js";
import { httpError } from "../utils/asyncHandler.js";

export async function getStudentAttendance(req, res) {
  // Get the logged-in student's profile
  if (!req.user.refId) {
    throw httpError(403, "Student account is not linked to a student profile");
  }

  const student = await Student.findById(req.user.refId).populate({
    path: "batch",
    populate: [
      { path: "domain" },
      { path: "tutor" },
    ],
  });

  if (!student) {
    throw httpError(404, "Student profile not found");
  }

  // Support a single batch or an array of batches
  const assignedBatches = Array.isArray(student.batch)
    ? student.batch
    : student.batch
      ? [student.batch]
      : [];

  if (!assignedBatches.length) {
    return res.json({
      student: {
        _id: student._id,
        name: student.name,
        phone: student.phone,
        joinedDate: student.joinedDate,
      },
      batches: [],
    });
  }

  const batchIds = assignedBatches.map((batch) => batch._id);

  // Get attendance only for this student's batches
  const attendanceFilter = {
    batch: { $in: batchIds },
  };

  // Do not include attendance before the student's joining date
  if (student.joinedDate) {
    attendanceFilter.date = {
      $gte: student.joinedDate,
    };
  }

  const attendanceRecords = await Attendance.find(attendanceFilter)
    .populate("batch")
    .sort({ date: -1 });

  // Build attendance information separately for each batch
  const batches = assignedBatches
    .map((batch) => {
      const batchHistory = [];

      attendanceRecords.forEach((attendance) => {
        if (String(attendance.batch?._id) !== String(batch._id)) {
          return;
        }

        // Find only this student's attendance record
        const myRecord = attendance.records.find(
          (record) =>
            String(record.student) === String(student._id)
        );

        // Ignore dates where this student's attendance was not marked
        if (!myRecord) return;

        batchHistory.push({
          _id: attendance._id,
          date: attendance.date,
          present: myRecord.present,
        });
      });

      const presentCount = batchHistory.filter(
        (record) => record.present === true
      ).length;

      const absentCount = batchHistory.filter(
        (record) => record.present === false
      ).length;

      return {
        ...batch.toObject(),
        presentCount,
        absentCount,
        totalMarked: batchHistory.length,
        attendance: batchHistory,
      };
    })
    // Newest batch first
    .sort(
      (a, b) =>
        new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );

  res.json({
    student: {
      _id: student._id,
      name: student.name,
      phone: student.phone,
      joinedDate: student.joinedDate,
    },
    batches,
  });
}
