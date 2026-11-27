import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    program: { type: String, default: "COR", uppercase: true },
    domain: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentTrackerDomain",
      required: true,
    },
    tutor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentTrackerTutor",
      default: null,
    },
    scheduleType: {
      type: String,
      enum: ["weekday", "weekend"],
      required: true,
    },
    timing: { type: String, required: true },
    startDate: { type: String, required: true },
    durationDays: {
      type: Number,
      enum: [15, 30, 60, 90, 120, 150, 180],
      required: true,
    },
    status: { type: String, enum: ["active", "completed"], default: "active" },
  },
  { timestamps: true, collection: "stutrack_batches" },
);
export default mongoose.model("StudentTrackerBatch", schema);
