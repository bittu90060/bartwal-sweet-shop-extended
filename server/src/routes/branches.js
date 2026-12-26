import express from "express";
import { Branch } from "../models/index.js";
import { ok, asyncHandler } from "./routeUtils.js";

const r = express.Router();

// ========================================
// PUBLIC BRANCHES
// ========================================

r.get(
  "/branches",

  asyncHandler(async (req, res) => {
    const branches = await Branch.find({
      active: true,
    });

    return ok(res, branches);
  })
);


export default r;
