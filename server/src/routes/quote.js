import express from "express";
import mongoose from "mongoose";

import {
  Product,
  Inventory,
} from "../models/index.js";

import {
  DELIVERY,
} from "../constants/delivery.js";

import {
  findNearestBranch,
  validateLocation,
} from "../services/delivery.service.js";

import {
  fail,
  ok,
  asyncHandler,
} from "./routeUtils.js";

import {
  protect,
} from "./authAccess.js";

const r = express.Router();

// ========================================
// CALCULATE CART QUOTE
// ========================================

export async function quote(body) {
  const {
    items,
    address,
  } = body || {};

  // ========================================
  // VALIDATE CART
  // ========================================

  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length > DELIVERY.MAX_CART_ITEMS
  ) {
    throw fail(
      400,
      "Invalid or empty cart"
    );
  }

  // ========================================
  // VALIDATE DELIVERY ADDRESS
  // ========================================

  const addressText =
    typeof address?.text === "string"
      ? address.text.trim()
      : "";

  const pincode =
    typeof address?.pincode === "string"
      ? address.pincode.trim()
      : "";

  if (
    !addressText ||
    addressText.length >
      DELIVERY.MAX_ADDRESS_LENGTH
  ) {
    throw fail(
      400,
      "Enter a valid delivery address"
    );
  }

  if (
    !/^[1-9]\d{5}$/.test(pincode)
  ) {
    throw fail(
      400,
      "Enter a valid 6-digit PIN code"
    );
  }

  // ========================================
  // VALIDATE DELIVERY COORDINATES
  // ========================================

  const location =
    validateLocation(
      address?.location
    );

  // ========================================
  // VALIDATE CART ITEMS
  // ========================================

  const seen = new Set();

  for (const item of items) {
    if (
      !item ||

      typeof item.product !== "string" ||

      !/^[a-f0-9]{24}$/i.test(item.product) ||

      !mongoose.isValidObjectId(
        item.product
      ) ||

      typeof item.sku !== "string" ||

      !item.sku.trim() ||

      !Number.isInteger(item.qty) ||

      item.qty < DELIVERY.MIN_QUANTITY ||

      item.qty > DELIVERY.MAX_QUANTITY
    ) {
      throw fail(
        400,
        "Invalid product, SKU or quantity"
      );
    }

    const key = JSON.stringify([
      item.product.toLowerCase(),
      item.sku,
    ]);

    if (seen.has(key)) {
      throw fail(
        400,
        "Duplicate cart item"
      );
    }

    seen.add(key);
  }

  // ========================================
  // FIND NEAREST BRANCH
  // ========================================

  const branch =
    await findNearestBranch(location);

  // ========================================
  // FETCH PRODUCTS FROM DATABASE
  // ========================================

  const products = await Product.find({
    _id: {
      $in: items.map(
        (item) => item.product
      ),
    },
  }).lean();

  const productMap = new Map(
    products.map((product) => [
      String(product._id),
      product,
    ])
  );

  const lines = [];

  // ========================================
  // CALCULATE ITEM PRICE
  // ========================================

  for (const item of items) {
    const product = productMap.get(
      item.product.toLowerCase()
    );

    if (!product) {
      throw fail(
        400,
        "Product not found"
      );
    }

    const variant =
      product.variants?.find(
        (value) =>
          value.sku === item.sku
      );

    if (!variant) {
      throw fail(
        400,
        "Invalid product variant"
      );
    }

    if (
      !Number.isFinite(variant.price) ||
      variant.price < 0
    ) {
      throw fail(
        500,
        "Invalid product price"
      );
    }

    lines.push({
      product: String(product._id),

      name: product.name,

      sku: variant.sku,

      weight: variant.weight,

      price: variant.price,

      qty: item.qty,
    });
  }

  // ========================================
  // CHECK SELECTED BRANCH INVENTORY
  // ========================================

  const inventory =
    await Inventory.find({
      branch: branch._id,

      $or: lines.map((line) => ({
        product: line.product,

        sku: line.sku,
      })),
    }).lean();

  // ========================================
  // CREATE INVENTORY LOOKUP
  // ========================================

  const stockMap = new Map();

  for (const entry of inventory) {
    const key = JSON.stringify([
      String(entry.product),
      entry.sku,
    ]);

    stockMap.set(
      key,
      entry.stock
    );
  }

  // ========================================
  // VERIFY STOCK AVAILABILITY
  // ========================================

  for (const line of lines) {
    const key = JSON.stringify([
      String(line.product),
      line.sku,
    ]);

    const available =
      stockMap.get(key) ?? 0;

    if (
      !Number.isFinite(available) ||
      available < line.qty
    ) {
      throw fail(
        409,
        `${line.name} (${line.weight}) has insufficient stock at the nearest branch`
      );
    }
  }

  // ========================================
  // CALCULATE SERVER TOTAL
  // ========================================

  const total = lines.reduce(
    (sum, item) =>
      sum +
      Math.round(item.price * 100) *
        item.qty,

    0
  ) / 100;

  if (total <= 0) {
    throw fail(
      400,
      "Invalid order total"
    );
  }

  // ========================================
  // RETURN DELIVERY QUOTE
  // ========================================

  return {
    branch: branch._id,

    branchName: branch.name,

    distanceKm: branch.distanceKm,

    estimatedMinutes:
      DELIVERY.ESTIMATED_MINUTES,

    items: lines,

    total,

    address: {
      text: addressText,

      pincode,

      location,
    },
  };
}

// ========================================
// CHECK DELIVERY API
// ========================================

r.post(
  "/quote",

  protect,

  asyncHandler(async (req, res) => {
    const result =
      await quote(req.body);

    return ok(res, result);
  })
);

// ========================================
// EXPORT ROUTER
// ========================================

export default r;