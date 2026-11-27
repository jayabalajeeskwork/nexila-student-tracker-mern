import Payment from "../models/Payment.js";
import { httpError } from "../utils/asyncHandler.js";
export async function listPayments(req, res) {
  const f = {};
  if (req.query.student) f.student = req.query.student;
  if (req.query.from || req.query.to)
    f.date = {
      ...(req.query.from ? { $gte: req.query.from } : {}),
      ...(req.query.to ? { $lte: req.query.to } : {}),
    };
  res.json(
    await Payment.find(f).populate("student").sort({ date: -1, createdAt: -1 }),
  );
}
export async function addPayment(req, res) {
  if (!req.body.student || Number(req.body.amount) <= 0)
    throw httpError(400, "Choose a student and enter a valid amount");
  res
    .status(201)
    .json(await (await Payment.create(req.body)).populate("student"));
}
