import mongoose from "mongoose";

import {
  Order,
  Inventory,
} from "../models/index.js";

import {
  STATUS,
} from "../constants/index.js";

import {
  fail,
} from "../routes/routeUtils.js";

// ========================================
// CHECK COMPLETED PAYMENT
// ========================================

function isCompleted(order, paymentId) {
  return (
    order &&
    order.paymentId === paymentId &&
    Boolean(order.paidAt)
  );
}

// ========================================
// FINALIZE CAPTURED ORDER
// ========================================

// Call only after server-side signature and
// captured payment validation have succeeded.

export async function finalizeCapturedOrder({
  order,
  userId,
  paymentId,
}) {
  const scope = {
    _id: order._id,

    user: userId,

    razorpayOrder: order.razorpayOrder,

    total: order.total,
  };

  // ======================================
  // RECORD CAPTURED PAYMENT
  // ======================================

  // This record intentionally exists outside
  // the inventory transaction.

  const recorded =
    await Order.findOneAndUpdate(
      {
        ...scope,

        paymentId: null,

        $or: [
          {
            "paymentReview.paymentId": null,
          },
          {
            "paymentReview.paymentId": paymentId,
          },
        ],
      },

      {
        $set: {
          paymentReview: {
            paymentId,

            reason: "captured_awaiting_fulfillment",

            detectedAt: new Date(),
          },
        },
      },

      {
        returnDocument: "after",

        runValidators: true,
      }
    );

  // Already processed by another request

  if (!recorded) {
    const current =
      await Order.findOne(scope);

    if (isCompleted(current, paymentId)) {
      return current;
    }

    throw fail(
      409,
      "Order payment conflict"
    );
  }

  // ======================================
  // START ATOMIC TRANSACTION
  // ======================================

  let verifiedOrder;

  try {
    await mongoose.connection.transaction(
      async (session) => {
        const now = new Date();

        // Claim pending order exactly once

        const updated =
          await Order.findOneAndUpdate(
            {
              ...scope,

              status: STATUS.PENDING,

              paymentId: null,

              "paymentReview.paymentId":
                paymentId,
            },

            {
              $set: {
                status: STATUS.PAID,

                paymentId,

                paidAt: now,
              },

              $push: {
                statusHistory: {
                  status: STATUS.PAID,

                  at: now,
                },
              },

              $unset: {
                paymentReview: 1,
              },
            },

            {
              session,

              returnDocument: "after",

              runValidators: true,
            }
          );

        // ================================
        // DUPLICATE VERIFICATION
        // ================================

        if (!updated) {
          const current =
            await Order.findOne(
              scope
            ).session(session);

          if (
            isCompleted(current, paymentId)
          ) {
            verifiedOrder = current;
            return;
          }

          throw fail(
            409,
            "Order requires payment reconciliation"
          );
        }

        // ================================
        // VALIDATE ITEMS
        // ================================

        if (
          !Array.isArray(updated.items) ||
          !updated.items.length
        ) {
          throw fail(
            409,
            "Invalid order items"
          );
        }

        // ================================
        // ATOMIC INVENTORY UPDATE
        // ================================

        for (const item of updated.items) {
          if (
            !mongoose.isValidObjectId(
              item.product
            ) ||

            typeof item.sku !== "string" ||

            !item.sku.trim() ||

            !Number.isSafeInteger(item.qty) ||

            item.qty < 1 ||

            item.qty > 20
          ) {
            throw fail(
              409,
              "Invalid order item"
            );
          }

          const result =
            await Inventory.updateOne(
              {
                branch: updated.branch,

                product: item.product,

                sku: item.sku,

                stock: {
                  $gte: item.qty,
                },
              },

              {
                $inc: {
                  stock: -item.qty,
                },
              },

              {
                session,

                runValidators: true,
              }
            );

          // Insufficient inventory.
          // Throwing aborts the transaction.

          if (result.modifiedCount !== 1) {
            throw fail(
              409,
              "Stock unavailable. Payment requires reconciliation."
            );
          }
        }

        verifiedOrder = updated;
      }
    );
  } catch (error) {
    // Unique payment index conflict

    if (error.code === 11000) {
      throw fail(
        409,
        "Payment identifier is already assigned"
      );
    }

    throw error;
  }

  return verifiedOrder;
}