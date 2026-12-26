import React, {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
  RefreshCw,
  WifiOff,
  PackageOpen,
} from "lucide-react";

import "./Feedback.css";

// ========================================
// TOAST CONFIGURATION
// ========================================

const ToastContext = createContext(null);

const TOAST_TYPES = {
  success: {
    title: "Success",
    Icon: CheckCircle2,
  },

  error: {
    title: "Error",
    Icon: AlertCircle,
  },

  warning: {
    title: "Warning",
    Icon: AlertTriangle,
  },

  info: {
    title: "Information",
    Icon: Info,
  },
};

// ========================================
// TOAST COMPONENT
// ========================================

function Toast({ toast, dismiss }) {
  const [hovered, setHovered] = useState(false);

  const [focused, setFocused] = useState(false);

  const config = TOAST_TYPES[toast.type];

  const Icon = config.Icon;

  const paused = hovered || focused;

  // AUTO DISMISS

  useEffect(() => {
    if (paused || toast.type === "error") {
      return;
    }

    const timer = setTimeout(() => {
      dismiss(toast.id);
    }, 5000);

    return () => clearTimeout(timer);

  }, [
    toast.id,
    toast.type,
    dismiss,
    paused,
  ]);

  return (
    <div
      className={`bws-toast bws-toast-${toast.type}`}
      role={
        toast.type === "error"
          ? "alert"
          : "status"
      }
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >

      {/* NOTIFICATION ICON */}

      <div className="bws-toast-icon">

        <Icon
          size={24}
          aria-hidden="true"
        />

      </div>

      {/* NOTIFICATION CONTENT */}

      <div className="bws-toast-content">

        <strong>{config.title}</strong>

        <p>{toast.message}</p>

      </div>

      {/* DISMISS BUTTON */}

      <button
        type="button"
        className="bws-toast-close"
        aria-label="Dismiss notification"
        onClick={() => dismiss(toast.id)}
      >

        <X
          size={17}
          aria-hidden="true"
        />

      </button>

    </div>
  );
}

// ========================================
// GLOBAL TOAST PROVIDER
// ========================================

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const nextId = useRef(0);

  // REMOVE NOTIFICATION

  const dismiss = useCallback((id) => {
    setToasts((previous) =>
      previous.filter(
        (toast) => toast.id !== id
      )
    );
  }, []);

  // CREATE NOTIFICATION

  const notify = useCallback(
    (message, type = "info") => {
      if (
        typeof message !== "string" ||
        !message.trim()
      ) {
        return;
      }

      const safeType = Object.hasOwn(
        TOAST_TYPES,
        type
      )
        ? type
        : "info";

      const id = ++nextId.current;

      setToasts((previous) => {
        // PREVENT DUPLICATE TOASTS

        const duplicate = previous.some(
          (toast) =>
            toast.message === message.trim() &&
            toast.type === safeType
        );

        if (duplicate) {
          return previous;
        }

        return [
          ...previous,
          {
            id,
            message: message.trim(),
            type: safeType,
          },
        ].slice(-5);
      });
    },
    []
  );

  return (
    <ToastContext.Provider
      value={{ notify, dismiss }}
    >

      {children}

      <div
        className="bws-toast-container"
        role="region"
        aria-label="Notifications"
      >

        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            toast={toast}
            dismiss={dismiss}
          />
        ))}

      </div>

    </ToastContext.Provider>
  );
}

// ========================================
// TOAST HOOK
// ========================================

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error(
      "useToast must be used inside ToastProvider."
    );
  }

  return context;
}

// ========================================
// BASIC SKELETON LOADER
// ========================================

export function Skeleton({
  width = "100%",
  height = "16px",
  className = "",
}) {
  return (
    <div
      className={`bws-skeleton ${className}`}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}

// ========================================
// STATISTICS CARD SKELETON
// ========================================

export function StatsSkeleton({
  count = 8,
}) {
  const total = Number.isInteger(count)
    ? Math.min(24, Math.max(1, count))
    : 8;

  return (
    <div
      className="bws-stats-skeleton-grid"
      role="status"
      aria-label="Loading statistics"
    >

      {Array.from(
        { length: total },
        (_, index) => (
          <div
            key={index}
            className="bws-stats-skeleton-card"
            aria-hidden="true"
          >

            <div className="bws-stats-skeleton-header">

              <Skeleton
                width="65%"
                height="15px"
              />

              <Skeleton
                width="40px"
                height="40px"
              />

            </div>

            <Skeleton
              width="70%"
              height="28px"
            />

            <Skeleton
              width="50%"
              height="12px"
            />

          </div>
        )
      )}

    </div>
  );
}

// ========================================
// TABLE SKELETON
// ========================================

export function TableSkeleton({
  rows = 6,
  columns = 5,
}) {
  const rowCount = Number.isInteger(rows)
    ? Math.min(30, Math.max(1, rows))
    : 6;

  const columnCount = Number.isInteger(columns)
    ? Math.min(12, Math.max(1, columns))
    : 5;

  return (
    <div
      className="bws-table-skeleton"
      role="status"
      aria-label="Loading records"
    >

      <div
        className="bws-table-skeleton-inner"
        aria-hidden="true"
      >

        <div
          className="bws-table-skeleton-header"
          style={{
            gridTemplateColumns:
              `repeat(${columnCount}, minmax(80px, 1fr))`,
          }}
        >

          {Array.from(
            { length: columnCount },
            (_, index) => (
              <Skeleton
                key={index}
                width="75%"
                height="14px"
              />
            )
          )}

        </div>

        {Array.from(
          { length: rowCount },
          (_, rowIndex) => (
            <div
              key={rowIndex}
              className="bws-table-skeleton-row"
              style={{
                gridTemplateColumns:
                  `repeat(${columnCount}, minmax(80px, 1fr))`,
              }}
            >

              {Array.from(
                { length: columnCount },
                (_, columnIndex) => (
                  <Skeleton
                    key={columnIndex}
                    width="85%"
                    height="16px"
                  />
                )
              )}

            </div>
          )
        )}

      </div>

    </div>
  );
}

// ========================================
// PRODUCT SKELETON
// ========================================

export function ProductSkeleton({
  count = 8,
}) {
  const total = Number.isInteger(count)
    ? Math.min(24, Math.max(1, count))
    : 8;

  return (
    <div
      className="bws-product-skeleton-grid"
      role="status"
      aria-label="Loading products"
    >

      {Array.from(
        { length: total },
        (_, index) => (
          <div
            key={index}
            className="bws-product-skeleton-card"
            aria-hidden="true"
          >

            <div className="bws-skeleton bws-skeleton-image" />

            <Skeleton
              width="85%"
              height="20px"
            />

            <Skeleton
              width="60%"
              height="13px"
            />

            <Skeleton
              width="40%"
              height="20px"
            />

            <Skeleton height="40px" />

          </div>
        )
      )}

    </div>
  );
}

// ========================================
// ERROR STATE
// ========================================

export function ErrorState({
  title = "Something went wrong",
  message =
    "Unable to load the requested information. Please try again.",
  onRetry,
}) {
  return (
    <section
      className="bws-feedback-state"
      role="alert"
    >

      <div className="bws-feedback-icon bws-feedback-error">

        <WifiOff
          size={32}
          aria-hidden="true"
        />

      </div>

      <h2>{title}</h2>

      <p>{message}</p>

      {typeof onRetry === "function" && (
        <button
          type="button"
          className="bws-feedback-button"
          onClick={onRetry}
        >

          <RefreshCw
            size={17}
            aria-hidden="true"
          />

          Try Again

        </button>
      )}

    </section>
  );
}

// ========================================
// EMPTY STATE
// ========================================

export function EmptyState({
  title = "No records found",
  message =
    "There are no records available right now.",
  actionLabel,
  onAction,
}) {
  return (
    <section className="bws-feedback-state">

      <div className="bws-feedback-icon">

        <PackageOpen
          size={32}
          aria-hidden="true"
        />

      </div>

      <h2>{title}</h2>

      <p>{message}</p>

      {actionLabel &&
        typeof onAction === "function" && (

          <button
            type="button"
            className="bws-feedback-button"
            onClick={onAction}
          >

            {actionLabel}

          </button>

        )}

    </section>
  );
}

// ========================================
// GLOBAL ERROR BOUNDARY
// ========================================

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);

    this.state = {
      hasError: false,
    };
  }

  static getDerivedStateFromError() {
    return {
      hasError: true,
    };
  }

  resetError = () => {
    this.setState({
      hasError: false,
    });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="bws-global-error">

          <ErrorState
            title="Admin Dashboard Error"
            message="The administration panel encountered an unexpected error."
            onRetry={this.resetError}
          />

        </div>
      );
    }

    return this.props.children;
  }
}