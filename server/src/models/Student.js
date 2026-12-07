import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, match: /^\d{10}$/ },
    parentPhone: { type: String, default: "" },

batch: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "StudentTrackerBatch",
  default: null,
},

program: {
  type: String,
  default: "PROGRAM_NOT_ASSIGNED",
  uppercase: true,
},

    totalFee: { type: Number, min: 0, default: 0 },
    nextDueDate: { type: String, default: "" },
    joinedDate: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
    isCompleted: { type: Boolean, default: false },
    isPlaced: { type: Boolean, default: false },
    notes: { type: String, default: "" },
    completedModules: {
  type: [mongoose.Schema.Types.ObjectId],
  default: [],
},
  },
  { timestamps: true, collection: "stutrack_students" },
);
schema.index({ phone: 1 });
export default mongoose.model("StudentTrackerStudent", schema);
