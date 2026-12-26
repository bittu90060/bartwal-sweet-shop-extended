import React from "react";

import AdminHeader from "../components/AdminHeader";
import AdminTabs from "../components/AdminTabs";
import DashboardStats from "../components/DashboardStats";
import InventorySummary from "../components/InventorySummary";
import AdminToolbar from "../components/AdminToolbar";
import InventoryFilters from "../components/InventoryFilters";
import AdminTable from "../components/AdminTable";
import UserManagement from "../components/UserManagement";
import PaymentReconciliation from "../components/PaymentReconciliation";

import EditForm from "../EditForm";

import "./Dashboard.css";

// ========================================
// PAGE INFORMATION
// ========================================

const PAGE_INFO = {
  overview: {
    title: "Business Overview",
    description:
      "Monitor your shop performance and operations.",
  },

  orders: {
    title: "Order Management",
    description:
      "Manage customer orders and delivery progress.",
  },

  categories: {
    title: "Category Management",
    description:
      "Organize your sweet shop product categories.",
  },

  branches: {
    title: "Branch Management",
    description:
      "Manage your branches and delivery locations.",
  },

  products: {
    title: "Product Management",
    description:
      "Manage sweets, images, variants and prices.",
  },

  inventory: {
    title: "Inventory Management",
    description:
      "Monitor stock availability and branch inventory.",
  },

  pages: {
    title: "Page Management",
    description:
      "Manage your website pages and policies.",
  },

  users: {
    title: "User Management",
    description:
      "Manage customer accounts and staff permissions.",
  },
};

// ========================================
// DASHBOARD
// ========================================

export default function Dashboard({ admin }) {
  const {
    user,
    tab,
    rows,
    error,
    success,
    draft,
    D,
    id,
    branches,
    categories,
    products,
    saving,
    saveData,
    cancelForm,
  } = admin;

  const isAdmin = user.role === "admin";

  const isManager =
    user.role === "branch_manager";

  const page =
    PAGE_INFO[tab] || PAGE_INFO.overview;

  return (
    <div className="bws-admin-layout">

      {/* GLOBAL HEADER */}

      <AdminHeader {...admin} />

      <div className="bws-admin-workspace">

        {/* SIDEBAR */}

        <aside className="bws-admin-sidebar">
          <AdminTabs {...admin} />
        </aside>

        {/* MAIN CONTENT */}

        <main
          className="admin-main"
          id="admin-main-content"
        >

          {/* PAGE HEADER */}

          <div className="bws-dashboard-heading">

            <div>
              <h1>Management Dashboard</h1>

              <p>
                Welcome, {user.name || "Staff Member"}
              </p>
            </div>

            <div className="bws-dashboard-role">
              <span className="bws-role-dot" />

              {isAdmin
                ? "Administrator"
                : "Branch Manager"}
            </div>

          </div>

          {/* BRANCH MANAGEMENT NOTICE */}

          {isManager && (
            <div className="bws-manager-notice">
              You are managing orders and inventory
              for your assigned branch.
            </div>
          )}

          {/* CURRENT SECTION */}

          <div className="bws-section-heading">

            <div>
              <h2>{page.title}</h2>

              <p>{page.description}</p>
            </div>

          </div>

          {/* DASHBOARD OVERVIEW */}

          {tab === "overview" ? (

            <div className="bws-dashboard-content">

              <DashboardStats
                key={`${user.email}-${user.role}-${user.branch || ""}`}
                user={user}
              />

            </div>

          ) : tab === "users" && isAdmin ? (

            /* USER MANAGEMENT */

            <div className="bws-dashboard-content">
              <UserManagement />
            </div>

          ) : (

            <>

              {/* INVENTORY STATISTICS */}

              {tab === "inventory" && (
                <div className="bws-inventory-overview">

                  <InventorySummary rows={rows} />

                </div>
              )}

              {/* MANAGEMENT TOOLBAR */}

              <div className="bws-management-panel">

                <AdminToolbar {...admin} />

                {/* INVENTORY FILTERS */}

                {tab === "inventory" && (
                  <InventoryFilters {...admin} />
                )}

                {/* ERROR MESSAGE */}

                {error && !draft && (
                  <p
                    className="admin-error"
                    role="alert"
                  >
                    {error}
                  </p>
                )}

                {/* SUCCESS MESSAGE */}

                {success && (
                  <p
                    className="admin-success"
                    role="status"
                  >
                    {success}
                  </p>
                )}

                {/* CREATE / EDIT FORM */}

                {draft &&
                  tab !== "orders" &&
                  isAdmin && (

                    <div className="bws-admin-edit-panel">

                      <EditForm
                        key={`${tab}-${id || "new"}`}
                        tab={tab}
                        draft={draft}
                        D={D}
                        id={id}
                        branches={branches}
                        categories={categories}
                        products={products}
                        saving={saving}
                        error={error}
                        onSave={saveData}
                        onCancel={cancelForm}
                      />

                    </div>

                  )}

                {/* RECORD TABLE */}

                <AdminTable
                  key={tab}
                  {...admin}
                />

              </div>

              {/* EXISTING RECONCILIATION COMPONENT */}

              {tab === "orders" && isAdmin && (
                <div className="bws-reconciliation-panel">

                  <PaymentReconciliation
                    key={user.email}
                  />

                </div>
              )}

            </>

          )}

        </main>

      </div>

    </div>
  );
}