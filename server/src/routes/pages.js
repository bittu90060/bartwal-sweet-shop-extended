import express from "express";
import { Page } from "../models/index.js";
import { ok, asyncHandler } from "./routeUtils.js";

const r = express.Router();

// ========================================
// PUBLIC POLICY PAGES
// ========================================

r.get(
  "/pages/:slug",

  asyncHandler(async (req, res) => {
    const page = await Page.findOne({
      slug: req.params.slug,
    });

    return ok(res, page);
  })
);


export default r;
