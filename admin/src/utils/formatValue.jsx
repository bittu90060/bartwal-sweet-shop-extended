import React from "react";
import { getId } from "./getId";

export function referenceName(value, collection = []) {
  if (!value) return "-";

  if (typeof value === "object" && value.name) {
    return value.name;
  }

  const id = getId(value);

  const record = collection.find((item) => getId(item) === id);

  return record?.name || "Unknown";
}

export function formatValue(row, key, { branches = [], products = [], categories = [] } = {}) {
  const value = row[key];

  if (key === "image") {
    return value ? (
      <img
        className="admin-product-image"
        src={value}
        alt={row.name || "Product"}
        loading="lazy"
      />
    ) : (
      <span className="no-product-image">No Image</span>
    );
  }

  if (key === "active") {
    return (
      <span className={value ? "status-green" : "status-red"}>
        {value ? "Active" : "Inactive"}
      </span>
    );
  }

  if (key === "stock") {
    return (
      <span
        className={
          value <= 0
            ? "status-red"
            : value <= 10
              ? "status-orange"
              : "status-green"
        }
      >
        {value ?? 0}
      </span>
    );
  }

  if (key === "branch") {
    return referenceName(value, branches);
  }

  if (key === "product") {
    return referenceName(value, products);
  }

  if (key === "category") {
    return referenceName(value, categories);
  }

  if (key === "variants") {
    return (
      <div className="variant-list">
        {value?.map((v) => (
          <div key={v.sku}>
            {v.weight} — ₹{v.price}
          </div>
        ))}
      </div>
    );
  }

  if (key === "deliveryPincodes") {
    return (
      <div className="pin-list">
        {value?.length
          ? value.map((pin) => (
              <span className="pin-code" key={pin}>
                {pin}
              </span>
            ))
          : "Not configured"}
      </div>
    );
  }

  if (key === "deliveryRadiusKm") {
    return `${value ?? 0} km`;
  }

  if (key === "total") {
    return value == null ? "-" : `₹${value}`;
  }

  if (key === "status") {
    return (
      <span className="order-status">
        {String(value || "-").replaceAll("_", " ")}
      </span>
    );
  }

  if (key === "address") {
    return typeof value === "string"
      ? value
      : [value?.text, value?.pincode].filter(Boolean).join(", ") || "-";
  }

  if (key === "createdAt" || key === "updatedAt") {
    return value ? new Date(value).toLocaleDateString("en-IN") : "-";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (Array.isArray(value)) {
    return value.join(", ") || "-";
  }

  if (typeof value === "object" && value !== null) {
    return value.name || value.title || value._id || "-";
  }

  return value ?? "-";
}
