import React from "react";
import { Link } from "react-router-dom";
import "./PaymentResult.css";

const STATES = {
  success: {
    title: "Payment Successful!",
    description: "Your order has been confirmed.",
    icon: "✓",
  },

  failed: {
    title: "Payment Attempt Failed",
    description:
      "Your cart is preserved. Check your order status before paying again.",
    icon: "!",
  },

  cancelled: {
    title: "Checkout Closed",
    description:
      "Please check whether your payment was completed.",
    icon: "×",
  },

  pending: {
    title: "Verification Pending",
    description:
      "We could not confirm your payment yet. Please check your existing order.",
    icon: "!",
  },

  verifying: {
    title: "Verifying Payment",
    description:
      "Please wait while we check your order.",
    icon: "",
  },
};

export default function PaymentResult({
  status,
  order,
  loading = false,
  onCheckStatus,
}) {
  const state = STATES[status];

  if (!state) return null;

  const success = status === "success";

  const verifying =
    status === "verifying" || loading;

  return (
    <section
      className={`payment-result payment-${status}`}
      role="status"
      aria-live="polite"
    >
      <div className="payment-result-brand">
        BARTWAL SWEET SHOP
      </div>

      <div className="payment-result-content">
        <span className="payment-test-label">
          TEST MODE
        </span>

        <div className="payment-result-icon">
          {verifying ? (
            <div className="payment-spinner" />
          ) : (
            <span aria-hidden="true">
              {state.icon}
            </span>
          )}
        </div>

        <h2>{state.title}</h2>

        <p className="payment-description">
          {state.description}
        </p>

        {order && (
          <div className="payment-order-details">
            {order._id && (
              <div className="payment-detail-row">
                <span>Order ID</span>
                <strong>{order._id}</strong>
              </div>
            )}

            {Number.isFinite(order.total) && (
              <div className="payment-detail-row">
                <span>
                  {success
                    ? "Verified Test Amount"
                    : "Order Total"}
                </span>

                <strong>
                  ₹{order.total.toFixed(2)}
                </strong>
              </div>
            )}

            {order.status && (
              <div className="payment-detail-row">
                <span>Order Status</span>

                <strong className="payment-order-status">
                  {order.status.replace(/_/g, " ")}
                </strong>
              </div>
            )}
          </div>
        )}

        <div className="payment-result-actions">
          {success ? (
            <>
              <Link
                to="/orders"
                className="payment-primary"
              >
                View My Orders
              </Link>

              <Link
                to="/shop"
                className="payment-secondary"
              >
                Continue Shopping
              </Link>
            </>
          ) : (
            <>
              {onCheckStatus && (
                <button
                  type="button"
                  className="payment-primary"
                  disabled={verifying}
                  onClick={onCheckStatus}
                >
                  {verifying
                    ? "Checking..."
                    : "Check Payment Status"}
                </button>
              )}

              {!verifying && (
                <Link
                  to="/orders"
                  className="payment-secondary"
                >
                  View My Orders
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}