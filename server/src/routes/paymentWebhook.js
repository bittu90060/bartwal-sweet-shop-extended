import express from "express";

import {
  processPaymentWebhook,
} from "../services/webhook.service.js";

import {
  asyncHandler,
  ok,
} from "./routeUtils.js";

// ========================================
// CREATE WEBHOOK ROUTER
// ========================================

export function createPaymentWebhookRouter({
  secret,
  findOrder,
  fetchPayment,
  finalizeOrder,
}) {
  const r = express.Router();

  // ======================================
  // RAW WEBHOOK REQUEST
  // ======================================

  r.post(
    "/webhooks/payment",

    express.raw({
      type: "application/json",

      limit: "100kb",

      inflate: false,
    }),

    asyncHandler(async (req, res) => {
      const signature = req.get(
        "x-razorpay-signature"
      );

      const result =
        await processPaymentWebhook({
          rawBody: req.body,

          signature,

          secret,

          findOrder,

          fetchPayment,

          finalizeOrder,
        });

      return ok(res, result);
    })
  );

  return r;
}