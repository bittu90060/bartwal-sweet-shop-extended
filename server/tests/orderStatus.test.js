import test from "node:test";
import assert from "node:assert/strict";

import {
  ROLES,
  STATUS,
} from "../src/constants/index.js";

import {
  getOrderScope,
  getNextOrderStatus,
  assertOrderStatusTransition,
} from "../src/services/orderStatus.service.js";

// ========================================
// MOCK ORDER DATA
// ========================================

const ORDER_ID =
  "000000000000000000000001";

const BRANCH_ID =
  "000000000000000000000002";

const paidOrder = {
  status: STATUS.PAID,

  paymentId: "pay_Test123",

  paidAt: new Date(),
};

// ========================================
// TEST 1
// ========================================

test("Paid order can enter packing", () => {
  assert.equal(
    assertOrderStatusTransition(
      paidOrder,
      STATUS.PACKING
    ),

    true
  );
});

// ========================================
// TEST 2
// ========================================

test("Packing can enter delivery", () => {
  assert.equal(
    assertOrderStatusTransition(
      {
        ...paidOrder,

        status: STATUS.PACKING,
      },

      STATUS.OUT
    ),

    true
  );
});

// ========================================
// TEST 3
// ========================================

test("Out for delivery can become delivered", () => {
  assert.equal(
    assertOrderStatusTransition(
      {
        ...paidOrder,

        status: STATUS.OUT,
      },

      STATUS.DELIVERED
    ),

    true
  );
});

// ========================================
// TEST 4
// ========================================

test("Pending cannot be manually marked paid", () => {
  assert.throws(
    () =>
      assertOrderStatusTransition(
        {
          status: STATUS.PENDING,
        },

        STATUS.PAID
      ),

    /Invalid order status transition/
  );
});

// ========================================
// TEST 5
// ========================================

test("Order cannot skip delivery stages", () => {
  assert.throws(
    () =>
      assertOrderStatusTransition(
        paidOrder,

        STATUS.DELIVERED
      ),

    /Invalid order status transition/
  );
});

// ========================================
// TEST 6
// ========================================

test("Delivered order cannot move backward", () => {
  assert.throws(
    () =>
      assertOrderStatusTransition(
        {
          ...paidOrder,

          status: STATUS.DELIVERED,
        },

        STATUS.PACKING
      ),

    /Invalid order status transition/
  );
});

// ========================================
// TEST 7
// ========================================

test("Cancelled order has no next status", () => {
  assert.equal(
    getNextOrderStatus(
      STATUS.CANCELLED
    ),

    null
  );
});

// ========================================
// TEST 8
// ========================================

test("Order without payment cannot advance", () => {
  assert.throws(
    () =>
      assertOrderStatusTransition(
        {
          status: STATUS.PAID,
        },

        STATUS.PACKING
      ),

    /payment is not confirmed/
  );
});

// ========================================
// TEST 9
// ========================================

test("Order awaiting reconciliation cannot advance", () => {
  assert.throws(
    () =>
      assertOrderStatusTransition(
        {
          ...paidOrder,

          paymentReview: {
            paymentId: "pay_Test123",
          },
        },

        STATUS.PACKING
      ),

    /payment reconciliation/
  );
});

// ========================================
// TEST 10
// ========================================

test("Admin has unrestricted branch scope", () => {
  const scope = getOrderScope({
    orderId: ORDER_ID,

    user: {
      role: ROLES.ADMIN,
    },
  });

  assert.deepEqual(scope, {
    _id: ORDER_ID,
  });
});

// ========================================
// TEST 11
// ========================================

test("Manager is restricted to assigned branch", () => {
  const scope = getOrderScope({
    orderId: ORDER_ID,

    user: {
      role: ROLES.MANAGER,

      branch: BRANCH_ID,
    },
  });

  assert.deepEqual(scope, {
    _id: ORDER_ID,

    branch: BRANCH_ID,
  });
});

// ========================================
// TEST 12
// ========================================

test("Manager without branch is rejected", () => {
  assert.throws(
    () =>
      getOrderScope({
        orderId: ORDER_ID,

        user: {
          role: ROLES.MANAGER,
        },
      }),

    /Branch assignment required/
  );
});

// ========================================
// TEST 13
// ========================================

test("Customer cannot change order status", () => {
  assert.throws(
    () =>
      getOrderScope({
        orderId: ORDER_ID,

        user: {
          role: ROLES.CUSTOMER,
        },
      }),

    /Staff access required/
  );
});

// ========================================
// TEST 14
// ========================================

test("Invalid order ID is rejected", () => {
  assert.throws(
    () =>
      getOrderScope({
        orderId: "invalid-id",

        user: {
          role: ROLES.ADMIN,
        },
      }),

    /Invalid order ID/
  );
});