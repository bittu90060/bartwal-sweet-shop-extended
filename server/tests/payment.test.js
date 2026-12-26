import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

import {
  verifyCheckoutSignature,
  validateCapturedPayment,
} from "../src/services/payment.service.js";

// ========================================
// MOCK PAYMENT DATA
// ========================================

const SECRET = "dummy-local-test-secret";

const expected = {
  orderId: "order_Test123",
  amount: 15000,
  currency: "INR",
};

const paymentId = "pay_Test123";

const signature = crypto
  .createHmac("sha256", SECRET)
  .update(`${expected.orderId}|${paymentId}`)
  .digest("hex");

const checkout = {
  razorpay_order_id: expected.orderId,
  razorpay_payment_id: paymentId,
  razorpay_signature: signature,
};

const payment = {
  id: paymentId,
  order_id: expected.orderId,
  amount: 15000,
  currency: "INR",
  status: "captured",
  amount_refunded: 0,
};

// ========================================
// VERIFICATION HELPERS
// ========================================

function verify(overrides = {}) {
  return verifyCheckoutSignature({
    expected,
    checkout,
    secret: SECRET,
    ...overrides,
  });
}

function validate(overrides = {}) {
  return validateCapturedPayment({
    expected,
    paymentId,
    payment,
    ...overrides,
  });
}

// ========================================
// SIGNATURE TESTS
// ========================================

test("Valid payment signature is accepted", () => {
  assert.equal(
    verify(),
    paymentId
  );
});

test("Invalid payment signature is rejected", () => {
  assert.throws(
    () =>
      verify({
        checkout: {
          ...checkout,
          razorpay_signature: "0".repeat(64),
        },
      }),
    /signature verification failed/
  );
});

test("Malformed signature is rejected", () => {
  assert.throws(
    () =>
      verify({
        checkout: {
          ...checkout,
          razorpay_signature: "invalid",
        },
      }),
    /signature format/
  );
});

test("Different checkout order ID is rejected", () => {
  assert.throws(
    () =>
      verify({
        checkout: {
          ...checkout,
          razorpay_order_id: "order_Other123",
        },
      }),
    /order ID mismatch/
  );
});

test("Invalid payment ID is rejected", () => {
  assert.throws(
    () =>
      verify({
        checkout: {
          ...checkout,
          razorpay_payment_id: "invalid",
        },
      }),
    /Invalid payment ID/
  );
});

test("Missing payment secret is rejected", () => {
  assert.throws(
    () =>
      verify({
        secret: "",
      }),
    /not configured/
  );
});

// ========================================
// CAPTURED PAYMENT TESTS
// ========================================

test("Valid captured payment is accepted", () => {
  const result = validate();

  assert.equal(result.verified, true);

  assert.equal(result.amount, 15000);

  assert.equal(result.currency, "INR");

  assert.equal(result.status, "captured");
});

test("Different payment ID is rejected", () => {
  assert.throws(
    () =>
      validate({
        payment: {
          ...payment,
          id: "pay_Other123",
        },
      }),
    /Payment ID mismatch/
  );
});

test("Payment from another order is rejected", () => {
  assert.throws(
    () =>
      validate({
        payment: {
          ...payment,
          order_id: "order_Other123",
        },
      }),
    /different order/
  );
});

test("Incorrect payment amount is rejected", () => {
  assert.throws(
    () =>
      validate({
        payment: {
          ...payment,
          amount: 100,
        },
      }),
    /amount mismatch/
  );
});

test("Incorrect currency is rejected", () => {
  assert.throws(
    () =>
      validate({
        payment: {
          ...payment,
          currency: "USD",
        },
      }),
    /currency mismatch/
  );
});

test("Authorized payment is not accepted as captured", () => {
  assert.throws(
    () =>
      validate({
        payment: {
          ...payment,
          status: "authorized",
        },
      }),
    /not been captured/
  );
});

test("Failed payment is rejected", () => {
  assert.throws(
    () =>
      validate({
        payment: {
          ...payment,
          status: "failed",
        },
      }),
    /not been captured/
  );
});

test("Missing payment details are rejected", () => {
  assert.throws(
    () =>
      validate({
        payment: null,
      }),
    /details not found/
  );
});

test("Refunded payment is rejected", () => {
  assert.throws(
    () =>
      validate({
        payment: {
          ...payment,
          amount_refunded: 15000,
        },
      }),
    /refunded/
  );
});

test("Invalid stored amount is rejected", () => {
  assert.throws(
    () =>
      validate({
        expected: {
          ...expected,
          amount: 0,
        },
      }),
    /Invalid expected payment amount/
  );
});