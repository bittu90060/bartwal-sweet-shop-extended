import rateLimit from "express-rate-limit";
import { LIMITS } from "../constants/index.js";

export const apiLimiter = rateLimit({
  windowMs: LIMITS.windowMs,

  limit: LIMITS.max,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});