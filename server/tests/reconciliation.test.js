import test from "node:test";
import assert from "node:assert/strict";

import {
  classifyOrderPayment,
  createReconciliationReport,
} from "../src/services/reconciliation.service.js";

import { STATUS } from "../src/constants/index.js";

const paidOrder = {
  _id: "test-order-001",
  status: STATUS.PAID,
  total: 850,
  paymentId: "pay_mock001",
  paidAt: new Date(),
};

test("Paid order is confirmed", () => {
  assert.equal(
    classifyOrderPayment(paidOrder),
    "confirmed"
  );
});

test("Packing order is confirmed", () => {
  assert.equal(
    classifyOrderPayment({
      ...paidOrder,
      status: STATUS.PACKING,
    }),
    "confirmed"
  );
});

test("Delivered order is confirmed", () => {
  assert.equal(
    classifyOrderPayment({
      ...paidOrder,
      status: STATUS.DELIVERED,
    }),
    "confirmed"
  );
});

test("Unpaid order remains pending", () => {
  assert.equal(
    classifyOrderPayment({
      status: STATUS.PENDING,
    }),
    "pending"
  );
});

test("Order awaiting reconciliation requires review", () => {
  assert.equal(
    classifyOrderPayment({
      status: STATUS.PENDING,

      paymentReview: {
        paymentId: "pay_mock002",
        reason: "Stock unavailable",
      },
    }),
    "requires_review"
  );
});

test("Paid order without payment ID is inconsistent", () => {
  assert.equal(
    classifyOrderPayment({
      ...paidOrder,
      paymentId: null,
    }),
    "inconsistent"
  );
});

test("Paid order without payment date is inconsistent", () => {
  assert.equal(
    classifyOrderPayment({
      ...paidOrder,
      paidAt: null,
    }),
    "inconsistent"
  );
});

test("Invalid payment date is rejected", () => {
  assert.equal(
    classifyOrderPayment({
      ...paidOrder,
      paidAt: "invalid",
    }),
    "inconsistent"
  );
});

test("Pending order with payment ID is inconsistent", () => {
  assert.equal(
    classifyOrderPayment({
      status: STATUS.PENDING,
      paymentId: "pay_mock003",
    }),
    "inconsistent"
  );
});

test("Cancelled unpaid order is detected", () => {
  assert.equal(
    classifyOrderPayment({
      status: STATUS.CANCELLED,
    }),
    "cancelled"
  );
});

test("Cancelled paid order requires review", () => {
  assert.equal(
    classifyOrderPayment({
      ...paidOrder,
      status: STATUS.CANCELLED,
    }),
    "requires_review"
  );
});

test("Unknown order status is invalid", () => {
  assert.equal(
    classifyOrderPayment({
      status: "unknown",
    }),
    "invalid"
  );
});

test("Missing order is invalid", () => {
  assert.equal(
    classifyOrderPayment(null),
    "invalid"
  );
});

test("Reconciliation report does not modify orders", () => {
  const original = Object.freeze({
    ...paidOrder,
  });

  const report = createReconciliationReport([
    original,
  ]);

  assert.equal(
    report[0].reconciliation,
    "confirmed"
  );

  assert.equal(
    original.status,
    STATUS.PAID
  );
});