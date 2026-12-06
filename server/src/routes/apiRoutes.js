
import { Router } from "express";

import { protect, allowRoles } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  getStudentAttendance,
} from "../controllers/studentAttendanceController.js";
import {
  list,
  create,
  update,
  remove,
} from "../controllers/resources.js";

import {
  users,
  addUser,
  editUser,
} from "../controllers/userController.js";

import {
  listAttendance,
  saveAttendance,
} from "../controllers/attendanceController.js";

import {
  listPayments,
  addPayment,
} from "../controllers/paymentController.js";

import { dashboard } from "../controllers/dashboardController.js";

import { createStudent,  listStudents } from "../controllers/studentController.js";
import { createTutor } from "../controllers/tutorController.js";

import Student from "../models/Student.js";
import Batch from "../models/Batch.js";
import Tutor from "../models/Tutor.js";
import Domain from "../models/Domain.js";
import Program from "../models/Program.js";
import Payment from "../models/Payment.js";

const r = Router();

const admin = allowRoles("superadmin", "admin");
const superAdmin = allowRoles("superadmin");
const adminOrTutor = allowRoles("superadmin", "admin", "tutor");

// Authentication required for all routes
r.use(protect);

// Dashboard
r.get("/dashboard", asyncHandler(dashboard));

// Reusable CRUD routes
const resource = (path, M, pop = "") => {
  r.get("/" + path, asyncHandler(list(M, pop)));
  r.post("/" + path, adminOrTutor, asyncHandler(create(M)));
  r.put("/" + path + "/:id", adminOrTutor, asyncHandler(update(M)));
  r.delete("/" + path + "/:id", adminOrTutor, asyncHandler(remove(M)));
};

// STUDENT ROUTES
// Automatically creates student login credentials
// r.get("/students", asyncHandler(list(Student, "batch")));
r.get("/students", asyncHandler(listStudents));
r.post("/students", admin, asyncHandler(createStudent));
r.put("/students/:id", adminOrTutor, asyncHandler(update(Student)));
r.delete("/students/:id", admin, asyncHandler(remove(Student)));

// TUTOR ROUTES
// Automatically creates tutor login credentials
r.get("/tutors", asyncHandler(list(Tutor, "domains")));
r.post("/tutors", admin, asyncHandler(createTutor));
r.put("/tutors/:id", admin, asyncHandler(update(Tutor)));
r.delete("/tutors/:id", admin, asyncHandler(remove(Tutor)));

// BATCH ROUTES
// BATCH ROUTES

// Superadmin, Admin and Tutor can view batches.
// Tutors can only view their own assigned batches.
r.get(
  "/batches",
  allowRoles("superadmin", "admin", "tutor"),
  asyncHandler(async (req, res) => {
    let filter = {};

    if (req.user.role === "tutor") {
      if (!req.user.refId) {
        return res.json([]);
      }

      filter.tutor = req.user.refId;
    }

    const batches = await Batch.find(filter)
      .populate("domain")
      .populate("tutor")
      .sort({ createdAt: -1 });

    res.json(batches);
  })
);

// Only Admin and Superadmin can manage batches.
r.post("/batches", admin, asyncHandler(create(Batch)));
r.put("/batches/:id", adminOrTutor, asyncHandler(update(Batch)));
r.delete("/batches/:id", admin, asyncHandler(remove(Batch)));

// DOMAIN ROUTES
resource("domains", Domain);

// PROGRAM ROUTES
resource("programs", Program);

// ATTENDANCE ROUTES
r.get("/attendance", asyncHandler(listAttendance));
r.post("/attendance", adminOrTutor, asyncHandler(saveAttendance));

// PAYMENT ROUTES
r.get("/payments", asyncHandler(listPayments));
r.post("/payments", admin, asyncHandler(addPayment));
r.delete("/payments/:id", admin, asyncHandler(remove(Payment)));

// USER MANAGEMENT ROUTES
r.get("/users", superAdmin, asyncHandler(users));
r.post("/users", superAdmin, asyncHandler(addUser));
r.put("/users/:id", superAdmin, asyncHandler(editUser));
// STUDENT PERSONAL ATTENDANCE
r.get(
  "/student-attendance",
  allowRoles("student"),
  asyncHandler(getStudentAttendance)
);
export default r;
