import "dotenv/config";
import express from "express";

import { API_PREFIX } from "./constants/index.js";

// Middlewares
import {
  configureSecurity,
} from "./middlewares/security.js";

import {
  apiLimiter,
} from "./middlewares/rateLimiter.js";

import {
  validateInput,
} from "./middlewares/validateInput.js";

import {
  databaseCheck,
} from "./middlewares/databaseCheck.js";

import {
  notFound,
} from "./middlewares/notFound.js";

import {
  errorHandler,
} from "./middlewares/errorHandler.js";

// Routes
import shop from "./routes/shop.js";
import health from "./routes/health.js";

const app = express();

// ==============================
// SECURITY & GLOBAL MIDDLEWARE
// ==============================

configureSecurity(app);

// ==============================
// API RATE LIMIT
// ==============================

app.use(API_PREFIX, apiLimiter);

// ==============================
// HEALTH CHECK
// ==============================

app.use(API_PREFIX, health);

// ==============================
// INPUT VALIDATION
// ==============================

app.use(validateInput);

// ==============================
// DATABASE CHECK
// ==============================

app.use(API_PREFIX, databaseCheck);

// ==============================
// API ROUTES
// ==============================

app.use(API_PREFIX, shop);

// ==============================
// ERROR HANDLING
// ==============================

app.use(notFound);

app.use(errorHandler);

export default app;