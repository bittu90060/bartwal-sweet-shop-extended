import React, {
  useState,
  useEffect,
  useMemo,
} from "react";

import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";

import { nextStatus } from "../constants/orderStatus";

import { formatValue } from "../utils/formatValue";

import {
  useToast,
  TableSkeleton,
  ErrorState,
  EmptyState,
} from "./Feedback";

import "./AdminTable.css";

// ========================================
// TABLE CONFIGURATION
// ========================================

const PAGE_SIZES = [10, 25, 50, 100];

const UNSORTABLE = [
  "image",
  "address",
  "variants",
];

// ========================================
// TABLE HELPERS
// ========================================

function getId(value) {
  return String(
    value?._id ?? value ?? ""
  );
}

function referenceName(
  value,
  references = []
) {
  if (value?.name) {
    return value.name;
  }

  const id = getId(value);

  return (
    references.find(
      (item) => getId(item) === id
    )?.name || id
  );
}

function getSortValue(
  row,
  key,
  references
) {
  const value = row[key];

  if (key === "product") {
    return referenceName(
      value,
      references.products
    );
  }

  if (key === "branch") {
    return referenceName(
      value,
      references.branches
    );
  }

  if (key === "category") {
    return referenceName(
      value,
      references.categories
    );
  }

  if (
    key === "createdAt" ||
    key === "updatedAt"
  ) {
    const date = new Date(value).getTime();

    return Number.isFinite(date)
      ? date
      : 0;
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return Number(value);
  }

  if (Array.isArray(value)) {
    return value.join(", ");
  }

  return String(value ?? "");
}

// ========================================
// CSV CELL SAFETY
// ========================================

function csvCell(value) {
  let text = String(value ?? "");

  // Prevent spreadsheet formula interpretation.

  if (/^[\s]*[=+\-@\t\r\n]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

// ========================================
// CSV EXPORT
// ========================================

function downloadCSV(
  rows,
  fields,
  tab,
  references
) {
  // Exclude delivery addresses and image URLs.

  const exportFields = fields.filter(
    ([key]) =>
      !["address", "image"].includes(key)
  );

  const header = [
    "S.No.",

    ...exportFields.map(
      ([, label]) => label
    ),
  ]
    .map(csvCell)
    .join(",");

  const body = rows.map((row, index) => {
    const values = exportFields.map(
      ([key]) => {
        if (key === "variants") {
          const variants = Array.isArray(
            row.variants
          )
            ? row.variants
            : [];

          return variants
            .map(
              (variant) =>
                `${variant.weight || ""}: INR ${variant.price ?? 0}`
            )
            .join(" | ");
        }

        if (
          key === "createdAt" ||
          key === "updatedAt"
        ) {
          if (!row[key]) {
            return "";
          }

          const date = new Date(row[key]);

          return Number.isFinite(
            date.getTime()
          )
            ? date.toISOString()
            : "";
        }

        return getSortValue(
          row,
          key,
          references
        );
      }
    );

    return [
      index + 1,
      ...values,
    ]
      .map(csvCell)
      .join(",");
  });

  const csv = [
    header,
    ...body,
  ].join("\r\n");

  const blob = new Blob(
    ["\uFEFF", csv],

    {
      type: "text/csv;charset=utf-8;",
    }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =
    `bartwal-${tab}-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

  try {
    document.body.appendChild(link);

    link.click();

  } finally {
    link.remove();

    setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }
}

// ========================================
// ADMIN TABLE
// ========================================

export default function AdminTable({
  user,

  tab,

  fields = [],

  rows = [],

  filteredRows = [],

  loading,

  saving,

  tableError,

  retryTable,

  branches = [],

  categories = [],

  products = [],

  search,

  branchFilter,

  stockFilter,

  editRow,

  deleteRecord,

  advanceOrder,
}) {
  const { notify } = useToast();

  const [page, setPage] = useState(1);

  const [pageSize, setPageSize] =
    useState(10);

  const [statusFilter, setStatusFilter] =
    useState("");

  const [sort, setSort] = useState({
    key: "",
    direction: "asc",
  });

  const references = useMemo(
    () => ({
      branches,
      categories,
      products,
    }),

    [
      branches,
      categories,
      products,
    ]
  );

  // ========================================
  // RESET TABLE WHEN TAB CHANGES
  // ========================================

  useEffect(() => {
    setPage(1);

    setStatusFilter("");

    setSort({
      key: "",
      direction: "asc",
    });

  }, [tab]);

  useEffect(() => {
    setPage(1);

  }, [
    search,
    branchFilter,
    stockFilter,
    statusFilter,
    pageSize,
    sort,
  ]);

  // ========================================
  // ORDER STATUS FILTER
  // ========================================

  const statuses = useMemo(
    () =>
      [
        ...new Set(
          rows
            .map((row) => row.status)
            .filter(
              (status) =>
                typeof status === "string" &&
                Boolean(status)
            )
        ),
      ].sort(),

    [rows]
  );

  // ========================================
  // FILTER AND SORT ROWS
  // ========================================

  const sortedRows = useMemo(() => {
    let result = [...filteredRows];

    if (
      tab === "orders" &&
      statusFilter
    ) {
      result = result.filter(
        (row) => row.status === statusFilter
      );
    }

    if (sort.key) {
      result.sort((a, b) => {
        const left = getSortValue(
          a,
          sort.key,
          references
        );

        const right = getSortValue(
          b,
          sort.key,
          references
        );

        let comparison;

        if (
          typeof left === "number" &&
          typeof right === "number"
        ) {
          comparison = left - right;

        } else {
          comparison = String(left)
            .localeCompare(
              String(right),
              "en",
              {
                numeric: true,
                sensitivity: "base",
              }
            );
        }

        return sort.direction === "asc"
          ? comparison
          : -comparison;
      });
    }

    return result;

  }, [
    filteredRows,
    tab,
    statusFilter,
    sort,
    references,
  ]);

  // ========================================
  // PAGINATION
  // ========================================

  const totalRecords = sortedRows.length;

  const totalPages = Math.max(
    1,

    Math.ceil(
      totalRecords / pageSize
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const startIndex =
    (currentPage - 1) * pageSize;

  const endIndex = Math.min(
    startIndex + pageSize,
    totalRecords
  );

  const visibleRows = sortedRows.slice(
    startIndex,
    endIndex
  );

  useEffect(() => {
    setPage((previous) =>
      Math.min(previous, totalPages)
    );

  }, [totalPages]);

  // ========================================
  // PAGE NUMBERS
  // ========================================

  const firstPage = Math.max(
    1,

    Math.min(
      currentPage - 2,
      totalPages - 4
    )
  );

  const pageNumbers = Array.from(
    {
      length: Math.min(5, totalPages),
    },

    (_, index) => firstPage + index
  );

  // ========================================
  // SORT COLUMN
  // ========================================

  function changeSort(key) {
    setSort((previous) => ({
      key,

      direction:
        previous.key === key &&
        previous.direction === "asc"
          ? "desc"
          : "asc",
    }));
  }

  // ========================================
  // SORT ICON
  // ========================================

  function SortIcon({ column }) {
    if (sort.key !== column) {
      return <ArrowUpDown size={14} />;
    }

    return sort.direction === "asc"
      ? <ArrowUp size={14} />
      : <ArrowDown size={14} />;
  }

  const busy = loading || saving;

  const isAdmin =
    user?.role === "admin";

  // ========================================
  // HANDLE CSV EXPORT
  // ========================================

  function exportRecords() {
    if (
      !isAdmin ||
      busy ||
      tableError ||
      !totalRecords
    ) {
      return;
    }

    try {
      downloadCSV(
        sortedRows,
        fields,
        tab,
        references
      );

      notify(
        "CSV download started.",
        "info"
      );

    } catch {
      notify(
        "Unable to export records.",
        "error"
      );
    }
  }

  // ========================================
  // TABLE USER INTERFACE
  // ========================================

  return (
    <section
      className="advanced-admin-table"
      aria-busy={Boolean(loading)}
    >

      {/* TABLE CONTROLS */}

      <div className="table-control-bar">

        <div className="table-control-left">

          {/* PAGE SIZE */}

          <label
            className="table-page-size"
            htmlFor="tablePageSize"
          >

            Show

            <select
              id="tablePageSize"
              value={pageSize}
              disabled={busy}
              onChange={(event) => {
                setPageSize(
                  Number(event.target.value)
                );

                setPage(1);
              }}
            >

              {PAGE_SIZES.map((size) => (
                <option
                  key={size}
                  value={size}
                >
                  {size}
                </option>
              ))}

            </select>

            records

          </label>

          {/* ORDER STATUS FILTER */}

          {tab === "orders" && (

            <select
              aria-label="Filter order status"
              value={statusFilter}
              disabled={busy || Boolean(tableError)}
              onChange={(event) => {
                setStatusFilter(
                  event.target.value
                );

                setPage(1);
              }}
            >

              <option value="">
                All Order Statuses
              </option>

              {statuses.map((status) => (
                <option
                  key={status}
                  value={status}
                >
                  {status.replace(/_/g, " ")}
                </option>
              ))}

            </select>

          )}

        </div>

        {/* CSV EXPORT */}

        {isAdmin && (

          <button
            type="button"
            className="export-csv-btn"
            disabled={
              busy ||
              Boolean(tableError) ||
              totalRecords === 0
            }
            onClick={exportRecords}
          >

            <Download
              size={17}
              aria-hidden="true"
            />

            Export CSV

          </button>

        )}

      </div>

      {/* ==================================
          TABLE LOADING SKELETON
      ================================== */}

      {loading ? (

        <TableSkeleton
          rows={6}
          columns={fields.length + 2}
        />

      ) : tableError ? (

        /* API ERROR */

        <ErrorState
          title="Unable to load records"
          message={tableError}
          onRetry={retryTable}
        />

      ) : (

        <>

          {/* DATA TABLE */}

          <div
            className="admin-table-container"
            tabIndex={0}
            role="region"
            aria-label={`${tab} records table`}
          >

            <table className="admin-table">

              <thead>
                <tr>

                  <th scope="col">
                    S.No.
                  </th>

                  {fields.map(([key, label]) => (
                    <th
                      key={key}
                      scope="col"
                      aria-sort={
                        UNSORTABLE.includes(key)
                          ? undefined
                          : sort.key === key

                            ? sort.direction === "asc"

                              ? "ascending"

                              : "descending"

                            : "none"
                      }
                    >

                      {UNSORTABLE.includes(key) ? (

                        label

                      ) : (

                        <button
                          type="button"
                          className="table-sort-btn"
                          disabled={busy}
                          onClick={() =>
                            changeSort(key)
                          }
                        >

                          {label}

                          <SortIcon column={key} />

                        </button>

                      )}

                    </th>
                  ))}

                  <th scope="col">Action</th>

                </tr>
              </thead>

              <tbody>

                {/* EMPTY STATE */}

                {visibleRows.length === 0 ? (

                  <tr>

                    <td
                      className="table-empty"
                      colSpan={fields.length + 2}
                    >

                      <EmptyState
                        title="No records found"
                        message={
                          search ||
                          branchFilter ||
                          stockFilter ||
                          statusFilter

                            ? "No records match your current filters."

                            : "There are no records available in this section."
                        }
                      />

                    </td>

                  </tr>

                ) : (

                  visibleRows.map((row, index) => (
                    <tr key={row._id}>

                      {/* SERIAL NUMBER */}

                      <td>
                        {startIndex + index + 1}
                      </td>

                      {/* RECORD FIELDS */}

                      {fields.map(([key]) => (
                        <td key={key}>

                          {formatValue(
                            row,
                            key,
                            references
                          )}

                        </td>
                      ))}

                      {/* ACTION BUTTONS */}

                      <td>

                        {tab === "orders" ? (

                          nextStatus[row.status] ? (

                            <button
                              type="button"
                              className="edit-btn"
                              disabled={busy}
                              onClick={() =>
                                advanceOrder(row)
                              }
                            >

                              Advance Status

                            </button>

                          ) : "-"

                        ) : isAdmin ? (

                          <div className="table-actions">

                            <button
                              type="button"
                              className="edit-btn"
                              disabled={busy}
                              onClick={() =>
                                editRow(row)
                              }
                            >

                              Edit

                            </button>

                            <button
                              type="button"
                              className="delete-btn"
                              disabled={busy}
                              onClick={() =>
                                deleteRecord(row)
                              }
                            >

                              Delete

                            </button>

                          </div>

                        ) : "-"}

                      </td>

                    </tr>
                  ))

                )}

              </tbody>

            </table>

          </div>

          {/* ==================================
              PAGINATION FOOTER
          ================================== */}

          <div className="table-pagination">

            <p aria-live="polite">

              Showing{" "}

              <strong>
                {totalRecords
                  ? startIndex + 1
                  : 0}
              </strong>

              {" "}to{" "}

              <strong>{endIndex}</strong>

              {" "}of{" "}

              <strong>{totalRecords}</strong>

              {" "}loaded records

            </p>

            <nav
              className="pagination-buttons"
              aria-label="Table pagination"
            >

              {/* PREVIOUS */}

              <button
                type="button"
                disabled={
                  busy ||
                  currentPage === 1
                }
                onClick={() =>
                  setPage(currentPage - 1)
                }
              >

                <ChevronLeft
                  size={16}
                  aria-hidden="true"
                />

                Previous

              </button>

              {/* PAGE NUMBERS */}

              {pageNumbers.map((item) => (
                <button
                  type="button"
                  key={item}
                  disabled={busy}
                  aria-current={
                    currentPage === item
                      ? "page"
                      : undefined
                  }
                  className={
                    currentPage === item
                      ? "active-page"
                      : ""
                  }
                  onClick={() => setPage(item)}
                >

                  {item}

                </button>
              ))}

              {/* NEXT */}

              <button
                type="button"
                disabled={
                  busy ||
                  currentPage >= totalPages
                }
                onClick={() =>
                  setPage(currentPage + 1)
                }
              >

                Next

                <ChevronRight
                  size={16}
                  aria-hidden="true"
                />

              </button>

            </nav>

          </div>

        </>

      )}

    </section>
  );
}