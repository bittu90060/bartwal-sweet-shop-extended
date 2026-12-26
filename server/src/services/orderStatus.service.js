import {
  Order,
} from "../models/index.js";

import {
  ROLES,
  STATUS,
} from "../constants/index.js";

import {
  fail,
} from "../routes/routeUtils.js";

// ========================================
// ALLOWED STATUS TRANSITIONS
// ========================================

const NEXT_STATUS = new Map([
  [
    STATUS.PAID,
    STATUS.PACKING,
  ],

  [
    STATUS.PACKING,
    STATUS.OUT,
  ],

  [
    STATUS.OUT,
    STATUS.DELIVERED,
  ],
]);

// ========================================
// GET NEXT STATUS
// ========================================

export function getNextOrderStatus(status) {
  return NEXT_STATUS.get(status) || null;
}

// ========================================
// VALIDATE OBJECT ID
// ========================================

function validId(value) {
  return /^[a-f0-9]{24}$/i.test(
    String(value ?? "")
  );
}

// ========================================
// ORDER ACCESS SCOPE
// ========================================

export function getOrderScope({
  orderId,
  user,
}) {
  if (!validId(orderId)) {
    throw fail(
      400,
      "Invalid order ID"
    );
  }

  if (
    !user ||
    ![
      ROLES.ADMIN,
      ROLES.MANAGER,
    ].includes(user.role)
  ) {
    throw fail(
      403,
      "Staff access required"
    );
  }

  // Admin can access all orders

  if (user.role === ROLES.ADMIN) {
    return {
      _id: orderId,
    };
  }

  // Manager requires assigned branch

  if (!validId(user.branch)) {
    throw fail(
      403,
      "Branch assignment required"
    );
  }

  return {
    _id: orderId,

    branch: String(user.branch),
  };
}

// ========================================
// VALIDATE ORDER STATUS TRANSITION
// ========================================

export function assertOrderStatusTransition(
  order,
  nextStatus
) {
  const allowedStatus =
    getNextOrderStatus(order?.status);

  if (
    !allowedStatus ||
    nextStatus !== allowedStatus
  ) {
    throw fail(
      409,
      "Invalid order status transition"
    );
  }

  // Require recorded payment confirmation

  if (
    typeof order.paymentId !== "string" ||

    !order.paymentId.trim() ||

    !(order.paidAt instanceof Date) ||

    !Number.isFinite(
      order.paidAt.getTime()
    )
  ) {
    throw fail(
      409,
      "Order payment is not confirmed"
    );
  }

  // Block orders awaiting reconciliation

  if (order.paymentReview?.paymentId) {
    throw fail(
      409,
      "Order requires payment reconciliation"
    );
  }

  return true;
}

// ========================================
// ADVANCE ORDER STATUS
// ========================================

export async function advanceOrderStatus({
  orderId,
  user,
  nextStatus,
}) {
  const scope = getOrderScope({
    orderId,
    user,
  });

  const actorId =
    user.id || user._id;

  if (!validId(actorId)) {
    throw fail(
      403,
      "Invalid staff account"
    );
  }

  // Find accessible order

  const order = await Order.findOne(
    scope
  );

  if (!order) {
    throw fail(
      404,
      "Order not found"
    );
  }

  // Validate current and next status

  assertOrderStatusTransition(
    order,
    nextStatus
  );

  // ======================================
  // ATOMIC STATUS UPDATE
  // ======================================

  const updated =
    await Order.findOneAndUpdate(
      {
        ...scope,

        status: order.status,

        paymentId: order.paymentId,

        paidAt: order.paidAt,

        "paymentReview.paymentId": null,
      },

      {
        $set: {
          status: nextStatus,
        },

        $push: {
          statusHistory: {
            status: nextStatus,

            at: new Date(),

            changedBy: actorId,

            changedByRole: user.role,
          },
        },
      },

      {
        returnDocument: "after",

        runValidators: true,
      }
    );

  // Another request changed order state

  if (!updated) {
    throw fail(
      409,
      "Order changed. Refresh and try again."
    );
  }

  return updated;
}