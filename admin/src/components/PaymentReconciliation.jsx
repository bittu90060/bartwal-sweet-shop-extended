import React, { useEffect, useState } from "react";
import { api, errorText } from "../api";

import "./PaymentReconciliation.css";

const LABELS = {
  confirmed: "Confirmed",
  pending: "Pending",
  requires_review: "Requires Review",
  inconsistent: "Inconsistent",
  cancelled: "Cancelled",
  invalid: "Invalid",
};

export default function PaymentReconciliation() {
  const [data, setData] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [filter, setFilter] = useState("all");

  const [search, setSearch] = useState("");

  const [revision, setRevision] = useState(0);

  // ========================================
  // LOAD RECONCILIATION REPORT
  // ========================================

  useEffect(() => {
    let cancelled = false;

    setLoading(true);

    setError("");

    api
      .get("/admin/reconciliation")

      .then((result) => {
        if (cancelled) return;

        if (
          !result?.summary ||
          !Array.isArray(result.report)
        ) {
          throw new Error(
            "Invalid reconciliation response."
          );
        }

        setData(result);
      })

      .catch((err) => {
        if (!cancelled) {
          setData(null);

          setError(
            errorText(err) ||
              "Unable to load reconciliation report."
          );
        }
      })

      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [revision]);

  // ========================================
  // SUMMARY
  // ========================================

  const summary = data?.summary || {};

  const attention =
    (summary.requires_review || 0) +
    (summary.inconsistent || 0) +
    (summary.invalid || 0);

  // ========================================
  // FILTER RECORDS
  // ========================================

  const rows = (data?.report || []).filter(
    (row) => {
      const matchesFilter =
        filter === "all" ||
        row.reconciliation === filter;

      const matchesSearch = String(
        row.orderId || ""
      )
        .toLowerCase()
        .includes(
          search.trim().toLowerCase()
        );

      return matchesFilter && matchesSearch;
    }
  );

  return (
    <section className="reconciliation-panel">

      {/* HEADER */}

      <div className="reconciliation-header">

        <h2>Payment Reconciliation</h2>

        <button
          type="button"
          className="reconciliation-refresh"
          disabled={loading}
          onClick={() =>
            setRevision((value) => value + 1)
          }
        >
          {loading ? "Loading..." : "Refresh"}
        </button>

      </div>

      {/* LOADING */}

      {loading && (
        <p role="status">
          Loading reconciliation report...
        </p>
      )}

      {/* ERROR */}

      {error && (
        <p
          className="reconciliation-error"
          role="alert"
        >
          {error}
        </p>
      )}

      {!loading && !error && data && (
        <>

          {/* STATISTICS */}

          <div className="reconciliation-stats">

            <div className="reconciliation-card">

              <span>Orders Reviewed</span>

              <strong>
                {summary.total || 0}
              </strong>

            </div>

            <div className="reconciliation-card recon-green">

              <span>Confirmed Records</span>

              <strong>
                {summary.confirmed || 0}
              </strong>

            </div>

            <div className="reconciliation-card recon-orange">

              <span>Pending Payments</span>

              <strong>
                {summary.pending || 0}
              </strong>

            </div>

            <div className="reconciliation-card recon-red">

              <span>Requires Attention</span>

              <strong>{attention}</strong>

            </div>

          </div>

          {data.truncated && (
            <p className="reconciliation-note">
              Showing the latest 500 orders.
              Summary values apply to these records only.
            </p>
          )}

          {/* SEARCH AND FILTER */}

          <div className="reconciliation-toolbar">

            <input
              type="search"
              aria-label="Search order ID"
              placeholder="Search order ID..."
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
            />

            <select
              aria-label="Filter reconciliation status"
              value={filter}
              onChange={(e) =>
                setFilter(e.target.value)
              }
            >
              <option value="all">
                All Statuses
              </option>

              {Object.entries(LABELS).map(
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

          {/* TABLE */}

          <div className="reconciliation-table-wrap">

            <table className="reconciliation-table">

              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Amount</th>
                  <th>Order Status</th>
                  <th>Reconciliation</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((row) => (
                  <tr key={row.orderId}>

                    <td>{row.orderId}</td>

                    <td>
                      {Number.isFinite(row.total)
                        ? `₹${row.total.toFixed(2)}`
                        : "—"}
                    </td>

                    <td>
                      {String(
                        row.status || "Unknown"
                      ).replace(/_/g, " ")}
                    </td>

                    <td>
                      <span
                        className={
                          `recon-badge recon-${row.reconciliation}`
                        }
                      >
                        {
                          LABELS[
                            row.reconciliation
                          ] || "Unknown"
                        }
                      </span>
                    </td>

                  </tr>
                ))}

                {!rows.length && (
                  <tr>
                    <td
                      colSpan={4}
                      className="reconciliation-empty"
                    >
                      No matching orders found.
                    </td>
                  </tr>
                )}
              </tbody>

            </table>

          </div>

          <p className="reconciliation-note">
            Showing {rows.length} of{" "}
            {summary.total} reviewed orders.
          </p>

        </>
      )}

    </section>
  );
}