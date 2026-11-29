import mongoose from "mongoose";
const record = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentTrackerStudent",
      required: true,
    },
    present: { type: Boolean, required: true },
  },
  { _id: false },
);
const schema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentTrackerBatch",
      required: true,
    },
    records: [record],
  },
  { timestamps: true, collection: "stutrack_attendance" },
);
schema.index({ date: 1, batch: 1 }, { unique: true });
export default mongoose.model("StudentTrackerAttendance", schema);
