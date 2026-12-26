import React from "react";

import Auth from "./Auth";

import Dashboard from "./pages/Dashboard";

import useAdmin from "./hooks/useAdmin";

import "./App.css";

// ========================================
// PERMITTED STAFF ROLES
// ========================================

const ALLOWED_ROLES = [
  "admin",
  "branch_manager",
];

// ========================================
// ADMIN APPLICATION
// ========================================

export default function App() {
  const admin = useAdmin();

  const { user } = admin;

  // STAFF AUTHENTICATION

  if (
    !user ||
    !ALLOWED_ROLES.includes(user.role)
  ) {
    return (
      <main className="admin-login">

        <h1>Bartwal administration</h1>

        <Auth staff />

      </main>
    );
  }

  // ADMIN DASHBOARD

  return <Dashboard admin={admin} />;
}