import "dotenv/config";

import express from "express";

import Razorpay from "razorpay";

import { API_PREFIX } from "./constants/index.js";

import { Order } from "./models/index.js";

// ========================================
// SECURITY MIDDLEWARE
// ========================================

import {
  configureSecurity,
  configureBodyParsing,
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

// ========================================
// ROUTES
// ========================================

import shop from "./routes/shop.js";

import health from "./routes/health.js";

import {
  createPaymentWebhookRouter,
} from "./routes/paymentWebhook.js";

import { fail } from "./routes/routeUtils.js";

// ========================================
// ORDER PAYMENT SERVICE
// ========================================

import {
  finalizeCapturedOrder,
} from "./services/orderPayment.service.js";

// ========================================
// TEST MODE WEBHOOK DEPENDENCIES
// ========================================

function createTestWebhookDependencies() {
  const keyId =
    process.env.RAZORPAY_KEY_ID?.trim();

  const keySecret =
    process.env.RAZORPAY_SECRET?.trim();

  const webhookSecret =
    process.env.RAZORPAY_WEBHOOK_SECRET?.trim();

  // Live payment configuration is not allowed.

  const configured = Boolean(
    keyId?.startsWith("rzp_test_") &&
    keySecret &&
    webhookSecret
  );

  let gateway;

  function getTestGateway() {
    if (!configured) {
      throw fail(
        503,
        "Test payment webhook is unavailable"
      );
    }

    if (!gateway) {
      gateway = new Razorpay({
        key_id: keyId,

        key_secret: keySecret,
      });
    }

    return gateway;
  }

  return {
    secret: configured
      ? webhookSecret
      : undefined,

    // ========================================
    // FIND EXISTING ORDER
    // ========================================

    findOrder: async (razorpayOrderId) => {
      if (Order.db.readyState !== 1) {
        throw fail(
          503,
          "Database temporarily unavailable"
        );
      }

      return Order.findOne({
        razorpayOrder: razorpayOrderId,
      });
    },

    // ========================================
    // FETCH EXISTING TEST PAYMENT
    // ========================================

    fetchPayment: async (paymentId) => {
      return getTestGateway().payments.fetch(
        paymentId
      );
    },

    // ========================================
    // EXISTING ORDER FINALIZATION
    // ========================================

    finalizeOrder: finalizeCapturedOrder,
  };
}

// ========================================
// CREATE EXPRESS APPLICATION
// ========================================

// Dependency injection allows integration
// tests to run without MongoDB connections
// or external payment requests.

export function createApp({
  paymentWebhookDependencies =
    createTestWebhookDependencies(),
} = {}) {
  const app = express();

  // ========================================
  // SECURITY AND GLOBAL MIDDLEWARE
  // ========================================

  configureSecurity(app);

  // ========================================
  // API RATE LIMIT
  // ========================================

  app.use(API_PREFIX, apiLimiter);

  // ========================================
  // HEALTH CHECK
  // ========================================

  app.use(API_PREFIX, health);

  // ========================================
  // RAW TEST PAYMENT WEBHOOK
  // ========================================

  // IMPORTANT:
  // Mount before the general JSON parser.

  app.use(
    API_PREFIX,

    createPaymentWebhookRouter(
      paymentWebhookDependencies
    )
  );

  // ========================================
  // GENERAL JSON AND FORM PARSING
  // ========================================

  configureBodyParsing(app);

  // ========================================
  // INPUT VALIDATION
  // ========================================

  app.use(validateInput);

  // ========================================
  // DATABASE CHECK
  // ========================================

  app.use(API_PREFIX, databaseCheck);

  // ========================================
  // MAIN APPLICATION ROUTES
  // ========================================

  app.use(API_PREFIX, shop);

  // ========================================
  // ERROR HANDLING
  // ========================================

  app.use(notFound);

  app.use(errorHandler);

  return app;
}

// ========================================
// DEFAULT APPLICATION
// ========================================

const app = createApp();

export default app;