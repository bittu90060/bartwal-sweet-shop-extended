import crypto from "node:crypto";

// ========================================
// PAYMENT CONSTANTS
// ========================================

export const PAYMENT_CURRENCY = "INR";

// ========================================
// PAYMENT ERROR
// ========================================

function paymentError(message) {
  return Object.assign(
    new Error(message),
    {
      status: 400,
    }
  );
}

// ========================================
// VALIDATE EXPECTED ORDER
// ========================================

function validateExpectedOrder(expected) {
  if (
    !expected ||
    typeof expected.orderId !== "string" ||
    !/^order_[a-zA-Z0-9]+$/.test(
      expected.orderId
    )
  ) {
    throw paymentError(
      "Invalid stored order ID"
    );
  }

  if (
    !Number.isSafeInteger(expected.amount) ||
    expected.amount <= 0
  ) {
    throw paymentError(
      "Invalid expected payment amount"
    );
  }

  if (
    expected.currency !== PAYMENT_CURRENCY
  ) {
    throw paymentError(
      "Invalid expected currency"
    );
  }
}

// ========================================
// VERIFY CHECKOUT SIGNATURE
// ========================================

export function verifyCheckoutSignature({
  expected,
  checkout,
  secret,
}) {
  validateExpectedOrder(expected);

  if (
    typeof secret !== "string" ||
    !secret.trim()
  ) {
    throw new Error(
      "Payment verification is not configured"
    );
  }

  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = checkout || {};

  // Match with the stored order

  if (
    razorpay_order_id !== expected.orderId
  ) {
    throw paymentError(
      "Payment order ID mismatch"
    );
  }

  // Validate payment ID

  if (
    typeof razorpay_payment_id !== "string" ||
    !/^pay_[a-zA-Z0-9]+$/.test(
      razorpay_payment_id
    )
  ) {
    throw paymentError(
      "Invalid payment ID"
    );
  }

  // Validate signature format

  if (
    typeof razorpay_signature !== "string" ||
    !/^[a-fA-F0-9]{64}$/.test(
      razorpay_signature
    )
  ) {
    throw paymentError(
      "Invalid payment signature format"
    );
  }

  // Generate expected signature

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(
      `${expected.orderId}|${razorpay_payment_id}`
    )
    .digest();

  const receivedSignature = Buffer.from(
    razorpay_signature,
    "hex"
  );

  // Compare signatures

  const valid = crypto.timingSafeEqual(
    expectedSignature,
    receivedSignature
  );

  if (!valid) {
    throw paymentError(
      "Payment signature verification failed"
    );
  }

  return razorpay_payment_id;
}

// ========================================
// VALIDATE CAPTURED PAYMENT
// ========================================

export function validateCapturedPayment({
  expected,
  paymentId,
  payment,
}) {
  validateExpectedOrder(expected);

  if (!payment) {
    throw paymentError(
      "Payment details not found"
    );
  }

  // Payment ID verification

  if (payment.id !== paymentId) {
    throw paymentError(
      "Payment ID mismatch"
    );
  }

  // Order ID verification

  if (
    payment.order_id !== expected.orderId
  ) {
    throw paymentError(
      "Payment belongs to a different order"
    );
  }

  // Amount verification

  if (
    !Number.isSafeInteger(payment.amount) ||
    payment.amount !== expected.amount
  ) {
    throw paymentError(
      "Payment amount mismatch"
    );
  }

  // Currency verification

  if (
    payment.currency !== expected.currency
  ) {
    throw paymentError(
      "Payment currency mismatch"
    );
  }

  // Payment status verification

  if (payment.status !== "captured") {
    throw paymentError(
      "Payment has not been captured"
    );
  }

  // Prevent acceptance of refunded payments

  if (
    payment.amount_refunded !== 0
  ) {
    throw paymentError(
      "Payment has been refunded or refund information is missing"
    );
  }

  return {
    verified: true,
    paymentId: payment.id,
    orderId: payment.order_id,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
  };
}