
import { httpError } from "../utils/asyncHandler.js";

export const list =
  (M, populate = "") =>
  async (req, res) => {
    let q = M.find();

    // Support multiple populate fields
    if (populate) {
      populate.split(" ").forEach((field) => {
        q = q.populate(field);
      });
    }

    res.json(await q.sort({ createdAt: -1 }));
  };

export const create = (M) => async (req, res) =>
  res.status(201).json(await M.create(req.body));

export const update = (M) => async (req, res) => {
  const x = await M.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!x) throw httpError(404, "Record not found");

  res.json(x);
};

export const remove = (M) => async (req, res) => {
  const x = await M.findByIdAndDelete(req.params.id);

  if (!x) throw httpError(404, "Record not found");

  res.json({ message: "Deleted" });
};
