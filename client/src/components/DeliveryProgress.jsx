import React, {
  useEffect,
  useState,
} from "react";

import "./DeliveryProgress.css";

// ========================================
// ORDER PROGRESS
// ========================================

const STAGES = [
  {
    status: "pending",
    label: "Placed",
    icon: "🛍",
  },

  {
    status: "paid",
    label: "Confirmed",
    icon: "✓",
  },

  {
    status: "packing",
    label: "Packing",
    icon: "📦",
  },

  {
    status: "out_for_delivery",
    label: "On the way",
    icon: "🚚",
  },

  {
    status: "delivered",
    label: "Delivered",
    icon: "✓",
  },
];

// ========================================
// FORMAT ARRIVAL TIME
// ========================================

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }
  );
}

// ========================================
// DELIVERY PROGRESS COMPONENT
// ========================================

export default function DeliveryProgress({
  order,
}) {
  const [now, setNow] = useState(Date.now());

  // ========================================
  // COUNTDOWN TIMER
  // ========================================

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  if (!order) return null;

  // ========================================
  // CANCELLED ORDER
  // ========================================

  if (order.status === "cancelled") {
    return null;
  }

  // ========================================
  // RECONCILIATION REQUIRED
  // ========================================

  if (order.paymentReview?.paymentId) {
    return (
      <div className="delivery-progress-card">

        <h3>Delivery Estimate</h3>

        <p className="delivery-estimate-warning">
          Delivery estimate unavailable while
          the order is under review.
        </p>

      </div>
    );
  }

  // ========================================
  // CURRENT STATUS
  // ========================================

  const currentIndex = STAGES.findIndex(
    (stage) => stage.status === order.status
  );

  if (currentIndex === -1) {
    return null;
  }

  const progress =
    (currentIndex / (STAGES.length - 1)) *
    100;

  const delivered =
    order.status === "delivered";

  const pending =
    order.status === "pending";

  // ========================================
  // CALCULATE ESTIMATED ARRIVAL
  // ========================================

  const estimatedMinutes =
    order.deliveryEstimate?.estimatedMinutes;

  const paidTime = order.paidAt
    ? new Date(order.paidAt).getTime()
    : NaN;

  const validEstimate =
    Boolean(order.paymentId) &&
    Number.isFinite(paidTime) &&
    Number.isInteger(estimatedMinutes) &&
    estimatedMinutes >= 1 &&
    estimatedMinutes <= 1440;

  const estimatedArrival = validEstimate
    ? paidTime + estimatedMinutes * 60000
    : null;

  const remainingMs = estimatedArrival
    ? estimatedArrival - now
    : null;

  const remainingMinutes =
    remainingMs !== null
      ? Math.max(
          0,
          Math.ceil(remainingMs / 60000)
        )
      : null;

  const delayed =
    validEstimate &&
    !pending &&
    !delivered &&
    remainingMs <= 0;

  // ========================================
  // DELIVERY PROGRESS UI
  // ========================================

  return (
    <section className="delivery-progress-card">

      <h3>Estimated Delivery</h3>

      {/* ETA INFORMATION */}

      <div className="delivery-eta">

        <div
          className="delivery-eta-icon"
          aria-hidden="true"
        >
          {delivered ? "✓" : "🚚"}
        </div>

        <div className="delivery-eta-text">

          {delivered ? (

            <>
              <strong>Delivered</strong>

              <p>
                Your order has been delivered.
              </p>
            </>

          ) : pending ? (

            <>
              <strong>Awaiting Confirmation</strong>

              <p>
                Delivery estimate starts after
                confirmed payment.
              </p>
            </>

          ) : delayed ? (

            <>
              <strong>Estimate Passed</strong>

              <p>
                Awaiting an updated delivery status.
              </p>
            </>

          ) : validEstimate ? (

            <>
              <strong>
                {remainingMinutes} min
              </strong>

              <p>
                Estimated arrival:{" "}

                {formatTime(estimatedArrival)}
              </p>
            </>

          ) : (

            <>
              <strong>Estimate Unavailable</strong>

              <p>
                No delivery estimate was saved
                for this order.
              </p>
            </>

          )}

        </div>

      </div>

      {/* PROGRESS HEADER */}

      <div className="delivery-progress-heading">

        <span>Order Progress</span>

        <strong>
          {Math.round(progress)}%
        </strong>

      </div>

      {/* ANIMATED PROGRESS BAR */}

      <div
        className="delivery-progress-track"
        role="progressbar"
        aria-label="Order stage progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
      >

        <div
          className={
            delivered
              ? "delivery-progress-fill delivered-fill"
              : "delivery-progress-fill"
          }
          style={{
            width: `${progress}%`,
          }}
        />

      </div>

      {/* DELIVERY STAGES */}

      <div className="delivery-stage-row">

        {STAGES.map((stage, index) => {

          const completed =
            index < currentIndex ||
            (
              delivered &&
              index === currentIndex
            );

          const active =
            index === currentIndex &&
            !delivered;

          return (
            <div
              key={stage.status}
              aria-current={
                active ? "step" : undefined
              }
              className={[
                "delivery-stage",

                completed
                  ? "delivery-stage-completed"
                  : "",

                active
                  ? "delivery-stage-active"
                  : "",
              ].join(" ")}
            >

              <div
                className="delivery-stage-icon"
                aria-hidden="true"
              >
                {completed
                  ? "✓"
                  : stage.icon}
              </div>

              <span>{stage.label}</span>

            </div>
          );
        })}

      </div>

      <p className="delivery-progress-note">
        Progress indicates completed order stages.
        Arrival time is an estimate.
      </p>

    </section>
  );
}