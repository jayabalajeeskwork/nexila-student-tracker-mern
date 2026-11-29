
import bcrypt from 'bcryptjs';

import Student from '../models/Student.js';
import User from '../models/User.js';
import Batch from "../models/Batch.js";

import { httpError } from '../utils/asyncHandler.js';

export async function createStudent(req, res) {
  const phone = String(req.body.phone || '').trim();

  if (!/^\d{10}$/.test(phone)) {
    throw httpError(400, 'Enter a valid 10-digit student mobile number');
  }

  // Student mobile number will be the username
  const existingUser = await User.findOne({ username: phone });

  if (existingUser) {
    throw httpError(400, 'An account already exists with this mobile number');
  }

  // Initial student password
  const initialPassword = `studentpass@${phone.slice(-4)}`;

  // Create student record
  const student = await Student.create({
    ...req.body,
    phone
  });

  try {
    // Hash the password before saving
    const passwordHash = await bcrypt.hash(initialPassword, 12);

    // Automatically create student login account
    await User.create({
      username: phone,
      displayName: student.name,
      passwordHash,
      role: 'student',
      refId: student._id,
      isActive: true,
      mustChangePassword: true
    });

    res.status(201).json({
      student,
      credentials: {
        username: phone,
        password: initialPassword
      }
    });

  } catch (error) {
    // Avoid keeping a student record without a login account
    await Student.findByIdAndDelete(student._id);
    throw error;
  }
}


export async function listStudents(req, res) {
  let filter = {};

  // Superadmin and Admin: all students
  if (["superadmin", "admin"].includes(req.user.role)) {
    filter = {};
  }

  // Tutor: students from assigned batches only
  else if (req.user.role === "tutor") {
    if (!req.user.refId) {
      throw httpError(403, "Tutor account is not linked to a tutor profile");
    }

    const tutorBatches = await Batch.find({
      tutor: req.user.refId
    }).select("_id");

    const batchIds = tutorBatches.map(batch => batch._id);

    filter = {
      batch: { $in: batchIds }
    };
  }

  // Student: own profile only
  else if (req.user.role === "student") {
    if (!req.user.refId) {
      throw httpError(403, "Student account is not linked to a student profile");
    }

    filter = {
      _id: req.user.refId
    };
  }

  else {
    throw httpError(403, "Permission denied");
  }

  const students = await Student.find(filter)
    .populate({
      path: "batch",
      populate: [
        { path: "domain" },
        { path: "tutor" }
      ]
    })
    .sort({ createdAt: -1 });

  res.json(students);
}
