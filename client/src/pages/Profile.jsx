import React, { useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";

import {
  UserRound,
  Mail,
  ShieldCheck,
  LockKeyhole,
  Eye,
  EyeOff,
  CheckCircle2,
  ShoppingBag,
} from "lucide-react";

import { api, setAuth, errorText } from "../api";

import "./Profile.css";

// ========================================
// REUSABLE PASSWORD FIELD
// ========================================

function PasswordField({
  label,
  name,
  value,
  onChange,
  autoComplete,
  disabled,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="profile-field">
      <label htmlFor={name}>
        {label}
      </label>

      <div className="profile-password-field">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          placeholder={`Enter ${label.toLowerCase()}`}
          autoComplete={autoComplete}
          disabled={disabled}
          maxLength={72}
          required
          onChange={(e) =>
            onChange(e.target.value)
          }
        />

        <button
          type="button"
          className="profile-eye-btn"
          disabled={disabled}
          aria-label={
            visible
              ? `Hide ${label}`
              : `Show ${label}`
          }
          aria-pressed={visible}
          onClick={() =>
            setVisible((prev) => !prev)
          }
        >
          {visible ? (
            <EyeOff size={19} />
          ) : (
            <Eye size={19} />
          )}
        </button>
      </div>
    </div>
  );
}

// ========================================
// PROFILE PAGE
// ========================================

export default function Profile() {
  const user = useSelector(
    (state) => state.auth.user
  );

  const [currentPassword, setCurrentPassword] =
    useState("");

  const [newPassword, setNewPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  // ========================================
  // CLEAR PASSWORD FIELDS
  // ========================================

  function clearPasswords() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  // ========================================
  // CHANGE PASSWORD
  // ========================================

  async function changePassword(e) {
    e.preventDefault();

    if (loading || !user) return;

    setError("");
    setSuccess("");

    // Current password validation

    if (!currentPassword) {
      setError(
        "Please enter your current password."
      );

      return;
    }

    // New password validation

    if (
      newPassword.length < 8 ||
      new TextEncoder().encode(newPassword)
        .length > 72
    ) {
      setError(
        "Password must contain at least 8 characters and at most 72 UTF-8 bytes."
      );

      return;
    }

    // Check old and new password

    if (
      currentPassword === newPassword
    ) {
      setError(
        "New password must be different from the current password."
      );

      return;
    }

    // Confirm password validation

    if (
      newPassword !== confirmPassword
    ) {
      setError(
        "Passwords do not match."
      );

      return;
    }

    setLoading(true);

    try {
      const result = await api.post(
        "/auth/change-password",
        {
          currentPassword,
          newPassword,
        }
      );

      clearPasswords();

      setSuccess(
        result?.message ||
          "Password changed successfully. Please login again."
      );

      // Clear Redux authentication

      setAuth(null);

    } catch (err) {
      setError(
        errorText(err) ||
          "Unable to change password."
      );

    } finally {
      setLoading(false);
    }
  }

  // ========================================
  // NOT LOGGED IN
  // ========================================

  if (!user) {
    return (
      <section className="profile-page">
        <div className="profile-login-required">

          {success ? (
            <CheckCircle2
              size={55}
              className="profile-success-icon"
            />
          ) : (
            <LockKeyhole size={45} />
          )}

          <h2>
            {success
              ? "Password Changed"
              : "Login Required"}
          </h2>

          <p role="status">
            {success ||
              "Please login to view your profile."}
          </p>

          <Link
            className="profile-primary-btn"
            to="/auth"
          >
            Go to Login
          </Link>

        </div>
      </section>
    );
  }

  // ========================================
  // USER INITIALS
  // ========================================

  const initials = (
    user.name || "Customer"
  )
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) =>
      word.charAt(0).toUpperCase()
    )
    .join("");

  // ========================================
  // PROFILE UI
  // ========================================

  return (
    <section className="profile-page">

      {/* Page Heading */}

      <div className="profile-page-heading">
        <h1>My Account</h1>

        <p>
          Manage your profile and account
          security.
        </p>
      </div>

      <div className="profile-layout">

        {/* ==============================
            PROFILE CARD
        =============================== */}

        <aside className="profile-card">

          <div className="profile-banner" />

          <div className="profile-card-content">

            <div className="profile-avatar">
              {initials || (
                <UserRound size={35} />
              )}
            </div>

            <h2 className="profile-name">
              {user.name || "Customer"}
            </h2>

            <span className="profile-role">
              {(
                user.role || "customer"
              ).replaceAll("_", " ")}
            </span>

            <div className="profile-details">

              <div className="profile-detail">
                <UserRound size={20} />

                <div>
                  <span>Full Name</span>
                  <strong>
                    {user.name}
                  </strong>
                </div>
              </div>

              <div className="profile-detail">
                <Mail size={20} />

                <div>
                  <span>Email Address</span>
                  <strong>
                    {user.email}
                  </strong>
                </div>
              </div>

              <div className="profile-detail">
                <ShieldCheck size={20} />

                <div>
                  <span>Account Status</span>

                  <strong className="profile-verified">
                    Signed In
                  </strong>
                </div>
              </div>

            </div>

            <Link
              className="profile-orders-btn"
              to="/orders"
            >
              <ShoppingBag size={18} />
              My Orders
            </Link>

          </div>

        </aside>

        {/* ==============================
            CHANGE PASSWORD CARD
        =============================== */}

        <div className="profile-security-card">

          <div className="profile-section-title">

            <div className="profile-section-icon">
              <LockKeyhole size={23} />
            </div>

            <div>
              <h2>Change Password</h2>

              <p>
                Update your account password.
              </p>
            </div>

          </div>

          <form
            className="profile-password-form"
            onSubmit={changePassword}
          >

            <PasswordField
              label="Current Password"
              name="currentPassword"
              value={currentPassword}
              onChange={setCurrentPassword}
              autoComplete="current-password"
              disabled={loading}
            />

            <PasswordField
              label="New Password"
              name="newPassword"
              value={newPassword}
              onChange={setNewPassword}
              autoComplete="new-password"
              disabled={loading}
            />

            <PasswordField
              label="Confirm New Password"
              name="confirmPassword"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
              disabled={loading}
            />

            <div className="profile-password-hint">
              <ShieldCheck size={17} />

              <span>
                Use at least 8 characters.
                Choose a strong, unique password.
              </span>
            </div>

            {error && (
              <div
                className="profile-error"
                role="alert"
              >
                {error}
              </div>
            )}

            {success && (
              <div
                className="profile-success"
                role="status"
              >
                {success}
              </div>
            )}

            <button
              type="submit"
              className="profile-primary-btn"
              disabled={loading}
            >
              <LockKeyhole size={18} />

              {loading
                ? "Updating Password..."
                : "Change Password"}
            </button>

          </form>

          <div className="profile-security-note">
            Changing your password invalidates
            existing refresh sessions. You will
            need to sign in again.
          </div>

        </div>

      </div>
    </section>
  );
}