import test from "node:test";

import assert from "node:assert/strict";

import crypto from "node:crypto";

// ========================================
// LOCAL MOCK ENVIRONMENT
// ========================================

// These are dummy test values.
// No real credentials or database connections.

process.env.NODE_ENV = "test";

process.env.MONGODB_URI =
  "mongodb://127.0.0.1:27017/bartwal_webhook_test";

process.env.CORS_ORIGINS =
  "http://localhost:5173,http://localhost:5174";

process.env.JWT_SECRET =
  "local-integration-test-secret-not-for-production";

// Import after configuring test environment.

const { createApp } = await import(
  "../src/app.js"
);

// ========================================
// TEST CONSTANTS
// ========================================

const SECRET =
  "local-app-webhook-integration-secret";

const EVENT = {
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
// GENERATE LOCAL TEST SIGNATURE
// ========================================

function sign(body) {
  return crypto
    .createHmac("sha256", SECRET)
    .update(body)
    .digest("hex");
}

// ========================================
// MOCK PAYMENT AND ORDER
// ========================================

function createFixture() {
  const order = {
    _id: "mock-order",

    user: "mock-user",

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
  let lookups = 0;

  const dependencies = {
    secret: SECRET,

    findOrder: async (id) => {
      lookups++;

      return id === order.razorpayOrder
        ? order
        : null;
    },

    fetchPayment: async () => {
      return payment;
    },

    finalizeOrder: async ({
      paymentId,
    }) => {
      finalized++;

      order.paymentId = paymentId;

      order.paidAt = new Date();

      order.status = "paid";

      return order;
    },
  };

  return {
    order,

    payment,

    dependencies,

    getFinalized: () => finalized,

    getLookups: () => lookups,
  };
}

// ========================================
// START FULL EXPRESS APPLICATION
// ========================================

async function startApp(t, fixture) {
  const app = createApp({
    paymentWebhookDependencies:
      fixture.dependencies,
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
      new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });

        server.closeAllConnections();
      })
  );

  return (
    `http://127.0.0.1:${server.address().port}`
  );
}

// ========================================
// SEND LOCAL WEBHOOK REQUEST
// ========================================

async function sendWebhook(
  url,
  body,
  signature = sign(body)
) {
  return fetch(
    `${url}/api/v1/webhooks/payment`,

    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        "X-Razorpay-Signature":
          signature,
      },

      body,

      signal:
        AbortSignal.timeout(10000),
    }
  );
}

// ========================================
// TEST 1 — FULL APPLICATION WEBHOOK
// ========================================

test(
  "Full application accepts signed raw webhook",

  async (t) => {
    const fixture = createFixture();

    const url = await startApp(
      t,
      fixture
    );

    const body = Buffer.from(
      JSON.stringify(EVENT, null, 2)
    );

    const response = await sendWebhook(
      url,
      body
    );

    assert.equal(
      response.status,
      200
    );

    const result = await response.json();

    assert.equal(
      result.success,
      true
    );

    assert.equal(
      result.data.status,
      "processed"
    );

    assert.equal(
      fixture.getFinalized(),
      1
    );
  }
);

// ========================================
// TEST 2 — INVALID SIGNATURE
// ========================================

test(
  "Full application rejects invalid webhook signature",

  async (t) => {
    const fixture = createFixture();

    const url = await startApp(
      t,
      fixture
    );

    const body = Buffer.from(
      JSON.stringify(EVENT)
    );

    const response = await sendWebhook(
      url,
      body,
      "0".repeat(64)
    );

    assert.equal(
      response.status,
      400
    );

    await response.json();

    assert.equal(
      fixture.getFinalized(),
      0
    );

    assert.equal(
      fixture.getLookups(),
      0
    );
  }
);

// ========================================
// TEST 3 — DUPLICATE EVENT
// ========================================

test(
  "Full application prevents duplicate webhook finalization",

  async (t) => {
    const fixture = createFixture();

    const url = await startApp(
      t,
      fixture
    );

    const body = Buffer.from(
      JSON.stringify(EVENT)
    );

    const first = await sendWebhook(
      url,
      body
    );

    assert.equal(
      first.status,
      200
    );

    await first.json();

    const second = await sendWebhook(
      url,
      body
    );

    assert.equal(
      second.status,
      200
    );

    const result = await second.json();

    assert.equal(
      result.data.status,
      "already_processed"
    );

    assert.equal(
      fixture.getFinalized(),
      1
    );
  }
);

// ========================================
// TEST 4 — MODIFIED RAW BODY
// ========================================

test(
  "Full application rejects modified raw webhook body",

  async (t) => {
    const fixture = createFixture();

    const url = await startApp(
      t,
      fixture
    );

    const original = Buffer.from(
      JSON.stringify(EVENT)
    );

    const modified = Buffer.from(
      JSON.stringify(EVENT) + " "
    );

    const response = await sendWebhook(
      url,
      modified,
      sign(original)
    );

    assert.equal(
      response.status,
      400
    );

    await response.json();

    assert.equal(
      fixture.getFinalized(),
      0
    );
  }
);

// ========================================
// TEST 5 — NORMAL JSON PARSER
// ========================================

test(
  "Regular API still rejects malformed JSON",

  async (t) => {
    const fixture = createFixture();

    const url = await startApp(
      t,
      fixture
    );

    const response = await fetch(
      `${url}/api/v1/orders`,

      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",
        },

        body: '{"items":',

        signal:
          AbortSignal.timeout(10000),
      }
    );

    assert.equal(
      response.status,
      400
    );

    const result = await response.json();

    assert.equal(
      result.success,
      false
    );

    assert.equal(
      result.message,
      "Invalid JSON data"
    );
  }
);