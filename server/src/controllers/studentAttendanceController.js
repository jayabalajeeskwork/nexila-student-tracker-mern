
import Student from "../models/Student.js";
import Attendance from "../models/Attendance.js";
import { httpError } from "../utils/asyncHandler.js";

export async function getStudentAttendance(req, res) {
  if (!req.user.refId) {
    throw httpError(
      403,
      "Student account is not linked to a student profile"
    );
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
        program: student.program,
      },
      batches: [],
    });
  }

  const batchIds = assignedBatches.map((batch) => batch._id);

  const attendanceFilter = {
    batch: { $in: batchIds },
  };

  // Get attendance from the earliest assigned batch start date
  const batchStartDates = assignedBatches
    .map((batch) => batch.startDate)
    .filter(Boolean);

  if (batchStartDates.length) {
    attendanceFilter.date = {
      $gte: batchStartDates.sort()[0],
    };
  }

  const attendanceRecords = await Attendance.find(attendanceFilter)
    .populate("batch")
    .sort({ date: -1 });

  const batches = assignedBatches
    .map((batch) => {
      const batchHistory = [];

      attendanceRecords.forEach((attendance) => {
        if (
          String(attendance.batch?._id) !== String(batch._id)
        ) {
          return;
        }

        const myRecord = attendance.records.find(
          (record) =>
            String(record.student) === String(student._id)
        );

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

      // Calculate total syllabus classes from all modules
      const domain = batch.domain;

      const totalSyllabusClasses =
        domain?.modules?.reduce((moduleTotal, module) => {
          const moduleClasses = module.syllabus?.reduce(
            (syllabusTotal, topic) =>
              syllabusTotal + Number(topic.classesRequired || 0),
            0
          ) || 0;

          return moduleTotal + moduleClasses;
        }, 0) || 0;

      return {
        ...batch.toObject(),
        totalSyllabusClasses,
        moduleCount: domain?.modules?.length || 0,
        presentCount,
        absentCount,
        totalMarked: batchHistory.length,
        attendance: batchHistory,
      };
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt || 0) -
        new Date(a.createdAt || 0)
    );

  res.json({
    student: {
      _id: student._id,
      name: student.name,
      phone: student.phone,
      joinedDate: student.joinedDate,
      program: student.program,
    },
    batches,
  });
}
