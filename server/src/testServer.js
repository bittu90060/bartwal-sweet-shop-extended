
import dotenv from "dotenv";
import assert from "node:assert/strict";

// ========================================
// LOAD ISOLATED TEST CONFIGURATION
// ========================================

const config = dotenv.config({
  path: new URL("../.env.test", import.meta.url),
  override: true,
});

if (config.error) {
  throw new Error("Unable to load .env.test");
}

const settings = config.parsed || {};

// ========================================
// VALIDATE TEST ENVIRONMENT
// ========================================

assert.equal(
  settings.NODE_ENV,
  "test",
  "NODE_ENV must be test"
);

assert.ok(
  settings.MONGODB_URI,
  "Test MongoDB URI is required"
);

assert.ok(
  settings.JWT_SECRET?.length >= 32,
  "Test JWT secret must contain at least 32 characters"
);

assert.ok(
  settings.CORS_ORIGINS,
  "Test CORS origins are required"
);

// ========================================
// VERIFY DATABASE NAME
// ========================================

const mongoUrl = new URL(settings.MONGODB_URI);

assert.equal(
  mongoUrl.pathname,
  "/bartwal_integration_test",
  "Only bartwal_integration_test is allowed"
);

// ========================================
// PREVENT NORMAL .ENV LOADING
// ========================================

process.env.DOTENV_CONFIG_PATH =
  new URL("../.env.test", import.meta.url).pathname;

// Windows-compatible environment file path

import { fileURLToPath } from "node:url";

process.env.DOTENV_CONFIG_PATH = fileURLToPath(
  new URL("../.env.test", import.meta.url)
);

process.env.DOTENV_CONFIG_OVERRIDE = "false";

// ========================================
// DISABLE EXTERNAL SERVICES
// ========================================

const externalKeys = [
  "BREVO_KEY",
  "BREVO_SENDER",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "CLOUDINARY_URL",
  "FIREBASE_PROJECT_ID",
  "GOOGLE_APPLICATION_CREDENTIALS",
];

for (const key of externalKeys) {
  process.env[key] = "";
}

// ========================================
// TEST SERVER CONFIGURATION
// ========================================

process.env.NODE_ENV = "test";
process.env.PORT = "5000";
process.env.MONGODB_URI = settings.MONGODB_URI;
process.env.JWT_SECRET = settings.JWT_SECRET;
process.env.CORS_ORIGINS = settings.CORS_ORIGINS;

console.log("==============================");
console.log("ISOLATED TEST SERVER");
console.log("Database: bartwal_integration_test");
console.log("External credentials disabled");
console.log("==============================");

// ========================================
// START SERVER AFTER CONFIGURATION
// ========================================

await import("./index.js");
