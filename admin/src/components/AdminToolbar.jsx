import React from "react";
import "./AdminToolbar.css";

export default function AdminToolbar({ user, tab, rows, search, setSearch, saving, loading, createRecord }) {
  return (
    <div className="admin-toolbar">
      <div>
        <h2 className="section-title">{tab} Management</h2>

        <p className="record-count">Total Records: {rows.length}</p>
      </div>

      <div className="toolbar-actions">
        <input
          className="admin-search"
          type="search"
          placeholder={`Search ${tab}...`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {tab !== "orders" && user.role === "admin" && (
          <button
            className="add-btn"
            disabled={saving || loading}
            onClick={createRecord}
          >
            + Create New
          </button>
        )}
      </div>
    </div>
  );
}
