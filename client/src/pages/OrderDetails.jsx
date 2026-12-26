
import React, { useEffect, useState } from "react";

import { Link, useParams } from "react-router-dom";

import { useSelector } from "react-redux";

import { api, errorText } from "../api";

import OrderTimeline from "../components/OrderTimeline";

import DeliveryProgress from "../components/DeliveryProgress";

import OrderStatusHistory from "../components/OrderStatusHistory";

import "./OrderDetails.css";

// ========================================
// STATUS LABELS
// ========================================

const STATUS_LABELS = {
  pending: "Awaiting Payment",
  paid: "Confirmed",
  packing: "Packing",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// ========================================
// FORMAT DATE
// ========================================

function formatDate(value) {
  if (!value) {
    return "Unavailable";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ========================================
// FORMAT AMOUNT
// ========================================

function formatAmount(value) {
  if (!Number.isFinite(value)) {
    return "Unavailable";
  }

  return `₹${value.toFixed(2)}`;
}

// ========================================
// AUTHENTICATION WRAPPER
// ========================================

export default function OrderDetails() {
  const { id } = useParams();

  const user = useSelector((s) => s.auth.user);

  // ======================================
  // LOGIN REQUIRED
  // ======================================

  if (!user) {
    return (
      <section className="order-details-page">
        <div className="order-details-empty">

          <h2>Please sign in</h2>

          <p>
            Sign in to access your order details.
          </p>

          <Link
            to="/auth"
            className="details-primary-btn"
          >
            Sign In
          </Link>

        </div>
      </section>
    );
  }

  // ======================================
  // VALIDATE ORDER ID
  // ======================================

  if (!/^[a-f0-9]{24}$/i.test(id || "")) {
    return (
      <section className="order-details-page">
        <div className="order-details-empty">

          <h2>Invalid Order ID</h2>

          <Link
            to="/orders"
            className="details-primary-btn"
          >
            Back to My Orders
          </Link>

        </div>
      </section>
    );
  }

  return (
    <OrderDetailsContent
      key={`${user._id || user.id || user.email}-${id}`}
      id={id.toLowerCase()}
    />
  );
}

// ========================================
// ORDER DETAILS COMPONENT
// ========================================

function OrderDetailsContent({ id }) {

  const [order, setOrder] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [updatedAt, setUpdatedAt] = useState(null);

  const [revision, setRevision] = useState(0);

  // ======================================
  // LOAD ORDER DATA
  // ======================================

  useEffect(() => {

    let active = true;

    let running = false;

    async function loadOrder() {

      if (!active || running) {
        return;
      }

      running = true;

      try {

        const result = await api.get(
          `/orders/${id}`
        );

        // VALIDATE SERVER RESPONSE

        if (
          !result ||
          String(result._id) !== id
        ) {
          throw new Error(
            "Invalid order response."
          );
        }

        if (active) {

          setOrder(result);

          setError("");

          setUpdatedAt(new Date());

        }

      } catch (err) {

        if (active) {

          setOrder(null);

          setError(
            errorText(err) ||
              "Unable to load order details."
          );

        }

      } finally {

        running = false;

        if (active) {
          setLoading(false);
        }

      }
    }

    setLoading(true);

    setError("");

    loadOrder();

    // ====================================
    // AUTO REFRESH EVERY 15 SECONDS
    // ====================================

    const timer = setInterval(() => {

      if (
        document.visibilityState === "visible"
      ) {
        loadOrder();
      }

    }, 15000);

    // CLEANUP ON UNMOUNT

    return () => {

      active = false;

      clearInterval(timer);

    };

  }, [id, revision]);

  // ======================================
  // LOADING STATE
  // ======================================

  if (loading && !order) {
    return (
      <section className="order-details-page">

        <div
          className="order-details-loading"
          role="status"
        >

          <div className="details-spinner" />

          <p>Loading your order...</p>

        </div>

      </section>
    );
  }

  // ======================================
  // ERROR STATE
  // ======================================

  if (error || !order) {
    return (
      <section className="order-details-page">

        <div className="order-details-empty">

          <h2>Order Unavailable</h2>

          <p>
            {error || "Order could not be found."}
          </p>

          <button
            type="button"
            className="details-primary-btn"
            onClick={() =>
              setRevision((value) => value + 1)
            }
          >
            Try Again
          </button>

          <Link
            to="/orders"
            className="details-secondary-btn"
          >
            Back to My Orders
          </Link>

        </div>

      </section>
    );
  }

  // ======================================
  // ORDER ITEMS
  // ======================================

  const items = Array.isArray(order.items)
    ? order.items
    : [];

  const totalQuantity = items.reduce(
    (total, item) =>
      total +
      (
        Number.isInteger(item.qty) &&
        item.qty > 0
          ? item.qty
          : 0
      ),
    0
  );

  // ======================================
  // DELIVERY ESTIMATE SNAPSHOT
  // ======================================

  const branchName =
    order.deliveryEstimate?.branchName ||
    order.branchName ||
    order.branch?.name;

  const distanceKm =
    order.deliveryEstimate?.distanceKm;

  const estimatedMinutes =
    order.deliveryEstimate?.estimatedMinutes;

  // ======================================
  // ORDER DETAILS UI
  // ======================================

  return (
    <section className="order-details-page">

      {/* ==================================
          BACK BUTTON
      ================================== */}

      <Link
        to="/orders"
        className="details-back-link"
      >
        ← Back to My Orders
      </Link>

      {/* ==================================
          PAGE HEADER
      ================================== */}

      <div className="details-page-header">

        <div>

          <h1>Order Details</h1>

          <p className="details-order-id">
            Order ID: {order._id}
          </p>

          <p>
            Placed on: {formatDate(order.createdAt)}
          </p>

        </div>

        <button
          type="button"
          className="details-primary-btn"
          disabled={loading}
          onClick={() =>
            setRevision((value) => value + 1)
          }
        >
          {loading
            ? "Refreshing..."
            : "Refresh"}
        </button>

      </div>

      {/* ==================================
          MAIN GRID
      ================================== */}

      <div className="details-layout">

        {/* =================================
            LEFT COLUMN — ORDER INFORMATION
        ================================= */}

        <div className="details-main">

          {/* ===============================
              ORDER ITEMS
          =============================== */}

          <div className="details-card">

            <h2>Your Order</h2>

            <div className="details-items">

              {items.map((item, index) => (

                <div
                  className="details-item"
                  key={`${item.sku}-${index}`}
                >

                  <div
                    className="details-product-icon"
                    aria-hidden="true"
                  >
                    📦
                  </div>

                  <div className="details-item-info">

                    <h3>
                      {item.name ||
                        item.product?.name ||
                        item.sku ||
                        "Sweet Item"}
                    </h3>

                    {item.sku && (
                      <p>SKU: {item.sku}</p>
                    )}

                    {item.weight && (
                      <p>Weight: {item.weight}</p>
                    )}

                    <p>
                      Quantity: {item.qty ?? "—"}
                    </p>

                  </div>

                </div>

              ))}

              {!items.length && (
                <p>
                  No item details available.
                </p>
              )}

            </div>

            {/* TOTAL PACKAGES */}

            <div className="details-summary-row">

              <span>Total Packages</span>

              <strong>{totalQuantity}</strong>

            </div>

            {/* ORDER TOTAL */}

            <div className="details-total">

              <span>Order Total</span>

              <strong>
                {formatAmount(order.total)}
              </strong>

            </div>

          </div>

          {/* ===============================
              DELIVERY INFORMATION
          =============================== */}

          <div className="details-card">

            <h2>Delivery Information</h2>

            {/* ASSIGNED BRANCH */}

            <div className="details-info-row">

              <span>Assigned Branch</span>

              <strong>
                {branchName || "Name unavailable"}
              </strong>

            </div>

            {/* DELIVERY ADDRESS */}

            <div className="details-info-row">

              <span>Delivery Address</span>

              <strong>
                {order.address?.text ||
                  "Address unavailable"}
              </strong>

            </div>

            {/* PIN CODE */}

            <div className="details-info-row">

              <span>PIN Code</span>

              <strong>
                {order.address?.pincode ||
                  "Unavailable"}
              </strong>

            </div>

            {/* DELIVERY DISTANCE */}

            {Number.isFinite(distanceKm) &&
              distanceKm >= 0 && (

                <div className="details-info-row">

                  <span>Delivery Distance</span>

                  <strong>
                    {distanceKm.toFixed(2)} km
                  </strong>

                </div>

              )}

            {/* ORIGINAL DELIVERY ESTIMATE */}

            {Number.isInteger(estimatedMinutes) &&
              estimatedMinutes >= 1 &&
              estimatedMinutes <= 1440 && (

                <div className="details-info-row">

                  <span>
                    Original Delivery Estimate
                  </span>

                  <strong>
                    {estimatedMinutes} minutes
                  </strong>

                </div>

              )}

            {/* DELIVERY STATUS */}

            <div className="details-info-row">

              <span>Delivery Status</span>

              <strong>
                {STATUS_LABELS[order.status] ||
                  "Unknown"}
              </strong>

            </div>

          </div>

          {/* ===============================
              ORDER INFORMATION
          =============================== */}

          <div className="details-card">

            <h2>Order Information</h2>

            {/* ORDER CREATED */}

            <div className="details-info-row">

              <span>Order Created</span>

              <strong>
                {formatDate(order.createdAt)}
              </strong>

            </div>

            {/* RECORDED PAYMENT DATE */}

            {order.paidAt && (

              <div className="details-info-row">

                <span>
                  Recorded Payment Date
                </span>

                <strong>
                  {formatDate(order.paidAt)}
                </strong>

              </div>

            )}

            {/* LAST ORDER UPDATE */}

            <div className="details-info-row">

              <span>Last Order Update</span>

              <strong>
                {formatDate(order.updatedAt)}
              </strong>

            </div>

          </div>

        </div>

        {/* =================================
            RIGHT COLUMN — DELIVERY TRACKING
        ================================= */}

        <aside className="details-sidebar">

          {/* ===============================
              TASK 8.4 — ORDER STATUS HISTORY
              AND CUSTOMER NOTIFICATIONS

              RENDER ONLY ONCE
          =============================== */}

          <OrderStatusHistory order={order} />

          {/* ===============================
              TASK 8.3 — DELIVERY PROGRESS

              RENDER ONLY ONCE
          =============================== */}

          <DeliveryProgress order={order} />

          {/* ===============================
              ORDER STATUS TIMELINE
          =============================== */}

          <div className="details-card">

            <div className="details-status-header">

              <h2>Order Status</h2>

              <span
                className={
                  `details-badge details-status-${order.status}`
                }
              >
                {STATUS_LABELS[order.status] ||
                  "Unknown"}
              </span>

            </div>

            {/* ANIMATED ORDER TIMELINE */}

            <OrderTimeline order={order} />

            {/* LAST SUCCESSFUL REFRESH */}

            {updatedAt && (

              <p className="details-live-note">

                Last refreshed:{" "}

                {updatedAt.toLocaleTimeString(
                  "en-IN"
                )}

              </p>

            )}

            {/* AUTO REFRESH INFORMATION */}

            <p className="details-live-note">

              Automatically refreshes every
              15 seconds while this tab is visible.

            </p>

          </div>

          {/* CONTINUE SHOPPING */}

          <Link
            to="/shop"
            className="details-secondary-btn details-full-btn"
          >
            Continue Shopping
          </Link>

        </aside>

      </div>

    </section>
  );
}
