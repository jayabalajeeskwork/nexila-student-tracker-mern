import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentTrackerStudent",
      required: true,
    },
    amount: { type: Number, required: true, min: 1 },
    date: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
    mode: {
      type: String,
      enum: ["Cash", "UPI", "Card", "Bank transfer"],
      default: "Cash",
    },
    receiptNumber: { type: String, default: "" },
    note: { type: String, default: "" },
  },
  { timestamps: true, collection: "stutrack_payments" },
);
export default mongoose.model("StudentTrackerPayment", schema);
