
import bcrypt from 'bcryptjs';

import Student from '../models/Student.js';
import User from '../models/User.js';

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
