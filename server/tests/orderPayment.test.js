
import dotenv from "dotenv";
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";

import { Order, Inventory } from "../src/models/index.js";

import { STATUS } from "../src/constants/index.js";

import { finalizeCapturedOrder } from "../src/services/orderPayment.service.js";

// ========================================
// LOAD TEST ENVIRONMENT
// ========================================

const config = dotenv.config({
  path: new URL("../.env.test", import.meta.url),
  override: false,
});

const settings = config.parsed || {};

const enabled = process.env.RUN_ORDER_TESTS === "1";

const objectId = () => new mongoose.Types.ObjectId();

// ========================================
// CREATE TEST FIXTURE
// ========================================

async function createFixture({
  stock = 10,
  qty = 2,
  secondItem = false,
} = {}) {
  const user = objectId();
  const branch = objectId();
  const product = objectId();

  const items = [
    {
      product,
      sku: "test-sku",
      qty,
    },
  ];

  const inventory = await Inventory.create({
    branch,
    product,
    sku: "test-sku",
    stock,
  });

  // Stock from another branch

  const otherInventory = await Inventory.create({
    branch: objectId(),
    product,
    sku: "test-sku",
    stock: 50,
  });

  if (secondItem) {
    const otherProduct = objectId();

    items.push({
      product: otherProduct,
      sku: "second-sku",
      qty: 5,
    });

    // Insufficient stock for second item

    await Inventory.create({
      branch,
      product: otherProduct,
      sku: "second-sku",
      stock: 1,
    });
  }

  const order = await Order.create({
    user,
    branch,
    items,
    total: 150,

    razorpayOrder:
      "order_" + objectId().toString(),

    status: STATUS.PENDING,

    statusHistory: [
      {
        status: STATUS.PENDING,
        at: new Date(),
      },
    ],
  });

  return {
    order,
    user,
    inventory,
    otherInventory,

    paymentId:
      "pay_" + objectId().toString(),
  };
}

// ========================================
// ORDER TRANSACTION TESTS
// ========================================

test(
  "Atomic order payment processing",

  {
    skip: !enabled,
  },

  async (t) => {
    // ====================================
    // VALIDATE TEST ENVIRONMENT
    // ====================================

    assert.ok(
      !config.error,
      "Unable to load .env.test"
    );

    assert.equal(
      settings.NODE_ENV,
      "test",
      "NODE_ENV must be test"
    );

    const mongoUri = settings.MONGODB_URI?.trim();

    assert.ok(
      mongoUri,
      "Test MONGODB_URI is required"
    );

    assert.ok(
      mongoUri.startsWith("mongodb://") ||
        mongoUri.startsWith("mongodb+srv://"),
      "Invalid test MongoDB URI"
    );

    // ====================================
    // RANDOM ISOLATED DATABASE
    // ====================================

    const dbName =
      "bartwal_pay_test_" +
      crypto.randomBytes(8).toString("hex");

    // ====================================
    // AUTOMATIC DATABASE CLEANUP
    // ====================================

    t.after(async () => {
      try {
        if (
          mongoose.connection.readyState === 1 &&
          mongoose.connection.name === dbName &&
          /^bartwal_pay_test_[a-f0-9]{16}$/.test(
            dbName
          )
        ) {
          await mongoose.connection.dropDatabase();

          console.log(
            "Temporary test database removed:",
            dbName
          );
        }
      } finally {
        await mongoose.disconnect();

        console.log("MongoDB disconnected");
      }
    });

    // ====================================
    // CONNECT TEST DATABASE
    // ====================================

    await mongoose.connect(mongoUri, {
      dbName,
      autoIndex: false,
      serverSelectionTimeoutMS: 15000,
    });

    assert.equal(
      mongoose.connection.name,
      dbName,
      "Unsafe database connection"
    );

    console.log(
      "Isolated test database:",
      dbName
    );

    // ====================================
    // CREATE COLLECTIONS AND INDEXES
    // ====================================

    await Order.createCollection();
    await Inventory.createCollection();

    await Order.createIndexes();
    await Inventory.createIndexes();

    // ====================================
    // TEST 1
    // SUCCESSFUL PAYMENT
    // ====================================

    await t.test(
      "Successful payment deducts assigned branch stock",

      async () => {
        const fixture = await createFixture();

        const result = await finalizeCapturedOrder({
          order: fixture.order,
          userId: fixture.user,
          paymentId: fixture.paymentId,
        });

        assert.equal(
          result.status,
          STATUS.PAID
        );

        const stock = await Inventory.findById(
          fixture.inventory._id
        );

        assert.equal(stock.stock, 8);

        const otherStock = await Inventory.findById(
          fixture.otherInventory._id
        );

        assert.equal(otherStock.stock, 50);
      }
    );

    // ====================================
    // TEST 2
    // CONCURRENT PAYMENT REQUESTS
    // ====================================

    await t.test(
      "Concurrent requests deduct stock only once",

      async () => {
        const fixture = await createFixture();

        const input = {
          order: fixture.order,
          userId: fixture.user,
          paymentId: fixture.paymentId,
        };

        await Promise.all([
          finalizeCapturedOrder(input),
          finalizeCapturedOrder(input),
        ]);

        const stock = await Inventory.findById(
          fixture.inventory._id
        );

        assert.equal(stock.stock, 8);

        const order = await Order.findById(
          fixture.order._id
        );

        assert.equal(
          order.status,
          STATUS.PAID
        );

        assert.equal(
          order.statusHistory.filter(
            (entry) =>
              entry.status === STATUS.PAID
          ).length,
          1
        );
      }
    );

    // ====================================
    // TEST 3
    // INSUFFICIENT STOCK ROLLBACK
    // ====================================

    await t.test(
      "Insufficient stock rolls back all inventory changes",

      async () => {
        const fixture = await createFixture({
          secondItem: true,
        });

        await assert.rejects(
          () =>
            finalizeCapturedOrder({
              order: fixture.order,
              userId: fixture.user,
              paymentId: fixture.paymentId,
            }),

          /Stock unavailable/
        );

        const stock = await Inventory.findById(
          fixture.inventory._id
        );

        // First stock deduction must
        // also have been rolled back.

        assert.equal(stock.stock, 10);

        const order = await Order.findById(
          fixture.order._id
        );

        assert.equal(
          order.status,
          STATUS.PENDING
        );

        assert.ok(!order.paymentId);

        assert.equal(
          order.paymentReview.paymentId,
          fixture.paymentId
        );
      }
    );

    // ====================================
    // TEST 4
    // UNAUTHORIZED USER
    // ====================================

    await t.test(
      "Another user cannot finalize the order",

      async () => {
        const fixture = await createFixture();

        await assert.rejects(
          () =>
            finalizeCapturedOrder({
              order: fixture.order,
              userId: objectId(),
              paymentId: fixture.paymentId,
            }),

          /Order payment conflict/
        );

        const stock = await Inventory.findById(
          fixture.inventory._id
        );

        assert.equal(stock.stock, 10);
      }
    );

    // ====================================
    // TEST 5
    // DUPLICATE PAYMENT ID
    // ====================================

    await t.test(
      "Duplicate payment ID is rejected by database",

      async () => {
        const first = await createFixture();

        const second = await createFixture();

        await finalizeCapturedOrder({
          order: first.order,
          userId: first.user,
          paymentId: first.paymentId,
        });

        // Direct database test of unique index

        await assert.rejects(
          () =>
            Order.updateOne(
              {
                _id: second.order._id,
              },
              {
                $set: {
                  paymentId: first.paymentId,
                },
              }
            ),

          (error) => error.code === 11000
        );
      }
    );
  }
);
