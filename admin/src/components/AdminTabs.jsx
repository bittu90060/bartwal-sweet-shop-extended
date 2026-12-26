import React from "react";

import {
  LayoutDashboard,
  ShoppingBag,
  Layers,
  MapPin,
  Package,
  Warehouse,
  FileText,
  Users,
  ChevronRight,
} from "lucide-react";

import "./AdminTabs.css";
import "./AdminNavigation.css";

// ========================================
// NAVIGATION ITEMS
// ========================================

const NAVIGATION_ITEMS = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
  },

  {
    id: "orders",
    label: "Orders",
    icon: ShoppingBag,
  },

  {
    id: "categories",
    label: "Categories",
    icon: Layers,
  },

  {
    id: "branches",
    label: "Branches",
    icon: MapPin,
  },

  {
    id: "products",
    label: "Products",
    icon: Package,
  },

  {
    id: "inventory",
    label: "Inventory",
    icon: Warehouse,
  },

  {
    id: "pages",
    label: "Pages",
    icon: FileText,
  },

  {
    id: "users",
    label: "Users",
    icon: Users,
  },
];

const MANAGER_TABS = [
  "overview",
  "orders",
  "inventory",
];

// ========================================
// ADMIN NAVIGATION
// ========================================

export default function AdminTabs({
  user,
  tab,
  T,
  saving,
}) {
  const isAdmin = user.role === "admin";

  const isManager =
    user.role === "branch_manager";

  const tabs = isAdmin
    ? NAVIGATION_ITEMS
    : isManager
      ? NAVIGATION_ITEMS.filter((item) =>
          MANAGER_TABS.includes(item.id)
        )
      : [];

  return (
    <nav
      className="admin-tabs bws-admin-navigation"
      aria-label="Admin navigation"
    >

      <div className="bws-navigation-heading">

        {isAdmin
          ? "Management"
          : "Branch Management"}

      </div>

      <div className="bws-navigation-items">

        {tabs.map((item) => {
          const Icon = item.icon;

          const selected = tab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              disabled={saving}
              aria-current={
                selected ? "page" : undefined
              }
              className={
                `bws-navigation-button ${
                  selected ? "selected-tab" : ""
                }`
              }
              onClick={() => T(item.id)}
            >

              <Icon
                size={20}
                strokeWidth={1.8}
                aria-hidden="true"
              />

              <span>{item.label}</span>

              {selected && (
                <ChevronRight
                  size={16}
                  className="bws-navigation-arrow"
                  aria-hidden="true"
                />
              )}

            </button>
          );
        })}

      </div>

    </nav>
  );
}