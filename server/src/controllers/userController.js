import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { httpError } from "../utils/asyncHandler.js";
export const users = async (req, res) =>
  res.json(
    await User.find().select("-passwordHash").sort({ role: 1, username: 1 }),
  );
export async function addUser(req, res) {
  const { username, password, role, displayName, refId } = req.body;
  if (!username || !password || password.length < 6)
    throw httpError(
      400,
      "Username and password (minimum 6 characters) are required",
    );
  if (!["admin", "tutor", "student"].includes(role))
    throw httpError(400, "Invalid role");
  const user = await User.create({
    username: username.trim().toLowerCase(),
    displayName: displayName || "",
    passwordHash: await bcrypt.hash(password, 12),
    role,
    refId: refId || null,
    mustChangePassword: true,
  });
  res
    .status(201)
    .json({ id: user._id, username: user.username, role: user.role });
}
export async function editUser(req, res) {
  const u = await User.findById(req.params.id);
  if (!u) throw httpError(404, "User not found");
  if (u.role === "superadmin" && req.body.isActive === false)
    throw httpError(400, "Cannot disable the super admin");
  if (typeof req.body.displayName === "string")
    u.displayName = req.body.displayName;
  if (typeof req.body.isActive === "boolean") u.isActive = req.body.isActive;
  if (req.body.password) {
    if (req.body.password.length < 6)
      throw httpError(400, "Password must be at least 6 characters");
    u.passwordHash = await bcrypt.hash(req.body.password, 12);
    u.mustChangePassword = true;
  }
  await u.save();
  res.json({
    id: u._id,
    username: u.username,
    role: u.role,
    isActive: u.isActive,
  });
}
