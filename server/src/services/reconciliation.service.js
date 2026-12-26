import { STATUS } from "../constants/index.js";

const CONFIRMED_STATUSES = new Set([
  STATUS.PAID,
  STATUS.PACKING,
  STATUS.OUT,
  STATUS.DELIVERED,
]);

export function classifyOrderPayment(order) {
  if (!order) {
    return "invalid";
  }

  const hasPayment =
    typeof order.paymentId === "string" &&
    order.paymentId.trim().length > 0;

  const hasPaidDate =
    Boolean(order.paidAt) &&
    Number.isFinite(
      new Date(order.paidAt).getTime()
    );

  // Orders requiring investigation

  if (order.paymentReview?.paymentId) {
    return "requires_review";
  }

  // Confirmed payment records

  if (CONFIRMED_STATUSES.has(order.status)) {
    if (hasPayment && hasPaidDate) {
      return "confirmed";
    }

    return "inconsistent";
  }

  // Pending orders

  if (order.status === STATUS.PENDING) {
    if (hasPayment || order.paidAt) {
      return "inconsistent";
    }

    return "pending";
  }

  // Cancelled orders

  if (order.status === STATUS.CANCELLED) {
    if (hasPayment || order.paidAt) {
      return "requires_review";
    }

    return "cancelled";
  }

  return "invalid";
}

export function createReconciliationReport(orders) {
  return orders.map((order) => ({
    orderId: order._id,
    status: order.status,
    total: order.total,
    reconciliation: classifyOrderPayment(order),
  }));
}