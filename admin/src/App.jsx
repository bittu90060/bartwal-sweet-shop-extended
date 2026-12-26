import React, {
  lazy,
  Suspense,
} from "react";

import useAdmin from "./hooks/useAdmin";

import "./App.css";

// ========================================
// LAZY LOADED ADMIN COMPONENTS
// ========================================

const Auth = lazy(
  () => import("./Auth")
);

const Dashboard = lazy(
  () => import("./pages/Dashboard")
);

// ========================================
// PERMITTED STAFF ROLES
// ========================================

const ALLOWED_ROLES = [
  "admin",
  "branch_manager",
];

// ========================================
// ADMIN LOADING COMPONENT
// ========================================

function AdminLoader() {
  return (
    <section
      className="admin-app-loader"
      role="status"
      aria-live="polite"
    >
      <div
        className="admin-app-spinner"
        aria-hidden="true"
      />

      <h2>Loading...</h2>

      <p>Please wait a moment.</p>
    </section>
  );
}

// ========================================
// ADMIN APPLICATION
// ========================================

export default function App() {
  const admin = useAdmin();

  const { user } = admin;

  const authorized = Boolean(
    user &&
    ALLOWED_ROLES.includes(user.role)
  );

  // ========================================
  // STAFF AUTHENTICATION
  // ========================================

  if (!authorized) {
    return (
      <main className="admin-login">
        <h1>Bartwal administration</h1>

        <Suspense fallback={<AdminLoader />}>
          <Auth staff />
        </Suspense>
      </main>
    );
  }

  // ========================================
  // ADMIN DASHBOARD
  // ========================================

  return (
    <Suspense fallback={<AdminLoader />}>
      <Dashboard admin={admin} />
    </Suspense>
  );
}