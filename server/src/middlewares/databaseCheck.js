import mongoose from "mongoose";

export function databaseCheck(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: "Database temporarily unavailable",
    });
  }

  next();
}