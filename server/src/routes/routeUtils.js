import crypto from "node:crypto";

// ========================================
// HELPER FUNCTIONS
// ========================================

const fail = (status, message) =>
  Object.assign(new Error(message), { status });

const ok = (res, data) =>
  res.json({
    success: true,
    data,
  });

const hash = (value) =>
  crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

const normalizeEmail = (email) =>
  String(email || "")
    .trim()
    .toLowerCase();

const validEmail = (email) =>
  typeof email === "string" &&
  /^\S+@\S+\.\S+$/.test(email.trim());

const validPassword = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  Buffer.byteLength(password, "utf8") <= 72;

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve()
    .then(() => fn(req, res, next))
    .catch(next);

export { fail, ok, hash, normalizeEmail, validEmail, validPassword, asyncHandler };
