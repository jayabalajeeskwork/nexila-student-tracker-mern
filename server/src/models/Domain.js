import mongoose from "mongoose";
const syllabus = new mongoose.Schema({
  topic: { type: String, required: true, trim: true },
  classesRequired: { type: Number, min: 1, default: 1 },
});
const moduleSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  syllabus: [syllabus],
});
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    code: { type: String, default: "", uppercase: true, trim: true },
    modules: [moduleSchema],
  },
  { timestamps: true, collection: "stutrack_domains" },
);
export default mongoose.model("StudentTrackerDomain", schema);
