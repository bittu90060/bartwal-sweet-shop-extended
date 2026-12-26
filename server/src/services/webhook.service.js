import crypto from "node:crypto";

import {
  fail,
} from "../routes/routeUtils.js";

import {
  validateCapturedPayment,
} from "./payment.service.js";

// ========================================
// WEBHOOK SIGNATURE VERIFICATION
// ========================================

export function verifyWebhookSignature({
  rawBody,
  signature,
  secret,
}) {
  if (!Buffer.isBuffer(rawBody)) {
    throw fail(
      400,
      "Raw webhook body is required"
    );
  }

  if (
    typeof secret !== "string" ||
    !secret.trim()
  ) {
    throw fail(
      503,
      "Webhook secret is not configured"
    );
  }

  if (
    typeof signature !== "string" ||
    !/^[a-fA-F0-9]{64}$/.test(signature)
  ) {
    throw fail(
      400,
      "Invalid webhook signature format"
    );
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest();

  const received = Buffer.from(
    signature,
    "hex"
  );

  if (
    !crypto.timingSafeEqual(
      expected,
      received
    )
  ) {
    throw fail(
      400,
      "Webhook signature verification failed"
    );
  }

  return true;
}

// ========================================
// PARSE VERIFIED WEBHOOK
// ========================================

export function parseWebhook({
  rawBody,
  signature,
  secret,
}) {
  verifyWebhookSignature({
    rawBody,
    signature,
    secret,
  });

  let event;

  try {
    event = JSON.parse(
      rawBody.toString("utf8")
    );
  } catch {
    throw fail(
      400,
      "Invalid webhook JSON"
    );
  }

  if (
    !event ||
    typeof event.event !== "string"
  ) {
    throw fail(
      400,
      "Invalid webhook event"
    );
  }

  return event;
}

// ========================================
// PROCESS CAPTURED PAYMENT EVENT
// ========================================

export async function processPaymentWebhook({
  rawBody,
  signature,
  secret,
  findOrder,
  fetchPayment,
  finalizeOrder,
}) {
  const event = parseWebhook({
    rawBody,
    signature,
    secret,
  });

  // Only captured payment events are
  // handled in this task.

  if (
    event.event !== "payment.captured"
  ) {
    return {
      status: "ignored",
    };
  }

  const entity =
    event.payload?.payment?.entity;

  const paymentId = entity?.id;

  const razorpayOrderId =
    entity?.order_id;

  // ======================================
  // VALIDATE EVENT IDENTIFIERS
  // ======================================

  if (
    typeof paymentId !== "string" ||

    !/^pay_[a-zA-Z0-9]+$/.test(
      paymentId
    ) ||

    paymentId.length > 100 ||

    typeof razorpayOrderId !== "string" ||

    !/^order_[a-zA-Z0-9]+$/.test(
      razorpayOrderId
    ) ||

    razorpayOrderId.length > 100
  ) {
    throw fail(
      400,
      "Invalid webhook payment details"
    );
  }

  // ======================================
  // FIND STORED ORDER
  // ======================================

  const order = await findOrder(
    razorpayOrderId
  );

  if (
    !order ||
    order.razorpayOrder !== razorpayOrderId
  ) {
    throw fail(
      503,
      "Webhook order not found"
    );
  }

  // ======================================
  // DUPLICATE PAYMENT PROTECTION
  // ======================================

  if (order.paymentId) {
    if (
      order.paymentId === paymentId &&
      order.paidAt
    ) {
      return {
        status: "already_processed",
      };
    }

    throw fail(
      409,
      "Order already has another payment"
    );
  }

  // ======================================
  // TRUSTED PAYMENT DATA
  // ======================================

  const payment = await fetchPayment(
    paymentId
  );

  const expected = {
    orderId: order.razorpayOrder,

    amount: Math.round(
      order.total * 100
    ),

    currency: "INR",
  };

  // ======================================
  // VALIDATE PAYMENT
  // ======================================

  validateCapturedPayment({
    expected,

    paymentId,

    payment,
  });

  // ======================================
  // ATOMIC ORDER FINALIZATION
  // ======================================

  await finalizeOrder({
    order,

    userId: order.user,

    paymentId,
  });

  return {
    status: "processed",
  };
}