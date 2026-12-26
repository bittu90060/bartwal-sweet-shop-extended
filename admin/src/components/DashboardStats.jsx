import React, {
  useEffect,
  useState,
} from "react";

import {
  IndianRupee,
  ShoppingBag,
  Users,
  Package,
  Truck,
  Clock,
  AlertTriangle,
  PackageX,
  RefreshCw,
  Store,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
} from "lucide-react";

import { api, errorText } from "../api";

import "./DashboardStats.css";

// ========================================
// STATUS LABELS
// ========================================

const STATUS_LABELS = {
  pending: "Pending",
  paid: "Paid",
  packing: "Packing",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// ========================================
// FORMAT NUMBERS
// ========================================

function validNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    !["number", "string"].includes(typeof value)
  ) {
    return null;
  }

  const result = Number(value);

  return Number.isFinite(result) && result >= 0
    ? result
    : null;
}

function money(value) {
  const amount = validNumber(value);

  if (amount === null) {
    return "—";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function number(value) {
  const result = validNumber(value);

  return result === null
    ? "—"
    : result.toLocaleString("en-IN");
}

// ========================================
// FORMAT DATES
// ========================================

function dateLabel(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return "Unavailable";
  }

  const date = new Date(`${value}T00:00:00Z`);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function orderDate(value) {
  if (!value) {
    return "Unavailable";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

// ========================================
// CHART HELPERS
// ========================================

function maximumRevenue(items) {
  return items.reduce(
    (maximum, item) =>
      Math.max(
        maximum,
        validNumber(item.revenue) ?? 0
      ),
    1
  );
}

function percentage(value, maximum) {
  const amount = validNumber(value);

  if (amount === null || maximum <= 0) {
    return 0;
  }

  return Math.min(
    100,
    Math.max(0, (amount / maximum) * 100)
  );
}

// ========================================
// LOADING SKELETON
// ========================================

function DashboardSkeleton() {
  return (
    <div
      className="stats-skeleton-content"
      role="status"
      aria-label="Loading dashboard statistics"
    >
      <div
        className="stats-grid"
        aria-hidden="true"
      >
        {Array.from({ length: 8 }, (_, index) => (
          <div
            className="stats-card stats-skeleton-card"
            key={index}
          >
            <div className="stats-skeleton-line short" />

            <div className="stats-skeleton-line large" />

            <div className="stats-skeleton-line medium" />
          </div>
        ))}
      </div>

      <div
        className="stats-charts"
        aria-hidden="true"
      >
        <div className="stats-panel stats-skeleton-chart" />

        <div className="stats-panel stats-skeleton-chart" />
      </div>

      <p className="stats-loading-text">
        Loading dashboard statistics...
      </p>
    </div>
  );
}

// ========================================
// STATISTICS CARD
// ========================================

function StatsCard({
  label,
  value,
  Icon,
  color,
}) {
  return (
    <article
      className={`stats-card stats-${color}`}
    >
      <div className="stats-card-top">

        <span>{label}</span>

        <div className="stats-icon">
          <Icon
            size={23}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </div>

      </div>

      <h3>{value}</h3>
    </article>
  );
}

// ========================================
// MAIN DASHBOARD
// ========================================

export default function DashboardStats({ user }) {
  const [data, setData] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [refresh, setRefresh] = useState(0);

  const [lastUpdated, setLastUpdated] =
    useState(null);

  const manager =
    user?.role === "branch_manager";

  // ========================================
  // FETCH DASHBOARD DATA
  // ========================================

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);

      setError("");

      try {
        const result = await api.get(
          "/admin/dashboard"
        );

        if (
          !result?.summary ||
          typeof result.summary !== "object" ||
          Array.isArray(result.summary)
        ) {
          throw new Error(
            "Invalid dashboard response."
          );
        }

        if (cancelled) {
          return;
        }

        setData(result);

        setLastUpdated(new Date());

      } catch (err) {
        if (!cancelled) {
          setError(
            errorText(err) ||
              "Unable to load dashboard statistics."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };

  }, [
    user?.email,
    user?.role,
    user?.branch,
    refresh,
  ]);

  // ========================================
  // PREPARE API DATA
  // ========================================

  const summary = data?.summary || {};

  const sales = Array.isArray(data?.salesChart)
    ? data.salesChart.filter(
        (item) => item && typeof item === "object"
      )
    : [];

  const branches = Array.isArray(
    data?.branchPerformance
  )
    ? data.branchPerformance.filter(
        (item) => item && typeof item === "object"
      )
    : [];

  const recentOrders = Array.isArray(
    data?.recentOrders
  )
    ? data.recentOrders.filter(
        (item) => item && typeof item === "object"
      )
    : [];

  const maxSales = maximumRevenue(sales);

  const maxBranchSales =
    maximumRevenue(branches);

  // ========================================
  // SUMMARY CARDS
  // ========================================

  const cards = [
    {
      label: "Recorded Paid Sales",
      value: money(summary.revenue),
      Icon: IndianRupee,
      color: "maroon",
    },

    {
      label: "Total Orders",
      value: number(summary.totalOrders),
      Icon: ShoppingBag,
      color: "gold",
    },

    {
      label: manager
        ? "Customers With Orders"
        : "Verified Customers",

      value: number(summary.totalCustomers),

      Icon: Users,
      color: "blue",
    },

    {
      label: "Total Products",
      value: number(summary.totalProducts),
      Icon: Package,
      color: "maroon",
    },

    {
      label: "Pending Orders",
      value: number(summary.pendingOrders),
      Icon: Clock,
      color: "orange",
    },

    {
      label: "Delivered Orders",
      value: number(summary.deliveredOrders),
      Icon: Truck,
      color: "green",
    },

    {
      label: "Low Stock",
      value: number(summary.lowStock),
      Icon: AlertTriangle,
      color: "orange",
    },

    {
      label: "Out of Stock",
      value: number(summary.outOfStock),
      Icon: PackageX,
      color: "red",
    },
  ];

  return (
    <section className="dashboard-stats">

      {/* ==================================
          REFRESH TOOLBAR
      ================================== */}

      <div className="stats-header">

        <div className="stats-scope">

          <p>
            {manager
              ? "Statistics for your assigned branch"
              : "Statistics across all branches"}
          </p>

          {lastUpdated && (
            <small>
              Last refreshed:{" "}
              {lastUpdated.toLocaleTimeString(
                "en-IN",
                { timeZone: "Asia/Kolkata" }
              )}
            </small>
          )}

        </div>

        <button
          type="button"
          className="stats-refresh"
          disabled={loading}
          onClick={() =>
            setRefresh((previous) => previous + 1)
          }
        >
          <RefreshCw
            size={17}
            aria-hidden="true"
            className={
              loading ? "stats-spinning" : ""
            }
          />

          {loading ? "Refreshing..." : "Refresh"}

        </button>

      </div>

      {/* ==================================
          ERROR STATE
      ================================== */}

      {error && (
        <div className="stats-error" role="alert">

          <AlertTriangle
            size={21}
            aria-hidden="true"
          />

          <div>
            <strong>Unable to refresh dashboard</strong>

            <p>{error}</p>

            {data && (
              <small>
                Showing the last successfully
                loaded statistics.
              </small>
            )}
          </div>

        </div>
      )}

      {/* ==================================
          INITIAL LOADING
      ================================== */}

      {loading && !data && (
        <DashboardSkeleton />
      )}

      {data && (
        <div
          className="stats-data-content"
          aria-busy={loading}
        >

          {/* SUMMARY CARDS */}

          <div className="stats-grid">

            {cards.map((card) => (
              <StatsCard
                key={card.label}
                {...card}
              />
            ))}

          </div>

          {/* ==================================
              ANALYTICS CHARTS
          ================================== */}

          <div className="stats-charts">

            {/* SALES OVERVIEW */}

            <article className="stats-panel">

              <div className="stats-panel-heading">

                <div>
                  <h3>Sales Overview</h3>

                  <p className="stats-description">
                    Recorded paid sales during
                    the last 7 days.
                  </p>
                </div>

                <div className="stats-panel-icon">
                  <ChartNoAxesColumnIncreasing
                    size={22}
                    aria-hidden="true"
                  />
                </div>

              </div>

              {!sales.length ? (

                <div className="stats-empty">
                  No sales data available.
                </div>

              ) : (

                <>
                  <div className="stats-chart-scroll">

                    <div
                      className="sales-chart"
                      role="list"
                      aria-label="Daily paid sales"
                      style={{
                        gridTemplateColumns:
                          `repeat(${sales.length}, minmax(68px, 1fr))`,
                      }}
                    >

                      {sales.map((item, index) => (
                        <div
                          className="sales-column"
                          role="listitem"
                          key={`${item.date}-${index}`}
                        >

                          <span className="sales-value">
                            {money(item.revenue)}
                          </span>

                          <div
                            className="sales-track"
                            aria-hidden="true"
                          >

                            <div
                              className="sales-bar"
                              style={{
                                height: `${percentage(
                                  item.revenue,
                                  maxSales
                                )}%`,
                              }}
                            />

                          </div>

                          <span className="sales-date">
                            {dateLabel(item.date)}
                          </span>

                        </div>
                      ))}

                    </div>

                  </div>

                  <div className="sales-legend">

                    <span className="sales-legend-dot" />

                    Recorded paid sales

                  </div>
                </>

              )}

            </article>

            {/* BRANCH PERFORMANCE */}

            <article className="stats-panel">

              <div className="stats-panel-heading">

                <div>
                  <h3>Branch Performance</h3>

                  <p className="stats-description">
                    All-time recorded paid sales.
                  </p>
                </div>

                <div className="stats-panel-icon">
                  <Store
                    size={22}
                    aria-hidden="true"
                  />
                </div>

              </div>

              <div className="branch-performance">

                {!branches.length && (
                  <p className="stats-empty">
                    No branch data available.
                  </p>
                )}

                {branches.map((branch, index) => (
                  <div
                    key={branch._id || index}
                    className="branch-performance-item"
                  >

                    <div className="branch-performance-top">

                      <strong>
                        <Store
                          size={17}
                          aria-hidden="true"
                        />

                        {branch.name ||
                          "Unnamed branch"}
                      </strong>

                      <strong className="branch-revenue">
                        {money(branch.revenue)}
                      </strong>

                    </div>

                    <div
                      className="branch-progress"
                      aria-hidden="true"
                    >
                      <div
                        style={{
                          width: `${percentage(
                            branch.revenue,
                            maxBranchSales
                          )}%`,
                        }}
                      />
                    </div>

                    <small>
                      {number(branch.orders)} paid orders
                    </small>

                  </div>
                ))}

              </div>

              {branches.length > 1 && (
                <p className="branch-chart-note">
                  Bars compare each branch with
                  the highest recorded branch sales.
                </p>
              )}

            </article>

          </div>

          {/* ==================================
              RECENT ORDERS
          ================================== */}

          <article className="stats-panel">

            <div className="stats-panel-heading">

              <div>
                <h3>Recent Orders</h3>

                <p className="stats-description">
                  Latest available customer orders.
                </p>
              </div>

              <div className="stats-panel-icon">
                <ClipboardList
                  size={22}
                  aria-hidden="true"
                />
              </div>

            </div>

            <div
              className="stats-table-wrapper"
              tabIndex={0}
              role="region"
              aria-label="Recent orders table"
            >

              <table className="stats-table">

                <thead>
                  <tr>
                    <th scope="col">Order ID</th>
                    <th scope="col">Branch</th>
                    <th scope="col">Date</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>

                <tbody>

                  {!recentOrders.length && (
                    <tr>
                      <td
                        colSpan={5}
                        className="stats-table-empty"
                      >
                        No orders available.
                      </td>
                    </tr>
                  )}

                  {recentOrders.map((order, index) => {
                    const knownStatus =
                      Object.hasOwn(
                        STATUS_LABELS,
                        order.status
                      );

                    const status = knownStatus
                      ? order.status
                      : "unknown";

                    return (
                      <tr key={order._id || index}>

                        <td>
                          <strong
                            className="stats-order-id"
                            title={order._id || ""}
                          >
                            {order._id
                              ? `#${String(order._id)
                                  .slice(-8)
                                  .toUpperCase()}`
                              : "Unavailable"}
                          </strong>
                        </td>

                        <td>
                          {order.branchName ||
                            "Unavailable"}
                        </td>

                        <td>
                          {orderDate(order.createdAt)}
                        </td>

                        <td className="stats-order-amount">
                          {money(order.total)}
                        </td>

                        <td>
                          <span
                            className={
                              `stats-status stats-status-${status}`
                            }
                          >
                            <span
                              className="stats-status-dot"
                              aria-hidden="true"
                            />

                            {STATUS_LABELS[status] ||
                              "Unknown"}
                          </span>
                        </td>

                      </tr>
                    );
                  })}

                </tbody>

              </table>

            </div>

          </article>

        </div>
      )}

    </section>
  );
}