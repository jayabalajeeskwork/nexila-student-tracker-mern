import bcrypt from "bcryptjs";

import Tutor from "../models/Tutor.js";
import User from "../models/User.js";

import { httpError } from "../utils/asyncHandler.js";

export async function createTutor(req, res) {
  const { name, phone, domains } = req.body;

  if (!name || !phone || !/^\d{10}$/.test(phone)) {
    throw httpError(400, "Enter a valid tutor name and 10-digit phone number");
  }

  const username = `tutor@${phone}`;
  const initialPassword = `tutorpass@${phone.slice(-4)}`;

  const existingUser = await User.findOne({ username });

  if (existingUser) {
    throw httpError(409, "A tutor account already exists for this phone number");
  }

  // Create tutor
  const tutor = await Tutor.create({
    name,
    phone,
    domains: domains || [],
  });

  try {
    // Hash initial password
    const passwordHash = await bcrypt.hash(initialPassword, 12);

    // Create tutor login account
    await User.create({
      username,
      displayName: name,
      passwordHash,
      role: "tutor",
      refId: tutor._id,
      isActive: true,
      mustChangePassword: true,
    });

    res.status(201).json({
      tutor,
      credentials: {
        username,
        initialPassword,
      },
    });
  } catch (error) {
    // Remove tutor if account creation fails
    await Tutor.findByIdAndDelete(tutor._id);
    throw error;
  }
}