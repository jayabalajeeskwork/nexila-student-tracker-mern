import { Router } from "express";
import { login, me, changePassword } from "../controllers/authController.js";
import { protect } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
const r = Router();
r.post("/login", asyncHandler(login));
r.get("/me", protect, asyncHandler(me));
r.put("/change-password", protect, asyncHandler(changePassword));
export default r;
