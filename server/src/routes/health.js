
import { Router } from "express";
import mongoose from "mongoose";

import { env } from "../config/env.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const router = Router();

// ========================================
// SERVER HEALTH CHECK
// ========================================

router.get("/health", (req, res) => {
  const connected =
    mongoose.connection.readyState === 1;

  return res.status(connected ? 200 : 503).json(
    ApiResponse({
      database: connected
        ? "connected"
        : "disconnected",

      server: "running",

      environment: env.nodeEnv,

      uptime: Math.floor(process.uptime()),
    })
  );
});

export default router;
