import express from "express";
import { Category } from "../models/index.js";
import { ok, asyncHandler } from "./routeUtils.js";

const r = express.Router();

// ========================================
// PUBLIC CATEGORIES
// ========================================

r.get(
  "/categories",

  asyncHandler(async (req, res) => {
    const categories =
      await Category.find().sort(
        "position"
      );

    return ok(res, categories);
  })
);


export default r;
