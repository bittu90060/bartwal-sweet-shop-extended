import React from "react";

// ========================================
// ORDER TRACKING STEPS
// ========================================

const STEPS = [
  {
    status: "pending",
    label: "Order Placed",
    icon: "🛍",
    description: "Your order has been received.",
  },

  {
    status: "paid",
    label: "Payment Confirmed",
    icon: "✓",
    description: "Payment confirmation recorded.",
  },

  {
    status: "packing",
    label: "Packing Your Sweets",
    icon: "📦",
    description: "Your order is being prepared.",
  },

  {
    status: "out_for_delivery",
    label: "Out for Delivery",
    icon: "🚚",
    description: "Your order is on the way.",
  },

  {
    status: "delivered",
    label: "Delivered",
    icon: "✓",
    description: "Delivery has been confirmed.",
  },
];

// ========================================
// FORMAT DATE AND TIME
// ========================================

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "";
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ========================================
// ORDER TIMELINE COMPONENT
// ========================================

export default function OrderTimeline({ order }) {
  if (!order) return null;

  // CANCELLED ORDER

  if (order.status === "cancelled") {
    return (
      <div className="tracking-cancelled">
        <h3>Order Cancelled</h3>

        <p>
          This order is no longer in the
          delivery process.
        </p>
      </div>
    );
  }

  // PAYMENT REVIEW

  if (order.paymentReview?.paymentId) {
    return (
      <div className="tracking-review">
        <h3>Order Requires Review</h3>

        <p>
          Your order is awaiting payment or
          inventory reconciliation.
        </p>
      </div>
    );
  }

  const currentIndex = STEPS.findIndex(
    (step) => step.status === order.status
  );

  if (currentIndex === -1) {
    return (
      <p>Order tracking status unavailable.</p>
    );
  }

  const history = Array.isArray(
    order.statusHistory
  )
    ? order.statusHistory
    : [];

  // FIND ACTUAL STATUS TIMESTAMP

  function getStepTime(status) {
    const entry = [...history]
      .reverse()
      .find((item) => item.status === status);

    if (entry?.at) {
      return formatDate(entry.at);
    }

    if (status === "pending") {
      return formatDate(order.createdAt);
    }

    if (status === "paid") {
      return formatDate(order.paidAt);
    }

    return "";
  }

  return (
    <div className="order-tracking">

      <h3>Track Your Order</h3>

      <ol className="tracking-timeline">

        {STEPS.map((step, index) => {
          const completed =
            index < currentIndex ||
            (
              order.status === "delivered" &&
              index === currentIndex
            );

          const active =
            index === currentIndex &&
            order.status !== "delivered";

          const reached =
            completed || active;

          return (
            <li
              key={step.status}
              aria-current={
                active ? "step" : undefined
              }
              className={[
                "tracking-step",

                completed
                  ? "tracking-completed"
                  : "",

                active
                  ? "tracking-active"
                  : "",
              ].join(" ")}
            >

              <div
                className="tracking-icon"
                aria-hidden="true"
              >
                {completed ? "✓" : step.icon}
              </div>

              <div className="tracking-content">

                <strong>{step.label}</strong>

                <p>
                  {reached
                    ? step.description
                    : "Awaiting update"}
                </p>

                {reached &&
                  getStepTime(step.status) && (
                    <small>
                      {getStepTime(step.status)}
                    </small>
                  )}

              </div>

            </li>
          );
        })}

      </ol>
    </div>
  );
}