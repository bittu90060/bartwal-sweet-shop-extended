import React, {
  useEffect,
  useState,
} from "react";

import { Link } from "react-router-dom";

import { useSelector } from "react-redux";

import { api, errorText } from "../api";

import "./OrderTracking.css";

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
    return "Date unavailable";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// ========================================
// AUTHENTICATION WRAPPER
// ========================================

export default function Orders() {
  const user = useSelector(
    (s) => s.auth.user
  );

  if (!user) {
    return (
      <section className="orders-page">

        <div className="orders-empty">

          <h2>Please sign in</h2>

          <p>
            Sign in to view and track
            your orders.
          </p>

          <Link
            to="/auth"
            className="orders-button"
          >
            Sign In
          </Link>

        </div>

      </section>
    );
  }

  return (
    <CustomerOrders
      key={
        user._id ||
        user.id ||
        user.email
      }
    />
  );
}

// ========================================
// CUSTOMER ORDERS
// ========================================

function CustomerOrders() {
  const [orders, setOrders] = useState([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [filter, setFilter] = useState("all");

  const [search, setSearch] = useState("");

  const [revision, setRevision] = useState(0);

  const [updatedAt, setUpdatedAt] = useState(null);

  // ========================================
  // LOAD ORDERS AND AUTO REFRESH
  // ========================================

  useEffect(() => {
    let active = true;

    let running = false;

    async function loadOrders() {
      if (!active || running) {
        return;
      }

      running = true;

      try {
        const result = await api.get(
          "/orders"
        );

        if (!Array.isArray(result)) {
          throw new Error(
            "Invalid order response."
          );
        }

        if (active) {
          setOrders(result);

          setError("");

          setUpdatedAt(new Date());
        }

      } catch (err) {
        if (active) {
          const status =
            err?.response?.status ||
            err?.status;

          if (
            status === 401 ||
            status === 403
          ) {
            setOrders([]);

            setUpdatedAt(null);
          }

          setError(
            errorText(err) ||
              "Unable to refresh orders."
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

    loadOrders();

    // AUTO REFRESH EVERY 15 SECONDS

    const timer = setInterval(() => {
      if (
        document.visibilityState === "visible"
      ) {
        loadOrders();
      }
    }, 15000);

    return () => {
      active = false;

      clearInterval(timer);
    };

  }, [revision]);

  // ========================================
  // ORDER SUMMARY
  // ========================================

  const activeOrders = orders.filter(
    (order) =>
      !["delivered", "cancelled"].includes(
        order.status
      )
  ).length;

  const deliveredOrders = orders.filter(
    (order) =>
      order.status === "delivered"
  ).length;

  // ========================================
  // FILTER AND SEARCH
  // ========================================

  const filteredOrders = orders.filter(
    (order) => {
      const matchesFilter =
        filter === "all" ||
        order.status === filter;

      const matchesSearch = String(
        order._id || ""
      )
        .toLowerCase()
        .includes(
          search.trim().toLowerCase()
        );

      return matchesFilter && matchesSearch;
    }
  );

  // ========================================
  // CUSTOMER ORDERS UI
  // ========================================

  return (
    <section className="orders-page">

      {/* ==================================
          PAGE HEADER
      ================================== */}

      <div className="orders-header">

        <div>

          <h1>My Orders</h1>

          <p>
            Manage and track your sweet orders.
          </p>

        </div>

        <button
          type="button"
          className="orders-button"
          disabled={loading}
          onClick={() =>
            setRevision(
              (value) => value + 1
            )
          }
        >
          {loading
            ? "Refreshing..."
            : "Refresh"}
        </button>

      </div>

      {/* ==================================
          ORDER SUMMARY CARDS
      ================================== */}

      <div className="orders-summary-grid">

        <div className="orders-stat">

          <span>Total Orders</span>

          <strong>{orders.length}</strong>

        </div>

        <div className="orders-stat">

          <span>Active Orders</span>

          <strong>{activeOrders}</strong>

        </div>

        <div className="orders-stat">

          <span>Delivered</span>

          <strong>{deliveredOrders}</strong>

        </div>

      </div>

      {/* ==================================
          SEARCH AND FILTER
      ================================== */}

      <div className="orders-toolbar">

        <input
          type="search"
          placeholder="Search order ID..."
          aria-label="Search order ID"
          value={search}
          onChange={(e) =>
            setSearch(e.target.value)
          }
        />

        <select
          aria-label="Filter order status"
          value={filter}
          onChange={(e) =>
            setFilter(e.target.value)
          }
        >

          <option value="all">
            All Orders
          </option>

          {Object.entries(STATUS_LABELS).map(
            ([value, label]) => (

              <option
                key={value}
                value={value}
              >
                {label}
              </option>

            )
          )}

        </select>

      </div>

      {/* ==================================
          LAST UPDATE
      ================================== */}

      {updatedAt && (
        <p className="orders-update-note">

          Last updated:{" "}

          {updatedAt.toLocaleTimeString(
            "en-IN"
          )}

        </p>
      )}

      {/* ==================================
          ERROR MESSAGE
      ================================== */}

      {error && (
        <p
          className="orders-error"
          role="alert"
        >

          {error}

          {orders.length > 0 &&
            " Showing last loaded order records."}

        </p>
      )}

      {/* ==================================
          LOADING STATE
      ================================== */}

      {loading && !orders.length && (
        <p role="status">
          Loading your orders...
        </p>
      )}

      {/* ==================================
          EMPTY ORDERS
      ================================== */}

      {!loading &&
        !error &&
        !filteredOrders.length && (

          <div className="orders-empty">

            <h3>No orders found</h3>

            <p>
              {orders.length
                ? "Try changing your search or filter."
                : "Explore our delicious sweets."}
            </p>

            {orders.length > 0 ? (

              <button
                type="button"
                className="orders-button"
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                }}
              >
                Clear Filters
              </button>

            ) : (

              <Link
                to="/shop"
                className="orders-button"
              >
                Continue Shopping
              </Link>

            )}

          </div>
        )}

      {/* ==================================
          ORDER LIST
      ================================== */}

      <div className="orders-list">

        {filteredOrders.map((order) => (

          <article
            className="customer-order-card"
            key={order._id}
          >

            {/* ORDER HEADER */}

            <div className="customer-order-header">

              <div>

                <small>Order ID</small>

                <strong className="customer-order-id">
                  {order._id}
                </strong>

                <p>
                  {formatDate(order.createdAt)}
                </p>

              </div>

              <span
                className={
                  `order-badge order-${order.status}`
                }
              >

                {STATUS_LABELS[order.status] ||
                  "Unknown"}

              </span>

            </div>

            {/* ORDER PRODUCTS */}

            <div className="customer-order-items">

              {(Array.isArray(order.items)
                ? order.items
                : []
              ).map((item, index) => (

                <div
                  className="customer-order-item"
                  key={`${item.sku}-${index}`}
                >

                  <div
                    className="order-product-icon"
                    aria-hidden="true"
                  >
                    📦
                  </div>

                  <div>

                    <strong>

                      {item.name ||
                        item.product?.name ||
                        item.sku ||
                        "Sweet Item"}

                    </strong>

                    <p>

                      {item.weight
                        ? `${item.weight} · `
                        : ""}

                      Quantity:{" "}
                      {item.qty ?? "—"}

                    </p>

                  </div>

                </div>

              ))}

            </div>

            {/* BRANCH INFORMATION */}

            {(order.branchName ||
              order.branch?.name) && (

              <div className="customer-order-branch">

                Delivery Branch:{" "}

                <strong>

                  {order.branchName ||
                    order.branch.name}

                </strong>

              </div>

            )}

            {/* ORDER FOOTER */}

            <div className="customer-order-footer">

              <div>

                <small>Order Total</small>

                <strong>

                  {Number.isFinite(order.total)
                    ? `₹${order.total.toFixed(2)}`
                    : "Unavailable"}

                </strong>

              </div>

              {/* TASK 8.2 — DEDICATED TRACKING */}

              <Link
                to={`/orders/${order._id}`}
                className="orders-button"
              >
                Track Order →
              </Link>

            </div>

          </article>

        ))}

      </div>

    </section>
  );
}