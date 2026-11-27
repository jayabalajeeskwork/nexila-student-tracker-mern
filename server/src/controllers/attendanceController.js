import Attendance from "../models/Attendance.js";
import Student from "../models/Student.js";
import { httpError } from "../utils/asyncHandler.js";
export async function listAttendance(req, res) {
  const f = {};
  if (req.query.batch) f.batch = req.query.batch;
  if (req.query.from || req.query.to)
    f.date = {
      ...(req.query.from ? { $gte: req.query.from } : {}),
      ...(req.query.to ? { $lte: req.query.to } : {}),
    };
  res.json(
    await Attendance.find(f)
      .populate("batch")
      .populate("records.student")
      .sort({ date: -1 }),
  );
}
export async function saveAttendance(req, res) {
  const { date, batch, records } = req.body;
  if (!date || !batch || !Array.isArray(records))
    throw httpError(400, "Date, batch and records are required");
  const ids = records.map((x) => x.student);
  const valid = await Student.find({ _id: { $in: ids }, batch });
  if (valid.length !== records.length)
    throw httpError(
      400,
      "Every attendance student must belong to the selected batch",
    );
  const doc = await Attendance.findOneAndUpdate(
    { date, batch },
    {
      records: records.map((x) => ({
        student: x.student,
        present: !!x.present,
      })),
    },
    { new: true, upsert: true, runValidators: true },
  )
    .populate("batch")
    .populate("records.student");
  res.json(doc);
}
