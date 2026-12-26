import React from "react";
import "./InventorySummary.css";

export default function InventorySummary({ rows }) {
  return (
    <div className="inventory-summary">
      <div className="summary-card">
        <p>Total Records</p>
        <h2>{rows.length}</h2>
      </div>

      <div className="summary-card">
        <p>Total Stock</p>
        <h2>{rows.reduce((sum, r) => sum + Number(r.stock || 0), 0)}</h2>
      </div>

      <div className="summary-card">
        <p>Low Stock</p>
        <h2 className="status-orange">
          {rows.filter((r) => r.stock > 0 && r.stock <= 10).length}
        </h2>
      </div>

      <div className="summary-card">
        <p>Out of Stock</p>
        <h2 className="status-red">
          {rows.filter((r) => r.stock === 0).length}
        </h2>
      </div>
    </div>
  );
}
