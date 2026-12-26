import { env } from "../config/env.js";

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let status = Number(
    err.status || err.statusCode || 500
  );

  if (
    !Number.isInteger(status) ||
    status < 400 ||
    status > 599
  ) {
    status = 500;
  }

  let message =
    err.message ||
    err.error?.message ||
    "Something went wrong";

  // MongoDB duplicate record
  if (err.code === 11000) {
    status = 409;
    message = "Account or record already exists";
  }

  // Mongoose validation
  if (err.name === "ValidationError") {
    status = 400;
    message = "Invalid input data";
  }

  // Invalid MongoDB ID
  if (err.name === "CastError") {
    status = 400;
    message = "Invalid record ID";
  }

  // Invalid JSON
  if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON data";
  }

  // JWT authentication errors
  if (
    err.name === "JsonWebTokenError" ||
    err.name === "TokenExpiredError"
  ) {
    status = 401;
    message = "Invalid or expired session";
  }

  // MongoDB connection errors
  if (
    err.name === "MongoNetworkError" ||
    err.name === "MongooseServerSelectionError" ||
    err.name === "MongoServerSelectionError"
  ) {
    status = 503;
    message = "Database temporarily unavailable";
  }

  // Backend debugging
  console.error("\n========== BACKEND ERROR ==========");

  console.error("Method:", req.method);
  console.error("Path:", req.path);
  console.error("Status:", status);
  console.error("Error Name:", err.name);
  console.error("Error Code:", err.code || "N/A");

  if (!env.production) {
    console.error("Error Message:", message);

    console.error(
      "HTTP Code:",
      err.http_code || err.error?.http_code || "N/A"
    );

    console.error(
      "Stack location:",
      err.stack?.split("\n").slice(1, 5).join("\n")
    );
  }

  console.error("===================================\n");

  return res.status(status).json({
    success: false,

    message:
      status >= 500
        ? "Internal server error"
        : message,
  });
}