import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import "./OrderStatusHistory.css";

// ========================================
// ORDER STATUS INFORMATION
// ========================================

const STATUS_INFO = {
  pending: {
    title: "Order Placed",
    message: "Your order has been received.",
    icon: "🛍",
  },

  paid: {
    title: "Payment Confirmed",
    message: "Your payment confirmation is recorded.",
    icon: "✓",
  },

  packing: {
    title: "Packing Your Sweets",
    message: "Your order is being prepared.",
    icon: "📦",
  },

  out_for_delivery: {
    title: "Out for Delivery",
    message: "Your sweets are on the way!",
    icon: "🚚",
  },

  delivered: {
    title: "Order Delivered",
    message: "Your order has been delivered.",
    icon: "✓",
  },

  cancelled: {
    title: "Order Cancelled",
    message: "Your order has been cancelled.",
    icon: "×",
  },
};

// ========================================
// FORMAT DATE
// ========================================

function formatDate(value) {
  if (!value) {
    return "Timestamp unavailable";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Timestamp unavailable";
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
// ORDER STATUS HISTORY
// ========================================

export default function OrderStatusHistory({
  order,
}) {
  const [notification, setNotification] =
    useState(null);

  const previousOrder = useRef(null);

  const orderId = order?._id;

  const currentStatus = order?.status;

  // ========================================
  // DETECT ORDER STATUS CHANGE
  // ========================================

  useEffect(() => {
    if (!orderId || !currentStatus) {
      return;
    }

    const previous =
      previousOrder.current;

    // Show notification only after a status
    // change is detected for the same order

    if (
      previous?.id === orderId &&
      previous.status !== currentStatus
    ) {
      const info = STATUS_INFO[currentStatus];

      if (info) {
        setNotification({
          ...info,

          status: currentStatus,
        });
      }
    }

    // Clear notification when changing orders

    if (
      previous &&
      previous.id !== orderId
    ) {
      setNotification(null);
    }

    previousOrder.current = {
      id: orderId,

      status: currentStatus,
    };

  }, [orderId, currentStatus]);

  if (!order) {
    return null;
  }

  // ========================================
  // SORT RECORDED HISTORY
  // ========================================

  const history = (
    Array.isArray(order.statusHistory)
      ? [...order.statusHistory]
      : []
  )
    .filter(
      (entry) =>
        entry &&
        STATUS_INFO[entry.status]
    )
    .sort((a, b) => {
      const first = new Date(a.at).getTime();

      const second = new Date(b.at).getTime();

      return (
        (Number.isFinite(second)
          ? second
          : 0) -

        (Number.isFinite(first)
          ? first
          : 0)
      );
    });

  // ========================================
  // COMPONENT UI
  // ========================================

  return (
    <section className="order-history-section">

      {/* ==================================
          STATUS CHANGE NOTIFICATION
      ================================== */}

      {notification && (

        <div
          className={
            `order-notification notification-${notification.status}`
          }
          role="status"
          aria-live="polite"
        >

          <div
            className="order-notification-icon"
            aria-hidden="true"
          >
            {notification.icon}
          </div>

          <div className="order-notification-content">

            <strong>
              {notification.title}
            </strong>

            <p>
              {notification.message}
            </p>

          </div>

          <button
            type="button"
            className="order-notification-close"
            aria-label="Dismiss notification"
            onClick={() =>
              setNotification(null)
            }
          >
            ×
          </button>

        </div>

      )}

      {/* ==================================
          ORDER ACTIVITY CARD
      ================================== */}

      <div className="order-history-card">

        <div className="order-history-header">

         <h2>Order Status History</h2>

          <span>
            {history.length} updates
          </span>

        </div>

        {!history.length && (

          <p className="order-history-empty">
            No recorded order history available.
          </p>

        )}

        <ol className="order-history-list">

          {history.map((entry, index) => {
            const info =
              STATUS_INFO[entry.status];

            return (
              <li
                className="order-history-item"
                key={
                  entry._id ||
                  `${entry.status}-${entry.at}-${index}`
                }
              >

                <div
                  className={
                    `order-history-icon history-icon-${entry.status}`
                  }
                  aria-hidden="true"
                >
                  {info.icon}
                </div>

                <div className="order-history-content">

                  <strong>
                    {info.title}
                  </strong>

                  <p>
                    {info.message}
                  </p>

                  <small>
                    {formatDate(entry.at)}
                  </small>

                </div>

              </li>
            );
          })}

        </ol>

      </div>

    </section>
  );
}