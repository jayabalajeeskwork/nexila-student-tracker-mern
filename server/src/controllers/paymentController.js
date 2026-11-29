import Payment from "../models/Payment.js";
import { httpError } from "../utils/asyncHandler.js";
// GET ALL PAYMENTS

export async function listPayments(req, res) {
  const filter = {};

  // Student can access only their own payment history.
  if (req.user.role === "student") {
    if (!req.user.refId) {
      throw httpError(
        403,
        "Student account is not linked to a student profile"
      );
    }

    filter.student = req.user.refId;
  } else {
    // Admin, Superadmin and other permitted roles.
    if (req.query.student) {
      filter.student = req.query.student;
    }
  }

  if (req.query.from || req.query.to) {
    filter.date = {
      ...(req.query.from ? { $gte: req.query.from } : {}),
      ...(req.query.to ? { $lte: req.query.to } : {}),
    };
  }

  const payments = await Payment.find(filter)
    .populate({
      path: "student",
      populate: {
        path: "batch",
      },
    })
    .sort({ date: -1, createdAt: -1 });

  res.json(payments);
}


// ADD PAYMENT
export async function addPayment(req, res) {
  const { student, amount, date, mode } = req.body;

  if (!student || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    throw httpError(400, "Choose a student and enter a valid amount");
  }

  const payment = await Payment.create({
    student,
    amount: Number(amount),
    date,
    mode,
  });

  await payment.populate({
    path: "student",
    populate: {
      path: "batch",
    },
  });

  res.status(201).json(payment);
}