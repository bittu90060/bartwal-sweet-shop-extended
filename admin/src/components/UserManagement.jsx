import React, {
  useEffect,
  useState,
} from "react";

import {
  api,
  errorText,
} from "../api";

import "./UserManagement.css";

const ROLES = Object.freeze({
  CUSTOMER: "customer",
  ADMIN: "admin",
  MANAGER: "branch_manager",
});

// ========================================
// USER MANAGEMENT
// ========================================

export default function UserManagement() {
  const [users, setUsers] = useState([]);

  const [branches, setBranches] = useState([]);

  const [search, setSearch] = useState("");

  const [roleFilter, setRoleFilter] =
    useState("");

  const [selected, setSelected] =
    useState(null);

  const [role, setRole] =
    useState(ROLES.CUSTOMER);

  const [branch, setBranch] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  // ========================================
  // FETCH USERS AND BRANCHES
  // ========================================

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      api.get("/admin/users"),

      api.get("/admin/branches"),
    ])
      .then(([userData, branchData]) => {
        if (cancelled) return;

        setUsers(
          Array.isArray(userData)
            ? userData
            : []
        );

        setBranches(
          Array.isArray(branchData)
            ? branchData
            : []
        );
      })

      .catch((error) => {
        if (!cancelled) {
          setError(
            errorText(error) ||
              "Unable to load users."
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
  }, []);

  // ========================================
  // OPEN ROLE EDITOR
  // ========================================

  function editUser(user) {
    setError("");
    setSuccess("");

    setSelected(user);

    setRole(user.role);

    setBranch(
      user.branch?._id ||
      user.branch ||
      ""
    );
  }

  // ========================================
  // SAVE USER ROLE
  // ========================================

  async function saveRole(e) {
    e.preventDefault();

    if (saving || !selected) {
      return;
    }

    setError("");
    setSuccess("");

    if (
      role === ROLES.MANAGER &&
      !branch
    ) {
      setError(
        "Please select a branch."
      );

      return;
    }

    if (
      !window.confirm(
        "Update this user's permissions? Existing login sessions will be invalidated if the role or branch changes."
      )
    ) {
      return;
    }

    setSaving(true);

    try {
      const result = await api.patch(
        `/admin/users/${selected._id}/role`,

        {
          role,

          branch:
            role === ROLES.MANAGER
              ? branch
              : null,
        }
      );

      setUsers((previous) =>
        previous.map((user) =>
          user._id === result._id
            ? {
                ...user,
                ...result,
              }
            : user
        )
      );

      setSelected(null);

      setSuccess(
        "User permissions updated successfully."
      );

    } catch (error) {
      setError(
        errorText(error) ||
          "Unable to update user."
      );

    } finally {
      setSaving(false);
    }
  }

  // ========================================
  // BRANCH NAME
  // ========================================

  function getBranchName(value) {
    const id = value?._id || value;

    return (
      branches.find(
        (item) => item._id === id
      )?.name || "-"
    );
  }

  // ========================================
  // FILTER USERS
  // ========================================

  const filteredUsers = users.filter(
    (user) => {
      const matchesSearch = [
        user.name,
        user.email,
        user.role,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(
          search.trim().toLowerCase()
        );

      const matchesRole =
        !roleFilter ||
        user.role === roleFilter;

      return (
        matchesSearch &&
        matchesRole
      );
    }
  );

  // ========================================
  // UI
  // ========================================

  return (
    <section className="users-management">

      <h2>User Management</h2>

      {/* Summary */}

      <div className="users-stats">

        <div>
          <span>Total Users</span>

          <strong>
            {users.length}
          </strong>
        </div>

        <div>
          <span>Customers</span>

          <strong>
            {users.filter(
              (u) =>
                u.role === ROLES.CUSTOMER
            ).length}
          </strong>
        </div>

        <div>
          <span>Branch Managers</span>

          <strong>
            {users.filter(
              (u) =>
                u.role === ROLES.MANAGER
            ).length}
          </strong>
        </div>

      </div>

      {/* Search and Filter */}

      <div className="users-filters">

        <input
          type="search"
          aria-label="Search users"
          placeholder="Search by name or email"
          value={search}
          onChange={(e) =>
            setSearch(e.target.value)
          }
        />

        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) =>
            setRoleFilter(e.target.value)
          }
        >
          <option value="">
            All Roles
          </option>

          <option value={ROLES.ADMIN}>
            Administrator
          </option>

          <option value={ROLES.MANAGER}>
            Branch Manager
          </option>

          <option value={ROLES.CUSTOMER}>
            Customer
          </option>

        </select>

      </div>

      {/* Messages */}

      {error && (
        <p className="users-error" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="users-success" role="status">
          {success}
        </p>
      )}

      {/* Edit Role Form */}

      {selected && (
        <form
          className="users-role-form"
          onSubmit={saveRole}
        >

          <h3>Change User Role</h3>

          <p>
            {selected.name || selected.email}
          </p>

          <label>
            Role

            <select
              value={role}
              disabled={saving}
              onChange={(e) =>
                setRole(e.target.value)
              }
            >
              <option value={ROLES.CUSTOMER}>
                Customer
              </option>

              <option value={ROLES.MANAGER}>
                Branch Manager
              </option>
            </select>

          </label>

          {role === ROLES.MANAGER && (
            <label>
              Assign Branch

              <select
                required
                value={branch}
                disabled={saving}
                onChange={(e) =>
                  setBranch(e.target.value)
                }
              >

                <option value="">
                  Select Branch
                </option>

                {branches
                  .filter((item) => item.active)
                  .map((item) => (
                    <option
                      key={item._id}
                      value={item._id}
                    >
                      {item.name}
                    </option>
                  ))}

              </select>

            </label>
          )}

          <div className="users-actions">

            <button
              type="submit"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : "Save Permissions"}
            </button>

            <button
              type="button"
              disabled={saving}
              className="users-cancel"
              onClick={() => setSelected(null)}
            >
              Cancel
            </button>

          </div>

        </form>
      )}

      {/* User Table */}

      <div className="users-table-wrapper">

        <table className="users-table">

          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Branch</th>
              <th>Verified</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>

            {loading ? (
              <tr>
                <td colSpan={6}>
                  Loading users...
                </td>
              </tr>
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  No users found.
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => (
                <tr key={user._id}>

                  <td>
                    {user.name || "-"}
                  </td>

                  <td>
                    {user.email}
                  </td>

                  <td>
                    <span
                      className={
                        `users-role ${user.role}`
                      }
                    >
                      {user.role === ROLES.MANAGER
                        ? "Branch Manager"
                        : user.role}
                    </span>
                  </td>

                  <td>
                    {getBranchName(user.branch)}
                  </td>

                  <td>
                    <span
                      className={
                        user.verified
                          ? "verified-yes"
                          : "verified-no"
                      }
                    >
                      {user.verified
                        ? "Verified"
                        : "Unverified"}
                    </span>
                  </td>

                  <td>
                    {user.role !== ROLES.ADMIN &&
                    user.verified ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          editUser(user)
                        }
                      >
                        Edit Role
                      </button>
                    ) : (
                      <span>Protected</span>
                    )}
                  </td>

                </tr>
              ))
            )}

          </tbody>

        </table>

      </div>

      <p className="users-count">
        Showing {filteredUsers.length} of{" "}
        {users.length} loaded users
      </p>

    </section>
  );
}