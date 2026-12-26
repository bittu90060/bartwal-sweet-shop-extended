import express from "express";
import mongoose from "mongoose";
import Razorpay from "razorpay";

import { Order } from "../models/index.js";

import { STATUS } from "../constants/index.js";

import {
  verifyCheckoutSignature,
  validateCapturedPayment,
} from "../services/payment.service.js";

import {
  finalizeCapturedOrder,
} from "../services/orderPayment.service.js";

import {
  fail,
  ok,
  asyncHandler,
} from "./routeUtils.js";

import { protect } from "./authAccess.js";

import { quote } from "./quote.js";

const r = express.Router();

// ========================================
// PAYMENT CONSTANTS
// ========================================

const PAYMENT = Object.freeze({
  CURRENCY: "INR",
  PAISE_PER_RUPEE: 100,
});

// ========================================
// EXISTING RAZORPAY TEST MODE CONFIGURATION
// ========================================

function getRazorpay() {
  const keyId =
    process.env.RAZORPAY_KEY_ID?.trim();

  const keySecret =
    process.env.RAZORPAY_SECRET?.trim();

  if (!keyId || !keySecret) {
    throw fail(
      503,
      "Payment service not configured"
    );
  }

  // Allow only Test Mode for this project

  if (!keyId.startsWith("rzp_test_")) {
    throw fail(
      503,
      "Only Razorpay Test Mode is allowed"
    );
  }

  return new Razorpay({
    key_id: keyId,

    key_secret: keySecret,
  });
}

// ========================================
// CREATE ORDER
// ========================================

r.post(
  "/orders",

  protect,

  asyncHandler(async (req, res) => {

    // ========================================
    // SERVER CALCULATED QUOTE
    // ========================================

    // Prices, stock, branch and delivery radius

    const result = await quote(req.body);

    const amount = Math.round(
      result.total *
        PAYMENT.PAISE_PER_RUPEE
    );

    // VALIDATE ORDER AMOUNT

    if (
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      throw fail(
        400,
        "Invalid order total"
      );
    }

    // ========================================
    // TASK 8.3 — DELIVERY ESTIMATE SNAPSHOT
    // ========================================

    const deliveryEstimate = {
      estimatedMinutes:
        Number.isInteger(
          result.estimatedMinutes
        ) &&
        result.estimatedMinutes >= 1 &&
        result.estimatedMinutes <= 1440
          ? result.estimatedMinutes
          : undefined,

      branchName:
        typeof result.branchName === "string"
          ? result.branchName.trim()
          : undefined,

      distanceKm:
        Number.isFinite(result.distanceKm) &&
        result.distanceKm >= 0
          ? result.distanceKm
          : undefined,
    };

    // ========================================
    // EXISTING TEST MODE ORDER CREATION
    // ========================================

    const razorpay = getRazorpay();

    // Generate MongoDB order ID

    const orderId =
      new mongoose.Types.ObjectId();

    // Create existing Razorpay test order

    const payment =
      await razorpay.orders.create({
        amount,

        currency: PAYMENT.CURRENCY,

        receipt: orderId.toString(),
      });

    // ========================================
    // SAVE ORDER SNAPSHOT
    // ========================================

    const order = await Order.create({
      _id: orderId,

      // CUSTOMER OWNER

      user: req.user.id,

      // ASSIGNED DELIVERY BRANCH

      branch: result.branch,

      // SERVER CALCULATED PRODUCT DETAILS

      items: result.items,

      // DELIVERY ADDRESS AND GEOJSON LOCATION

      address: result.address,

      // SERVER CALCULATED TOTAL

      total: result.total,

      // ========================================
      // TASK 8.3 — SAVE DELIVERY ESTIMATE
      // ========================================

      deliveryEstimate,

      // PAYMENT REFERENCE

      razorpayOrder: payment.id,

      // INITIAL ORDER STATUS

      status: STATUS.PENDING,

      // INITIAL STATUS HISTORY

      statusHistory: [
        {
          status: STATUS.PENDING,

          at: new Date(),
        },
      ],
    });

    // ========================================
    // RETURN ORDER RESPONSE
    // ========================================

    return ok(res, {
      order,

      key: process.env.RAZORPAY_KEY_ID.trim(),

      payment,

      delivery: {
        branch: result.branch,

        branchName: result.branchName,

        distanceKm: result.distanceKm,

        estimatedMinutes:
          result.estimatedMinutes,
      },
    });
  })
);

// ========================================
// VERIFY ORDER PAYMENT
// EXISTING TEST MODE IMPLEMENTATION
// ========================================

r.post(
  "/orders/:id/verify",

  protect,

  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // ========================================
    // VALIDATE ORDER ID
    // ========================================

    if (!/^[a-f0-9]{24}$/i.test(id)) {
      throw fail(
        400,
        "Invalid order ID"
      );
    }

    // ========================================
    // VERIFY ORDER OWNERSHIP
    // ========================================

    const order = await Order.findOne({
      _id: id,

      user: req.user.id,
    });

    if (!order) {
      throw fail(
        404,
        "Order not found"
      );
    }

    // EXISTING TEST MODE CONFIGURATION

    const razorpay = getRazorpay();

    // ========================================
    // TRUSTED ORDER INFORMATION
    // ========================================

    const expected = {
      orderId: order.razorpayOrder,

      amount: Math.round(
        order.total *
          PAYMENT.PAISE_PER_RUPEE
      ),

      currency: PAYMENT.CURRENCY,
    };

    // ========================================
    // VERIFY PAYMENT SIGNATURE
    // ========================================

    const paymentId =
      verifyCheckoutSignature({
        expected,

        checkout: req.body,

        secret:
          process.env.RAZORPAY_SECRET.trim(),
      });

    // ========================================
    // IDEMPOTENT PAYMENT RESPONSE
    // ========================================

    if (order.paymentId) {
      if (
        order.paymentId === paymentId &&
        order.paidAt
      ) {
        return ok(res, order);
      }

      throw fail(
        409,
        "Order already has a payment"
      );
    }

    // ========================================
    // FETCH TRUSTED TEST PAYMENT DETAILS
    // ========================================

    const payment =
      await razorpay.payments.fetch(
        paymentId
      );

    // ========================================
    // VALIDATE CAPTURED PAYMENT
    // ========================================

    validateCapturedPayment({
      expected,

      paymentId,

      payment,
    });

    // ========================================
    // FINALIZE ORDER AND INVENTORY
    // ========================================

    const verifiedOrder =
      await finalizeCapturedOrder({
        order,

        userId: req.user.id,

        paymentId,
      });

    return ok(res, verifiedOrder);
  })
);

// ========================================
// GET CUSTOMER ORDERS
// ========================================

r.get(
  "/orders",

  protect,

  asyncHandler(async (req, res) => {

    // Customers can access only their own orders

    const orders = await Order.find({
      user: req.user.id,
    }).sort("-createdAt");

    return ok(res, orders);
  })
);

// ========================================
// GET SINGLE CUSTOMER ORDER
// ========================================

r.get(
  "/orders/:id",

  protect,

  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // VALIDATE ORDER ID

    if (!/^[a-f0-9]{24}$/i.test(id)) {
      throw fail(
        400,
        "Invalid order ID"
      );
    }

    // VERIFIED ORDER OWNER

    const order = await Order.findOne({
      _id: id,

      user: req.user.id,
    });

    if (!order) {
      throw fail(
        404,
        "Order not found"
      );
    }

    // Returns saved order information:
    // Delivery estimate
    // Assigned branch
    // Delivery address
    // Order status
    // Status history
    // Recorded payment date

    return ok(res, order);
  })
);

export default r;