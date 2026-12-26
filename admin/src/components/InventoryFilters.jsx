import React from "react";
import "./InventoryFilters.css";

export default function InventoryFilters({ branches, branchFilter, setBranchFilter, stockFilter, setStockFilter }) {
  return (
    <div className="inventory-filters">
      <select
        aria-label="Filter by branch"
        value={branchFilter}
        onChange={(e) => setBranchFilter(e.target.value)}
      >
        <option value="">All Branches</option>

        {branches.map((b) => (
          <option key={b._id} value={b._id}>
            {b.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by stock"
        value={stockFilter}
        onChange={(e) => setStockFilter(e.target.value)}
      >
        <option value="">All Stock</option>
        <option value="available">Available</option>
        <option value="low">Low Stock</option>
        <option value="out">Out of Stock</option>
      </select>
    </div>
  );
}
