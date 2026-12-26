import React from "react";

import {
  Store,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import "./AdminHeader.css";

export default function AdminHeader({
  user,
  saving,
  logout,
}) {
  const displayName =
    user?.name || user?.email || "Staff";

  const initials = displayName
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const role =
    user?.role === "admin"
      ? "Administrator"
      : "Branch Manager";

  return (
    <header className="admin-header bws-admin-header">

      {/* BRAND */}

      <div className="bws-admin-brand">

        <div className="bws-admin-brand-icon">
          <Store size={25} aria-hidden="true" />
        </div>

        <div className="bws-admin-brand-text">

          <strong>Bartwal Admin</strong>

          <small>Bartwal Sweet Shop</small>

        </div>

      </div>

      {/* ACCOUNT INFORMATION */}

      <div className="bws-admin-header-actions">

        <div className="bws-admin-profile">

          <div
            className="bws-admin-avatar"
            aria-hidden="true"
          >
            {initials || "S"}
          </div>

          <div className="bws-admin-profile-info">

            <strong>{displayName}</strong>

            <small>
              <ShieldCheck
                size={13}
                aria-hidden="true"
              />

              {role}
            </small>

          </div>

        </div>

        {/* LOGOUT */}

        <button
          type="button"
          className="bws-admin-logout"
          disabled={saving}
          onClick={logout}
          aria-label="Logout"
        >
          <LogOut size={18} aria-hidden="true" />

          <span>Logout</span>
        </button>

      </div>

    </header>
  );
}