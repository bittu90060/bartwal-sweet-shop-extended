import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import express from "express";

import {
  processPaymentWebhook,
} from "../src/services/webhook.service.js";

import {
  createPaymentWebhookRouter,
} from "../src/routes/paymentWebhook.js";

// ========================================
// MOCK WEBHOOK CONFIGURATION
// ========================================

// Dummy secret for local tests only.

const SECRET =
  "local-webhook-test-secret";

const event = {
  event: "payment.captured",

  payload: {
    payment: {
      entity: {
        id: "pay_Test123",

        order_id: "order_Test123",
      },
    },
  },
};

// ========================================
// MOCK SIGNATURE
// ========================================

function sign(rawBody) {
  return crypto
    .createHmac("sha256", SECRET)
    .update(rawBody)
    .digest("hex");
}

// ========================================
// MOCK DEPENDENCIES
// ========================================

function createFixture() {
  const order = {
    _id: "test-order",

    user: "test-user",

    razorpayOrder: "order_Test123",

    total: 150,

    status: "pending",
  };

  const payment = {
    id: "pay_Test123",

    order_id: "order_Test123",

    amount: 15000,

    currency: "INR",

    status: "captured",

    amount_refunded: 0,
  };

  let finalized = 0;

  const dependencies = {
    secret: SECRET,

    findOrder: async (id) => {
      return id === order.razorpayOrder
        ? order
        : null;
    },

    fetchPayment: async () => payment,

    finalizeOrder: async ({
      paymentId,
    }) => {
      finalized++;

      order.paymentId = paymentId;

      order.status = "paid";

      order.paidAt = new Date();

      return order;
    },
  };

  return {
    order,

    payment,

    dependencies,

    getFinalized: () => finalized,
  };
}

// ========================================
// PROCESS MOCK EVENT
// ========================================

async function processEvent(
  fixture,
  data = event,
  overrides = {}
) {
  const rawBody = Buffer.from(
    JSON.stringify(data)
  );

  return processPaymentWebhook({
    ...fixture.dependencies,

    rawBody,

    signature: sign(rawBody),

    ...overrides,
  });
}

// ========================================
// TEST 1 — VALID WEBHOOK
// ========================================

test(
  "Valid captured payment webhook is processed",

  async () => {
    const fixture = createFixture();

    const result =
      await processEvent(fixture);

    assert.equal(
      result.status,
      "processed"
    );

    assert.equal(
      fixture.getFinalized(),
      1
    );
  }
);

// ========================================
// TEST 2 — DUPLICATE EVENT
// ========================================

test(
  "Duplicate payment webhook is not processed twice",

  async () => {
    const fixture = createFixture();

    await processEvent(fixture);

    const result =
      await processEvent(fixture);

    assert.equal(
      result.status,
      "already_processed"
    );

    assert.equal(
      fixture.getFinalized(),
      1
    );
  }
);

// ========================================
// TEST 3 — WRONG SIGNATURE
// ========================================

test(
  "Invalid webhook signature is rejected",

  async () => {
    const fixture = createFixture();

    await assert.rejects(
      () =>
        processEvent(fixture, event, {
          signature: "0".repeat(64),
        }),

      /signature verification failed/
    );

    assert.equal(
      fixture.getFinalized(),
      0
    );
  }
);

// ========================================
// TEST 4 — MISSING SIGNATURE
// ========================================

test(
  "Missing webhook signature is rejected",

  async () => {
    await assert.rejects(
      () =>
        processEvent(
          createFixture(),

          event,

          {
            signature: undefined,
          }
        ),

      /signature format/
    );
  }
);

// ========================================
// TEST 5 — ALTERED REQUEST BODY
// ========================================

test(
  "Modified webhook body is rejected",

  async () => {
    const original = Buffer.from(
      JSON.stringify(event)
    );

    const modified = Buffer.from(
      JSON.stringify(event) + " "
    );

    await assert.rejects(
      () =>
        processEvent(
          createFixture(),

          event,

          {
            rawBody: modified,

            signature: sign(original),
          }
        ),

      /signature verification failed/
    );
  }
);

// ========================================
// TEST 6 — UNSUPPORTED EVENT
// ========================================

test(
  "Unsupported payment event is ignored",

  async () => {
    const fixture = createFixture();

    const result =
      await processEvent(fixture, {
        event: "payment.failed",
      });

    assert.equal(
      result.status,
      "ignored"
    );

    assert.equal(
      fixture.getFinalized(),
      0
    );
  }
);

// ========================================
// TEST 7 — ORDER NOT FOUND
// ========================================

test(
  "Unknown order is rejected",

  async () => {
    await assert.rejects(
      () =>
        processEvent(
          createFixture(),

          event,

          {
            findOrder: async () => null,
          }
        ),

      /order not found/
    );
  }
);

// ========================================
// TEST 8 — PAYMENT AMOUNT
// ========================================

test(
  "Incorrect payment amount is rejected",

  async () => {
    const fixture = createFixture();

    fixture.payment.amount = 100;

    await assert.rejects(
      () => processEvent(fixture),

      /amount mismatch/
    );

    assert.equal(
      fixture.getFinalized(),
      0
    );
  }
);

// ========================================
// TEST 9 — PAYMENT STATUS
// ========================================

test(
  "Uncaptured payment is rejected",

  async () => {
    const fixture = createFixture();

    fixture.payment.status =
      "authorized";

    await assert.rejects(
      () => processEvent(fixture),

      /not been captured/
    );
  }
);

// ========================================
// TEST 10 — MISSING PAYMENT DETAILS
// ========================================

test(
  "Incomplete webhook payload is rejected",

  async () => {
    await assert.rejects(
      () =>
        processEvent(
          createFixture(),

          {
            event: "payment.captured",
          }
        ),

      /Invalid webhook payment details/
    );
  }
);

// ========================================
// TEST 11 — LOCAL HTTP ENDPOINT
// ========================================

test(
  "Local webhook endpoint accepts signed raw JSON",

  async (t) => {
    const fixture = createFixture();

    const app = express();

    // Raw webhook middleware must be
    // mounted before general JSON parsing.

    app.use(
      "/api/v1",

      createPaymentWebhookRouter(
        fixture.dependencies
      )
    );

    app.use(express.json());

    app.use((error, req, res, next) => {
      res
        .status(error.status || 500)
        .json({
          success: false,

          message: error.message,
        });
    });

    const server = await new Promise(
      (resolve, reject) => {
        const instance = app.listen(
          0,

          "127.0.0.1",

          () => resolve(instance)
        );

        instance.once("error", reject);
      }
    );

    t.after(
      () =>
        new Promise((resolve) => {
          server.close(resolve);
        })
    );

    const rawBody = Buffer.from(
      JSON.stringify(event)
    );

    const port = server.address().port;

    const response = await fetch(
      `http://127.0.0.1:${port}/api/v1/webhooks/payment`,

      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          "X-Razorpay-Signature":
            sign(rawBody),
        },

        body: rawBody,

        signal:
          AbortSignal.timeout(10000),
      }
    );

    assert.equal(
      response.status,
      200
    );

    const json = await response.json();

    assert.equal(
      json.success,
      true
    );

    assert.equal(
      json.data.status,
      "processed"
    );
  }
);