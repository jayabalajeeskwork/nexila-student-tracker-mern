import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, match: /^\d{10}$/ },
    domains: [
      { type: mongoose.Schema.Types.ObjectId, ref: "StudentTrackerDomain" },
    ],
  },
  { timestamps: true, collection: "stutrack_tutors" },
);
export default mongoose.model("StudentTrackerTutor", schema);
